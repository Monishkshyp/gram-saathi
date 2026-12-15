import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { main, outputIsPrivate, realRunProblems, loadDataset } from '../eval/run.ts';
import { charEdits, normalise, rate, scoreDoc, summarise, failureList } from '../eval/score.ts';
import { sameContentAcrossSources, validateAnnotation, validateManifest, type Annotation, type Manifest, type ManifestDoc } from '../eval/schema.ts';
import { assignSplits, datasetReport, emptyManifest } from '../eval/tools.ts';
import { buildWhatsAppScanPrompt, whatsappPromptVersion } from '../src/modules/whatsapp/extract.ts';
import { parseSecondRead } from '../eval/second-read.ts';
import { trace } from '../eval/trace-identifier.ts';
import { WA_ID_RULE } from '../src/modules/whatsapp/routes.ts';
import type { ScanResult } from '../src/ai/prompts.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const FIXTURE = path.join(ROOT, 'test-fixtures', 'synthetic', 'eval-jamabandi');
const quiet = { log: () => {}, env: {} as NodeJS.ProcessEnv, now: () => new Date('2026-12-16T10:00:00Z') };

test('record-number character errors: "//" collapsed to "/" is one missing character and is named', () => {
  const e = charEdits('112//5/2', '112/5/2');
  assert.equal(e.distance, 1); assert.equal(e.deletions, 1); assert.equal(e.slashCollapse, true);
  assert.equal(charEdits('77', '71').substitutions, 1);
  assert.equal(charEdits('K-014', 'K-014A').insertions, 1);
  assert.equal(charEdits('45//12', '45//12').distance, 0);
  assert.equal(charEdits('खसरा 12', 'खसरा 12').distance, 0, 'works on Devanagari code points');
});

test('the normalised comparison never removes meaningful punctuation', () => {
  assert.notEqual(normalise('112//5/2'), normalise('112/5/2'));
  assert.notEqual(normalise('K-014'), normalise('K014'));
  assert.notEqual(normalise('1/2'), normalise('12'));
  assert.equal(normalise('  Ramesh   KUMAR '), normalise('ramesh kumar'));
  assert.equal(normalise('क़'), normalise('क़'), 'Unicode composed and decomposed forms compare equal');
});

test('every rate carries its counts, a 95% interval and an honest sample label', () => {
  const r = rate(9, 10); assert.equal(r.n, 9); assert.equal(r.of, 10); assert.ok(r.low! < 0.9 && r.high! > 0.9);
  assert.equal(rate(3, 4).label, 'too few to estimate'); assert.equal(rate(20, 25).label, 'very small sample: indicative only');
  assert.equal(rate(50, 60).label, 'small sample'); assert.equal(rate(0, 0).rate, null);
});

const doc = (over: Partial<ManifestDoc> = {}): ManifestDoc => ({ doc_id: 'HR-JB-0001', source_document_id: 'HR-SRC-0001', file: 'documents/HR-JB-0001.jpg', mime: 'image/jpeg', sha256: 'a'.repeat(64), split: 'dev',
  permission: { status: 'granted', record_ref: 'P-1', ai_provider_allowed: true }, capture: { quality: ['clear'], source: 'phone_photo', pages: 1 },
  content: { script: ['Devanagari'], language: 'hi', handwritten_fields: [], record_year: '2024-25' }, notes: '', ...over });
const truth = (fields: Partial<Annotation['fields']>, second = true): Annotation => ({
  schema: 'gs-eval-annotation/1', doc_id: 'HR-JB-0001', document: { is_land_record: true, kind: 'record_of_rights', human_readable: 'yes', notes: '' },
  fields: Object.fromEntries(['village', 'tehsil', 'district', 'year', 'khewat', 'khatauni', 'khasra', 'area', 'unit', 'owner', 'share', 'landUse', 'remarks'].map(k => [k, (fields as any)[k] ?? { status: 'not_annotated' }])) as Annotation['fields'],
  review: { first: { reviewer: 'A', date: '2026-12-16' }, ...(second ? { second: { reviewer: 'B', date: '2026-12-16', fields: ['khewat', 'khatauni', 'khasra'] as any, agreed: true, disagreements: [] } } : {}) },
});
const scan = (fields: Record<string, string | null>, conf = 0.95): ScanResult => ({ kind: 'record_of_rights', language: 'hi', summary: '', synthetic: true, quality: { readable: true, note: '' },
  fields: Object.fromEntries(['village', 'tehsil', 'district', 'year', 'khewat', 'khatauni', 'khasra', 'area', 'unit', 'owner', 'share', 'landUse', 'remarks'].map(k => [k, { value: fields[k] ?? null, confidence: fields[k] ? conf : 0 }])), facts: {} });

