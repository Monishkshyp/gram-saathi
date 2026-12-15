/**
 * Extraction evaluation runner for the WhatsApp bot's document reading step.
 *
 *   Mock (default; used by CI with the synthetic fixture):
 *     npm run eval:extract -- --dataset test-fixtures/synthetic/eval-jamabandi --split all --out /tmp/gs-eval
 *   Real provider (private documents; refuses unless every guard passes):
 *     GS_EVAL_ALLOW_REAL=yes npm run eval:extract -- --dataset eval-private/whatsapp-jamabandi --split dev --mode real --limit 10 --yes
 *
 * It calls readWithProvider() from src/modules/whatsapp/extract.ts: the same prompt, provider call and parsing as the bot.
 * Outputs go to <dataset>/runs/<run_id>/ (or --out). A folder inside the repository must be git-ignored, or the run stops.
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { GeminiProvider, OpenAIProvider, type AiProvider } from '../src/ai/provider.ts';
import { readWithProvider, whatsappPromptVersion } from '../src/modules/whatsapp/extract.ts';
import { renderPrivateReport, renderSummary, type RunMeta } from './report.ts';
import { validateAnnotation, validateManifest, type Annotation, type Manifest, type ManifestDoc } from './schema.ts';
import { failureList, scoreDoc, scoreSecondRead, summarise, type DocResult } from './score.ts';
import { secondRead, SECOND_READ_MARKER } from './second-read.ts';

export const MAX_REAL_LIMIT = 100;

export function loadDataset(dir: string): { manifest: Manifest; annotations: Map<string, Annotation>; problems: string[] } {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as Manifest;
  const problems = validateManifest(manifest);
  const annotations = new Map<string, Annotation>();
  for (const d of manifest.documents ?? []) {
    const f = path.join(dir, 'annotations', `${d.doc_id}.json`);
    if (!fs.existsSync(f)) { problems.push(`${d.doc_id}: no annotation file (annotations/${d.doc_id}.json)`); continue; }
    const a = JSON.parse(fs.readFileSync(f, 'utf8')) as Annotation;
    problems.push(...validateAnnotation(a, d)); annotations.set(d.doc_id, a);
  }
  return { manifest, annotations, problems };
}

/** Everything that must be true before a single real document is sent to an external AI service. Empty list = allowed. */
export function realRunProblems(m: Manifest, providerName: string, env: NodeJS.ProcessEnv, a: { limit?: number; yes?: boolean }): string[] {
  const p: string[] = [];
  if (env.GS_EVAL_ALLOW_REAL !== 'yes') p.push('set GS_EVAL_ALLOW_REAL=yes for this command only (it is never set in CI)');
  if (env.CI) p.push('real-provider runs are not allowed in CI');
  if (!a.limit || a.limit < 1 || a.limit > MAX_REAL_LIMIT) p.push(`--limit is required for real runs (1 to ${MAX_REAL_LIMIT})`);
  if (!a.yes) p.push('--yes is required to confirm you have read the plan printed above');
  if (!m.synthetic) {
    if (m.data_use.status !== 'approved') p.push(`data_use.status is "${m.data_use.status}": permitted use has not been established (see docs/evaluation/whatsapp/DATA_GOVERNANCE.md)`);
    if (!m.data_use.ai_provider_processing_approved) p.push('data_use.ai_provider_processing_approved is false: sending these documents to an AI provider has not been approved');
    if (m.data_use.approved_provider !== providerName) p.push(`the approved provider is "${m.data_use.approved_provider || 'none'}", not "${providerName}"`);
    if (m.data_use.retention_until && m.data_use.retention_until < new Date().toISOString().slice(0, 10)) p.push(`the retention period ended on ${m.data_use.retention_until}; documents must be deleted, not evaluated`);
  }
  return p;
}

