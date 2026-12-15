/**
 * Dataset housekeeping for the private evaluation set.
 *   npm run eval:init                         create eval-private/whatsapp-jamabandi/ (git-ignored) with an empty manifest
 *   npm run eval:validate -- --dataset <dir>  check the manifest, every annotation, permissions, splits and second reviews
 *   npm run eval:hash -- --dataset <dir>      fill in sha256 for each listed file
 *   npm run eval:split -- --dataset <dir>     put "unassigned" documents into dev / heldout, stratified by image quality
 * Nothing here calls an AI service or prints document contents.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { loadDataset, outputIsPrivate } from './run.ts';
import { FIELD_KEYS, IDENTIFIER_KEYS, sameContentAcrossSources, secondReviewed, type Manifest } from './schema.ts';

export const PRIVATE_DIR = 'eval-private/whatsapp-jamabandi';

export function emptyManifest(): Manifest {
  return {
    schema: 'gs-eval-manifest/1', dataset_id: 'whatsapp-jamabandi-hr', synthetic: false, state: 'HR', document_type: 'jamabandi',
    data_use: { status: 'not_established', approved_by: '', approved_on: '', ai_provider_processing_approved: false, approved_provider: '', retention_until: '', notes: 'See docs/evaluation/whatsapp/DATA_GOVERNANCE.md. Do not change status until every question there has a written answer.' },
    documents: [],
  };
}

/**
 * Deterministic dev/held-out assignment by PAPER, not by image: all images sharing a source_document_id move together.
 * About 30% of papers are held out, spread across quality mixes, chosen by a hash of the source ID (never by results).
 * A paper that already has an image in dev or held-out keeps that split for its new images. Assigned images never move.
 */
export function assignSplits(m: Manifest, heldoutShare = 0.3): number {
  let changed = 0;
  const bySource = new Map<string, typeof m.documents>();
  for (const d of m.documents) bySource.set(d.source_document_id, [...(bySource.get(d.source_document_id) ?? []), d]);
  const groups = new Map<string, string[]>();
  for (const [src, docs] of bySource) {
    const fixed = docs.find(d => d.split !== 'unassigned')?.split;
    if (fixed) { for (const d of docs) if (d.split === 'unassigned') { d.split = fixed; changed++; } continue; }
    const k = [...new Set(docs.flatMap(d => d.capture.quality))].sort().join('+');
    groups.set(k, [...(groups.get(k) ?? []), src]);
  }
  const h = (x: string) => crypto.createHash('sha256').update(x).digest('hex');
  for (const srcs of groups.values()) {
    const ordered = [...srcs].sort((a, b) => h(a).localeCompare(h(b)));
    const nHeld = Math.round(ordered.length * heldoutShare);
    ordered.forEach((src, i) => { for (const d of bySource.get(src)!) { d.split = i < nHeld ? 'heldout' : 'dev'; changed++; } });
  }
  return changed;
}