test('each field gets one outcome: exact, misread, missed, invented, abstained, guessed, picked one, unsupported', () => {
  const t = truth({
    khasra: { status: 'visible', value: '112//5/2' }, khewat: { status: 'visible', value: '77' }, owner: { status: 'unreadable' }, remarks: { status: 'absent' },
    khatauni: { status: 'ambiguous', candidates: ['140', '148'] }, village: { status: 'visible', value: 'डेमो नगर' }, tehsil: { status: 'absent' }, area: { status: 'ambiguous', candidates: ['5', '6'] }, share: { status: 'unreadable' },
  });
  const r = scoreDoc(doc(), t, { ok: true, scan: scan({ khasra: '112/5/2', khewat: '77', owner: 'राम', remarks: 'रहन', khatauni: '148', village: null, area: '9', share: null }, 1) }, { requireSecondReview: true });
  const o = Object.fromEntries(r.fields.map(f => [f.key, f.outcome]));
  assert.deepEqual(o, { village: 'missed', tehsil: 'correct_absent', khewat: 'exact', khatauni: 'picked_candidate', khasra: 'misread', area: 'unsupported', owner: 'guessed', share: 'abstained', remarks: 'invented' });
  const khasra = r.fields.find(f => f.key === 'khasra')!;
  assert.equal(khasra.charEdits!.slashCollapse, true); assert.equal(khasra.botFlagged, true, 'a slash always gets the ⚠️ mark');
  assert.equal(khasra.normalisedMatch, false);
});

test('record numbers without an agreed second review are not scored by default, and are counted as pending', () => {
  const t = truth({ khasra: { status: 'visible', value: '45//12' } }, false);
  const r = scoreDoc(doc(), t, { ok: true, scan: scan({ khasra: '45//12' }) }, { requireSecondReview: true });
  const s = summarise([r]);
  const k = s.fields.find(f => f.key === 'khasra')!;
  assert.equal(k.exact.of, 0); assert.equal(k.identifier!.pendingSecondReview, 1);
  const r2 = scoreDoc(doc(), t, { ok: true, scan: scan({ khasra: '45//12' }) }, { requireSecondReview: false });
  assert.equal(summarise([r2]).fields.find(f => f.key === 'khasra')!.exact.of, 1);
  // a second review by the same person does not count
  const same = truth({ khasra: { status: 'visible', value: '45//12' } }); same.review.second!.reviewer = 'A';
  assert.equal(summarise([scoreDoc(doc(), same, { ok: true, scan: scan({ khasra: '45//12' }) }, { requireSecondReview: true })]).fields.find(f => f.key === 'khasra')!.exact.of, 0);
});

test('failures are ranked: a wrong record number shown without ⚠️, and invented remarks, are severity 1', () => {
  const t = truth({ khewat: { status: 'visible', value: '77' }, remarks: { status: 'absent' }, owner: { status: 'visible', value: 'मोहन सिंह' } });
  const f = failureList([scoreDoc(doc(), t, { ok: true, scan: scan({ khewat: '71', remarks: 'रहन बैंक', owner: 'मोहन सिंह' }) }, { requireSecondReview: true })]);
  assert.equal(f[0]!.severity, 1); assert.match(f.map(x => x.what).join('\n'), /WITHOUT the ⚠️/);
  assert.ok(f.some(x => x.key === 'remarks' && x.severity === 1));
});

test('manifest and annotation validation: anonymous ids, hashes, permissions, second reviewer must differ', () => {
  const m = { ...emptyManifest(), documents: [doc({ doc_id: 'Ramesh-khasra-112' }), doc(), doc()] };
  const e = validateManifest(m).join('\n');
  assert.match(e, /anonymous/); assert.match(e, /duplicate doc_id/); assert.match(e, /listed twice/);
  assert.match(validateManifest({ ...emptyManifest(), documents: [doc({ sha256: '' })] }).join('\n'), /sha256 missing/);
  const a = truth({ khasra: { status: 'visible', value: '' } }); a.review.second!.reviewer = 'A';
  const ae = validateAnnotation(a, doc()).join('\n');
  assert.match(ae, /no value/); assert.match(ae, /different person/);
  assert.match(validateAnnotation(truth({ khatauni: { status: 'ambiguous', candidates: ['1'] } })).join('\n'), /at least two candidates/);
  assert.match(validateAnnotation(truth({ khasra: { status: 'unreadable', value: '12' } })).join('\n'), /only "visible" fields carry a value/);
});