/** A path is safe for private output if it is outside the repository, or inside it and git-ignored. */
export function outputIsPrivate(dir: string): { ok: boolean; why: string } {
  const abs = path.resolve(dir);
  // Ask git from the nearest folder that exists: a folder that has not been created yet must not look "outside the repository".
  let probe = abs; while (!fs.existsSync(probe) && path.dirname(probe) !== probe) probe = path.dirname(probe);
  if (!fs.statSync(probe).isDirectory()) probe = path.dirname(probe);
  let root = '';
  try { root = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: probe, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return { ok: true, why: 'outside any git repository' }; }
  if (!root || !(abs + '/').startsWith(root + '/')) return { ok: true, why: 'outside the repository' };
  try { execFileSync('git', ['check-ignore', '-q', path.join(abs, 'probe.json')], { cwd: root, stdio: 'ignore' }); return { ok: true, why: 'git-ignored' }; }
  catch { return { ok: false, why: `${path.relative(root, abs)} is inside the repository and NOT git-ignored` }; }
}

function git(args: string[]): string { try { return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } }

/** Replays responses saved as <dataset>/mock-responses/<doc_id>.json (the model's raw text, or {"__error": "..."}). */
export class MockProvider implements AiProvider {
  readonly name = 'mock'; readonly model = 'recorded-responses'; current = '';
  constructor(private dir: string) {}
  async chat(): Promise<string> { throw new Error('not used'); }
  async scan(i?: { prompt: string }): Promise<string> {
    const second = i?.prompt.startsWith(SECOND_READ_MARKER);
    const f = path.join(this.dir, 'mock-responses', `${this.current}${second ? '.second' : ''}.json`);
    if (!fs.existsSync(f)) throw new Error(second ? 'no mock second reading for this document' : 'no mock response for this document');
    const text = fs.readFileSync(f, 'utf8'); let j: any = null; try { j = JSON.parse(text); } catch { /* raw text, maybe invalid on purpose */ }
    if (j && typeof j.__error === 'string') throw new Error(j.__error);
    return typeof j?.__raw === 'string' ? j.__raw : text;
  }
}

/** The configured real provider, with a fetch wrapper that records token usage (the response body is otherwise untouched). */
export function realProvider(env: NodeJS.ProcessEnv, usage: { last?: { input?: number; output?: number } }): AiProvider {
  const wrap: typeof fetch = async (url, init) => {
    const res = await fetch(url, init);
    res.clone().json().then((j: any) => {
      const u = j?.usage ?? j?.usageMetadata;
      usage.last = u ? { input: u.input_tokens ?? u.promptTokenCount, output: u.output_tokens ?? u.candidatesTokenCount } : undefined;
    }).catch(() => { usage.last = undefined; });
    return res;
  };
  if (env.AI_PROVIDER === 'openai') {
    if (!env.OPENAI_API_KEY || !env.OPENAI_MODEL) throw new Error('OPENAI_API_KEY and OPENAI_MODEL must be set (same settings as the WhatsApp bot)');
    return new OpenAIProvider(env.OPENAI_API_KEY, env.OPENAI_MODEL, wrap);
  }
  if (env.AI_PROVIDER === 'gemini') {
    if (!env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY must be set');
    return new GeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL || 'gemini-2.5-flash', wrap);
  }
  throw new Error('AI_PROVIDER must be openai or gemini for a real run');
}

export interface Io { log: (s: string) => void; env: NodeJS.ProcessEnv; now: () => Date }