export function datasetReport(dir: string): { problems: string[]; notes: string[] } {
  const { manifest, annotations, problems } = loadDataset(dir);
  const notes: string[] = [];
  for (const d of manifest.documents) {
    const f = path.join(dir, d.file);
    if (!fs.existsSync(f)) problems.push(`${d.doc_id}: file ${d.file} not found`);
    else if (/^[0-9a-f]{64}$/.test(d.sha256) && crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') !== d.sha256) problems.push(`${d.doc_id}: file does not match its sha256 (changed or replaced?)`);
    const a = annotations.get(d.doc_id); if (!a) continue;
    const reviewed = secondReviewed(a);
    const pending = IDENTIFIER_KEYS.filter(k => a.fields[k]?.status === 'visible' && !reviewed.has(k));
    if (pending.length) notes.push(`${d.doc_id}: record numbers awaiting an agreed second review: ${pending.join(', ')}`);
    if (a.review.second && !a.review.second.agreed) notes.push(`${d.doc_id}: second reviewer disagreed (${a.review.second.disagreements.length} item(s)); resolve before using it as ground truth`);
    const notAnnotated = FIELD_KEYS.filter(k => a.fields[k]?.status === 'not_annotated');
    if (notAnnotated.length) notes.push(`${d.doc_id}: not annotated: ${notAnnotated.join(', ')}`);
  }
  for (const x of sameContentAcrossSources(manifest.documents, annotations))
    (x.crossSplit ? problems : notes).push(`${x.a} and ${x.b} have the same village and record numbers but different source_document_id${x.crossSplit ? ', and are in different splits' : ''}: if they are the same paper, give them the same source_document_id`);
  const n = manifest.documents.length; const held = manifest.documents.filter(d => d.split === 'heldout').length; const un = manifest.documents.filter(d => d.split === 'unassigned').length;
  notes.unshift(`${new Set(manifest.documents.map(d => d.source_document_id)).size} paper(s) in ${n} image(s): ${n - held - un} dev, ${held} held-out, ${un} unassigned. Permissions granted: ${manifest.documents.filter(d => d.permission.status === 'granted').length}; AI processing allowed: ${manifest.documents.filter(d => d.permission.ai_provider_allowed).length}. Data use: ${manifest.data_use.status}${manifest.data_use.ai_provider_processing_approved ? ` (AI processing approved for ${manifest.data_use.approved_provider})` : ' (AI processing NOT approved)'}.`);
  if (!manifest.synthetic && n && n < 50) notes.push(`Target is 50–100 documents; ${n} so far.`);
  const tags = new Map<string, number>(); for (const d of manifest.documents) for (const q of d.capture.quality) tags.set(q, (tags.get(q) ?? 0) + 1);
  notes.push(`Quality tags: ${[...tags].map(([k, v]) => `${k} ${v}`).join(', ') || 'none yet'}`);
  return { problems, notes };
}

async function cli(argv: string[]) {
  const [cmd, ...rest] = argv;
  const { values: a } = parseArgs({ args: rest, options: { dataset: { type: 'string', default: PRIVATE_DIR } } });
  const dir = path.resolve(a.dataset!);
  if (cmd === 'init') {
    const priv = outputIsPrivate(dir);
    if (!priv.ok) { console.log(`Refusing: ${priv.why}`); return 1; }
    if (fs.existsSync(path.join(dir, 'manifest.json'))) { console.log(`${dir} already exists; nothing changed.`); return 0; }
    for (const sub of ['documents', 'annotations', 'runs']) fs.mkdirSync(path.join(dir, sub), { recursive: true, mode: 0o700 });
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(emptyManifest(), null, 2) + '\n', { mode: 0o600 });
    fs.writeFileSync(path.join(dir, 'README.txt'), 'PRIVATE. Real documents and annotations for the WhatsApp extraction evaluation. Never commit, upload, share or paste.\nRules: docs/evaluation/whatsapp/DATA_GOVERNANCE.md. Format: docs/evaluation/whatsapp/ANNOTATION_GUIDE.md.\n', { mode: 0o600 });
    console.log(`Created ${dir} (${priv.why}). Next: read DATA_GOVERNANCE.md before adding any document.`); return 0;
  }
  if (cmd === 'hash') {
    const f = path.join(dir, 'manifest.json'); const m = JSON.parse(fs.readFileSync(f, 'utf8')) as Manifest; let n = 0;
    for (const d of m.documents) { const p = path.join(dir, d.file); if (fs.existsSync(p)) { const h = crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'); if (d.sha256 !== h) { d.sha256 = h; n++; } } }
    fs.writeFileSync(f, JSON.stringify(m, null, 2) + '\n'); console.log(`Updated ${n} hash(es).`); return 0;
  }
  if (cmd === 'split') {
    const f = path.join(dir, 'manifest.json'); const m = JSON.parse(fs.readFileSync(f, 'utf8')) as Manifest;
    const n = assignSplits(m); fs.writeFileSync(f, JSON.stringify(m, null, 2) + '\n'); console.log(`Assigned ${n} document(s). Documents already in dev or heldout were not moved.`); return 0;
  }
  if (cmd === 'validate') {
    const { problems, notes } = datasetReport(dir);
    for (const n of notes) console.log(`• ${n}`);
    if (problems.length) { console.log(`\n${problems.length} problem(s):\n${problems.map(p => `  - ${p}`).join('\n')}`); return 1; }
    console.log('\nNo problems found.'); return 0;
  }
  console.log('Usage: tools.ts init|validate|hash|split [--dataset <dir>]'); return 2;
}

if (import.meta.url === `file://${process.argv[1]}`) cli(process.argv.slice(2)).then(c => process.exit(c));