test('real-provider runs are refused until permitted use, provider approval, a limit and explicit confirmation are all in place', () => {
  const m: Manifest = emptyManifest();
  const all = realRunProblems(m, 'openai', {}, {}).join('\n');
  assert.match(all, /GS_EVAL_ALLOW_REAL=yes/); assert.match(all, /--limit is required/); assert.match(all, /--yes/);
  assert.match(all, /permitted use has not been established/); assert.match(all, /AI provider has not been approved/);
  assert.match(realRunProblems(m, 'openai', { GS_EVAL_ALLOW_REAL: 'yes', CI: 'true' }, { limit: 5, yes: true }).join('\n'), /not allowed in CI/);
  assert.match(realRunProblems(m, 'openai', { GS_EVAL_ALLOW_REAL: 'yes' }, { limit: 500, yes: true }).join('\n'), /1 to 100/);
  const ok: Manifest = { ...m, data_use: { ...m.data_use, status: 'approved', approved_by: 'MK', approved_on: '2026-12-20', ai_provider_processing_approved: true, approved_provider: 'openai' } };
  assert.deepEqual(realRunProblems(ok, 'openai', { GS_EVAL_ALLOW_REAL: 'yes' }, { limit: 10, yes: true }), []);
  assert.match(realRunProblems(ok, 'gemini', { GS_EVAL_ALLOW_REAL: 'yes' }, { limit: 10, yes: true }).join('\n'), /approved provider is "openai"/);
  assert.match(realRunProblems({ ...ok, data_use: { ...ok.data_use, retention_until: '2026-01-01' } }, 'openai', { GS_EVAL_ALLOW_REAL: 'yes' }, { limit: 10, yes: true }).join('\n'), /retention period ended/);
});

test('a real run with no provider configured stops before reading anything', async () => {
  const logs: string[] = [];
  const r = await main(['--dataset', FIXTURE, '--split', 'all', '--mode', 'real', '--limit', '1', '--yes'], { ...quiet, log: s => logs.push(s) });
  assert.equal(r.code, 2); assert.match(logs.join('\n'), /AI_PROVIDER must be openai or gemini/);
});

test('private output: inside the repository only when git-ignored', () => {
  assert.equal(outputIsPrivate(path.join(ROOT, 'eval-private', 'x', 'runs')).ok, true, 'eval-private/ is git-ignored');
  assert.equal(outputIsPrivate(path.join(ROOT, 'apps', 'api', 'eval', 'out')).ok, false);
  assert.equal(outputIsPrivate(path.join(ROOT, 'not-created-yet', 'deeper', 'runs')).ok, false, 'a folder that does not exist yet is still inside the repository');
  assert.equal(outputIsPrivate(path.join(ROOT, 'eval-private', 'not-yet', 'runs')).why, 'git-ignored');
  assert.equal(outputIsPrivate(path.join(os.tmpdir(), 'gs-eval-x')).ok, true);
});

test('the evaluation reads with exactly the WhatsApp prompt, and records its version', () => {
  const p = buildWhatsAppScanPrompt('HR');
  assert.ok(p.endsWith(WA_ID_RULE)); assert.match(p, /Jamabandi/); assert.match(whatsappPromptVersion('HR'), /^wa-scan-[0-9a-f]{12}$/);
  assert.notEqual(whatsappPromptVersion('HR'), whatsappPromptVersion('UP'));
});