export async function main(argv: string[], io: Io = { log: s => console.log(s), env: process.env, now: () => new Date() }): Promise<{ code: number; outDir?: string }> {
  const { values: a } = parseArgs({ args: argv, options: {
    dataset: { type: 'string' }, split: { type: 'string', default: 'dev' }, mode: { type: 'string', default: 'mock' }, limit: { type: 'string' },
    docs: { type: 'string' }, out: { type: 'string' }, yes: { type: 'boolean', default: false }, 'keep-raw': { type: 'boolean', default: false },
    'allow-single-review': { type: 'boolean', default: false }, 'heldout-reason': { type: 'string' }, state: { type: 'string' },
    'second-read': { type: 'boolean', default: false }, 'price-in-per-1m': { type: 'string' }, 'price-out-per-1m': { type: 'string' }, 'price-source': { type: 'string' },
  } });
  if (!a.dataset) { io.log('--dataset is required'); return { code: 2 }; }
  const dir = path.resolve(a.dataset);
  const { manifest, annotations, problems } = loadDataset(dir);
  if (problems.length) { io.log(`Dataset has problems; fix them first (npm run eval:validate):\n${problems.map(x => `  - ${x}`).join('\n')}`); return { code: 1 }; }
  if (!['mock', 'real'].includes(a.mode!)) { io.log('--mode must be mock or real'); return { code: 2 }; }
  if (!['dev', 'heldout', 'all'].includes(a.split!)) { io.log('--split must be dev, heldout or all'); return { code: 2 }; }
  if (a.split === 'all' && !manifest.synthetic) { io.log('--split all is only for the synthetic fixture; real runs use dev or heldout'); return { code: 2 }; }
  if (a.split === 'heldout' && !a['heldout-reason']) { io.log('The held-out set measures a finished change. Give --heldout-reason "…" (it is logged). Use --split dev while developing.'); return { code: 2 }; }
  const limit = a.limit ? Number(a.limit) : undefined;
  const state = a.state ?? manifest.state;

  const usage: { last?: { input?: number; output?: number } } = {};
  let provider: AiProvider;
  const mock = new MockProvider(dir);
  if (a.mode === 'real') {
    try { provider = realProvider(io.env, usage); } catch (e) { io.log((e as Error).message); return { code: 2 }; }
  } else provider = mock;

  let docs = manifest.documents.filter(d => a.split === 'all' || d.split === a.split);
  if (a.docs) { const want = new Set(a.docs.split(',')); docs = docs.filter(d => want.has(d.doc_id)); }
  const skipped: RunMeta['skipped'] = [];
  if (a.mode === 'real' && !manifest.synthetic) {
    docs = docs.filter(d => {
      if (d.permission.status !== 'granted') { skipped.push({ doc_id: d.doc_id, reason: `permission ${d.permission.status}` }); return false; }
      if (!d.permission.ai_provider_allowed) { skipped.push({ doc_id: d.doc_id, reason: 'permission does not cover AI-provider processing' }); return false; }
      return true;
    });
  }
  if (limit) docs = docs.slice(0, limit);

  const runId = `${io.now().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-${a.split}-${a.mode}`;
  const outDir = path.resolve(a.out ?? path.join(dir, 'runs', runId));
  const priv = outputIsPrivate(outDir);
  if (!priv.ok) { io.log(`Refusing to write results: ${priv.why}. Use eval-private/ (git-ignored) or a folder outside the repository.`); return { code: 1 }; }

  if (a['second-read']) io.log(`Second, record-numbers-only reading is ON: up to ${docs.length * 2} AI calls instead of ${docs.length}.`);
  io.log(`Plan: ${a.mode.toUpperCase()} run on ${docs.length} document(s) from ${manifest.dataset_id} (${manifest.synthetic ? 'synthetic' : 'REAL'}), split ${a.split}, provider ${provider.name}/${provider.model}, prompt ${whatsappPromptVersion(state)}.${skipped.length ? ` ${skipped.length} skipped for permission.` : ''}\nOutput: ${outDir} (${priv.why})`);
  if (a.mode === 'real') {
    const p = realRunProblems(manifest, provider.name, io.env, { limit, yes: a.yes });
    if (p.length) { io.log(`Real run refused:\n${p.map(x => `  - ${x}`).join('\n')}`); return { code: 1 }; }
  }
  if (!docs.length) { io.log('No documents to run.'); return { code: 1 }; }

  fs.mkdirSync(outDir, { recursive: true, mode: 0o700 });
  if (a['keep-raw']) fs.mkdirSync(path.join(outDir, 'raw'), { recursive: true, mode: 0o700 });
  const started = io.now().toISOString();
  const results: DocResult[] = []; const preds: string[] = [];
  for (const d of docs) {
    const bytes = fs.readFileSync(path.join(dir, d.file));
    const sha = crypto.createHash('sha256').update(bytes).digest('hex');
    if (sha !== d.sha256) { results.push(scoreDoc(d, annotations.get(d.doc_id)!, { ok: false, error: 'file changed since it was listed (sha256 differs)' }, { requireSecondReview: !a['allow-single-review'] }, manifest.synthetic)); continue; }
    mock.current = d.doc_id; usage.last = undefined;
    const t0 = performance.now(); let pred: Parameters<typeof scoreDoc>[2];
    try {
      const { scan, raw } = await readWithProvider(provider, bytes, d.mime, state);
      pred = { ok: true, scan, latencyMs: Math.round(performance.now() - t0) };
      if (a['keep-raw']) fs.writeFileSync(path.join(outDir, 'raw', `${d.doc_id}.txt`), raw, { mode: 0o600 });
    } catch (e) { pred = { ok: false, error: (e as Error).message.slice(0, 200), latencyMs: Math.round(performance.now() - t0) }; }
    await new Promise(r => setTimeout(r, 0)); // let the usage reader finish
    if (usage.last) pred.usage = usage.last;
    let second: Awaited<ReturnType<typeof secondRead>> | { error: string } | undefined;
    if (a['second-read'] && pred.ok) {
      const u1 = pred.usage; usage.last = undefined;
      try { second = await secondRead(provider, bytes, d.mime); } catch (e) { second = { error: (e as Error).message.slice(0, 200) }; }
      await new Promise(r => setTimeout(r, 0));
      const u2 = usage.last as { input?: number; output?: number } | undefined;
      if (u2) pred.usage = { input: (u1?.input ?? 0) + (u2.input ?? 0), output: (u1?.output ?? 0) + (u2.output ?? 0) };
    }
    const r = scoreDoc(d, annotations.get(d.doc_id)!, pred, { requireSecondReview: !a['allow-single-review'] }, manifest.synthetic);
    if (second) r.secondRead = 'error' in second ? { error: second.error } : scoreSecondRead(r, second, annotations.get(d.doc_id)!, !a['allow-single-review']);
    results.push(r); preds.push(JSON.stringify({ doc_id: d.doc_id, ...pred, accepted_by_bot: r.acceptedByBot ?? null, ...(second ? { second_read: second } : {}) }));
    io.log(`  ${d.doc_id}: ${pred.ok ? `read in ${pred.latencyMs} ms` : `FAILED (${pred.error})`}`);
  }
  const prices = a['price-in-per-1m'] && a['price-out-per-1m'] ? { inPer1M: Number(a['price-in-per-1m']), outPer1M: Number(a['price-out-per-1m']), source: a['price-source'] ?? 'not stated' } : null;
  const summary = summarise(results, prices ?? undefined);
  const meta: RunMeta = {
    run_id: runId, mode: a.mode as 'mock' | 'real', synthetic: manifest.synthetic, dataset_id: manifest.dataset_id,
    manifest_sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, 'manifest.json'))).digest('hex'), split: a.split!,
    provider: provider.name, model: provider.model, prompt_version: whatsappPromptVersion(state), state,
    git_commit: git(['rev-parse', 'HEAD']) || 'unknown', git_dirty: git(['status', '--porcelain']).length > 0,
    started_at: started, finished_at: io.now().toISOString(), node: process.version, limit: limit ?? null, documents: docs.map(d => d.doc_id), skipped,
    require_second_review: !a['allow-single-review'], prices, heldout_reason: a['heldout-reason'],
  };
  const w = (f: string, s: string) => fs.writeFileSync(path.join(outDir, f), s, { mode: 0o600 });
  w('run.json', JSON.stringify(meta, null, 2)); w('predictions.jsonl', preds.join('\n') + '\n');
  w('scores.json', JSON.stringify({ summary, documents: results }, null, 2));
  w('summary.md', renderSummary(meta, summary)); w('report.md', renderPrivateReport(meta, summary, failureList(results)));
  if (a.split === 'heldout') fs.appendFileSync(path.join(dir, 'heldout-log.jsonl'), JSON.stringify({ run_id: runId, at: started, reason: a['heldout-reason'], commit: meta.git_commit, prompt: meta.prompt_version }) + '\n');
  io.log(`Done. ${summary.docs.scored} read, ${summary.docs.failed} failed. Summary: ${path.join(outDir, 'summary.md')}`);
  return { code: 0, outDir };
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2)).then(r => process.exit(r.code));