test('synthetic fixture: valid, files match their hashes, and the mock run reports every planted failure', async () => {
  const { problems } = datasetReport(FIXTURE); assert.deepEqual(problems, []);
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-eval-'));
  const r = await main(['--dataset', FIXTURE, '--split', 'all', '--out', out], quiet);
  assert.equal(r.code, 0);
  for (const f of ['run.json', 'predictions.jsonl', 'scores.json', 'summary.md', 'report.md']) assert.ok(fs.existsSync(path.join(out, f)), f);
  assert.ok(!fs.existsSync(path.join(out, 'raw')), 'raw model text is not kept unless asked');
  const meta = JSON.parse(fs.readFileSync(path.join(out, 'run.json'), 'utf8'));
  assert.equal(meta.mode, 'mock'); assert.equal(meta.synthetic, true); assert.match(meta.prompt_version, /^wa-scan-/); assert.match(meta.git_commit, /^[0-9a-f]{40}$|unknown/);
  const summary = fs.readFileSync(path.join(out, 'summary.md'), 'utf8'); const report = fs.readFileSync(path.join(out, 'report.md'), 'utf8');
  assert.match(summary, /SYNTHETIC DEMONSTRATION/); assert.match(summary, /too few to estimate/);
  assert.doesNotMatch(summary, /112\/5\/2|रहन/, 'the shareable summary carries no document values');
  assert.match(report, /"\/\/" collapsed to "\/"/); assert.match(report, /misread and shown WITHOUT the ⚠️/); assert.match(report, /value invented/); assert.match(report, /value given for an unreadable field/);
  assert.match(report, /SY-JB-0006: timeout/);
  const scores = JSON.parse(fs.readFileSync(path.join(out, 'scores.json'), 'utf8'));
  assert.equal(scores.summary.docs.failed, 1); assert.equal(scores.summary.readability.humanNoAccepted, 0); assert.equal(scores.summary.readability.humanNoRejected, 1);
  fs.rmSync(out, { recursive: true, force: true });
});

test('held-out runs need a logged reason; "all" is only for the synthetic fixture', async () => {
  const logs: string[] = [];
  assert.equal((await main(['--dataset', FIXTURE, '--split', 'heldout'], { ...quiet, log: s => logs.push(s) })).code, 2);
  assert.match(logs.join('\n'), /heldout-reason/);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-eval-')); fs.cpSync(FIXTURE, tmp, { recursive: true });
  const mf = path.join(tmp, 'manifest.json'); const m = JSON.parse(fs.readFileSync(mf, 'utf8')); m.synthetic = false; m.documents.forEach((d: any) => { d.notes = ''; }); fs.writeFileSync(mf, JSON.stringify(m));
  logs.length = 0; assert.equal((await main(['--dataset', tmp, '--split', 'all'], { ...quiet, log: s => logs.push(s) })).code, 2);
  assert.match(logs.join('\n'), /only for the synthetic fixture/);
  const out = path.join(tmp, 'out');
  assert.equal((await main(['--dataset', tmp, '--split', 'heldout', '--heldout-reason', 'test of the log', '--out', out], quiet)).code, 0);
  assert.match(fs.readFileSync(path.join(tmp, 'heldout-log.jsonl'), 'utf8'), /test of the log/);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('dev / held-out assignment is by paper: every image of one paper lands in the same split; deterministic; assigned images never move', () => {
  // 20 papers; papers 1-5 have three images each (a clear photo, a blurred retake, a cropped retake)
  const mk = () => {
    const docs: ManifestDoc[] = []; let n = 0;
    for (let p = 1; p <= 20; p++) for (let v = 0; v < (p <= 5 ? 3 : 1); v++) {
      n++; const id = `HR-JB-${String(n).padStart(4, '0')}`; docs.push(doc({ doc_id: id, file: `documents/${id}.jpg`, source_document_id: `HR-SRC-${String(p).padStart(4, '0')}`, sha256: String(n).padStart(64, '0'),
        split: 'unassigned', capture: { quality: [v === 0 ? 'clear' : v === 1 ? 'blur' : 'cropped'], source: 'phone_photo', pages: 1 } }));
    }
    return { ...emptyManifest(), documents: docs };
  };
  const a = mk(), b = mk(); assignSplits(a); assignSplits(b);
  assert.deepEqual(a.documents.map(d => d.split), b.documents.map(d => d.split), 'deterministic');
  const bySrc = new Map<string, Set<string>>(); for (const d of a.documents) bySrc.set(d.source_document_id, new Set([...(bySrc.get(d.source_document_id) ?? []), d.split]));
  for (const [src, sp] of bySrc) assert.equal(sp.size, 1, `${src} is in one split only`);
  const heldPapers = [...bySrc].filter(([, sp]) => sp.has('heldout')).length;
  assert.ok(heldPapers >= 4 && heldPapers <= 8, `about 30% of papers held out (${heldPapers} of 20)`);
  assert.deepEqual(validateManifest(a), []);
  // a new retake of a paper that is already held out joins it there
  const c = mk(); assignSplits(c); const held = c.documents.find(d => d.split === 'heldout')!;
  c.documents.push(doc({ doc_id: 'HR-JB-0099', file: 'documents/HR-JB-0099.jpg', source_document_id: held.source_document_id, sha256: 'f'.repeat(64), split: 'unassigned' }));
  assignSplits(c); assert.equal(c.documents.at(-1)!.split, 'heldout');
  // a manifest that splits one paper is refused
  const bad = mk(); assignSplits(bad); const src = bad.documents[0]!.source_document_id;
  bad.documents.filter(d => d.source_document_id === src).forEach((d, i) => { d.split = i ? 'heldout' : 'dev'; });
  assert.match(validateManifest(bad).join('\n'), /images of the same paper are in more than one split/);
  assert.match(validateManifest({ ...emptyManifest(), documents: [doc({ source_document_id: '' })] }).join('\n'), /source_document_id must look like/);
});

test('two images with the same village and record numbers but different source IDs are caught (as a problem if they are in different splits)', () => {
  const t = truth({ village: { status: 'visible', value: 'डेमो नगर' }, khewat: { status: 'visible', value: 'K-014' }, khasra: { status: 'visible', value: '45//12' } });
  const d1 = doc({ doc_id: 'HR-JB-0001', source_document_id: 'HR-SRC-0001', split: 'dev' }), d2 = doc({ doc_id: 'HR-JB-0002', source_document_id: 'HR-SRC-0002', sha256: 'b'.repeat(64), split: 'heldout' });
  const found = sameContentAcrossSources([d1, d2], new Map([['HR-JB-0001', t], ['HR-JB-0002', { ...t, doc_id: 'HR-JB-0002' }]]));
  assert.deepEqual(found, [{ a: 'HR-JB-0001', b: 'HR-JB-0002', crossSplit: true }]);
  assert.deepEqual(sameContentAcrossSources([d1, { ...d2, source_document_id: 'HR-SRC-0001' }], new Map([['HR-JB-0001', t], ['HR-JB-0002', t]])), [], 'same source: fine');
});

test('the dataset loader refuses a document with no annotation', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-eval-')); fs.cpSync(FIXTURE, tmp, { recursive: true });
  fs.rmSync(path.join(tmp, 'annotations', 'SY-JB-0001.json'));
  assert.match(loadDataset(tmp).problems.join('\n'), /SY-JB-0001: no annotation file/);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('second-reading experiment: off by default; when on, agreement and disagreement are reported and never resolved by code', async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-eval-'));
  await main(['--dataset', FIXTURE, '--split', 'all', '--out', out], quiet);
  assert.doesNotMatch(fs.readFileSync(path.join(out, 'summary.md'), 'utf8'), /second, record-numbers-only/);
  const out2 = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-eval-'));
  await main(['--dataset', FIXTURE, '--split', 'all', '--second-read', '--out', out2], quiet);
  const s = JSON.parse(fs.readFileSync(path.join(out2, 'scores.json'), 'utf8')).summary.secondRead;
  assert.equal(s.disagree, 1); assert.equal(s.disagreeSecondRight, 1, 'SY-JB-0002: the second reading kept "//"');
  assert.equal(s.agreeBothWrong, 1, 'SY-JB-0005: both say 71 for a printed 77, which a second reading cannot catch');
  assert.deepEqual(parseSecondRead('{"khasra":{"value":"112//5/2","characters":["1","1","2","/","5","/","2"]}}').find(x => x.key === 'khasra'),
    { key: 'khasra', value: '112//5/2', spelled: '112/5/2', selfConsistent: false }, 'a spelling that does not match its value is flagged, not trusted');
  for (const d of [out, out2]) fs.rmSync(d, { recursive: true, force: true });
});

test('identifier trace (synthetic): our code keeps the value at every stage; a raw response that already lost a slash is a reading error', async () => {
  const a = await trace('112//5/2', '112//5/2');
  for (const [stage, v] of a.slice(1, 8)) assert.equal(v, '112//5/2', stage);
  const b = await trace('112//5/2', '112/5/2');
  assert.equal(b[1]![1], '112/5/2', 'already wrong in the raw model text');
  for (const [stage, v] of b.slice(2, 8)) assert.equal(v, '112/5/2', `${stage}: carried unchanged, not altered further`);
  assert.equal(b[8]![1], '112//5/2 (self)'); assert.match(b[9]![1], /you typed it \(the photo was read as `112\/5\/2`\)/);
});
