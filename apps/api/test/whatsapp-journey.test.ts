/**
 * WhatsApp verification-and-correction journey, record-number handling, and the next-step checklist.
 * Synthetic readings and mocked providers only: these prove what the APPLICATION does with a value, not how well the AI reads.
 * "Confirmed by the person" is never treated as "verified".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import { handle, newSession, parseCorrection, type BotDeps } from '../src/modules/whatsapp/bot.ts';
import { whatsappRoutes } from '../src/modules/whatsapp/routes.ts';
import { cleanIdentifier, readWithProvider } from '../src/modules/whatsapp/extract.ts';
import { normalizeDocumentScan, parseModelJson, type ScanResult } from '../src/ai/prompts.ts';
import { basisBlock, Chat, replayWithCorrections, universalChecks } from '../eval/journey.ts';
import { jamabandi, runScenario, SCENARIOS } from '../eval/checklist.ts';
import type { Annotation } from '../eval/schema.ts';

const f = (value: string | null, confidence = 0.95) => ({ value, confidence });
const FIXTURE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'test-fixtures', 'synthetic', 'eval-jamabandi');
/** Formats seen in Haryana records, plus the failure case. Each must survive every stage unchanged. */
const IDS = ['112//5/2', '112/5/2', '0045', '007//01', 'K-014', 'KH-022', '45//12 मिन', '१२३//४', '12/1-2', '33//7/1/2', '5//7 min'];
const rawModel = (khasra: unknown, extra: Record<string, unknown> = {}) => JSON.stringify({
  kind: 'record_of_rights', language: 'Hindi', summary: 'Synthetic', synthetic: true, quality: { readable: true, note: '' },
  fields: { owner: { value: 'Ramesh Kumar', confidence: 0.95 }, khewat: { value: 'K-014', confidence: 0.95 }, khasra: { value: khasra, confidence: 1 }, area: { value: '16', confidence: 0.9 }, unit: { value: 'kanal', confidence: 0.9 }, ...extra },
  facts: {},
});
const fakeProvider = (text: string) => ({ name: 'fake', model: 'fake', chat: async () => '', scan: async () => text });

/* ---------- 1. record numbers as exact strings, stage by stage ---------- */

test('record numbers survive raw response → parsing → reading step unchanged (every slash, zero, letter and script)', async () => {
  for (const id of IDS) {
    assert.equal(normalizeDocumentScan(parseModelJson(rawModel(id))).fields.khasra!.value, id, `parse: ${id}`);
    assert.equal((await readWithProvider(fakeProvider(rawModel(id)) as any, Buffer.from('x'), 'image/jpeg', 'HR')).scan.fields.khasra!.value, id, `reading step: ${id}`);
    assert.equal(normalizeDocumentScan(parseModelJson('```json\n' + rawModel(id) + '\n```')).fields.khasra!.value, id, `code-fenced: ${id}`);
  }
  // JSON may escape "/" as "\/"; that is still two slashes after parsing
  assert.equal(normalizeDocumentScan(parseModelJson('{"kind":"record_of_rights","fields":{"khasra":{"value":"112\\/\\/5\\/2","confidence":1}}}')).fields.khasra!.value, '112//5/2');
});

test('the only identifier normalisation is removing whitespace at the very start and end; nothing inside changes', async () => {
  assert.equal(cleanIdentifier('  112//5/2\n'), '112//5/2');
  assert.equal(cleanIdentifier('112 // 5/2'), '112 // 5/2', 'inner spaces are kept');
  assert.equal(cleanIdentifier('   '), null); assert.equal(cleanIdentifier(null), null);
  const { scan } = await readWithProvider(fakeProvider(rawModel('  0045  ')) as any, Buffer.from('x'), 'image/jpeg', 'HR');
  assert.equal(scan.fields.khasra!.value, '0045');
});

test('a record number given as a JSON number is not converted (its leading zeros are already lost): it is treated as not read', async () => {
  const { scan } = await readWithProvider(fakeProvider(rawModel(45)) as any, Buffer.from('x'), 'image/jpeg', 'HR');
  assert.equal(scan.fields.khasra!.value, null);
  const c = new Chat(); await c.start(); const r = (await c.photo(scan)).replies.join('\n');
  assert.match(r, /Khasra: — not read ⚠️/);
});

test('every format round-trips into the case, the read-back, the per-number check and the final checklist exactly', async () => {
  for (const id of IDS) {
    const c = new Chat(); await c.start();
    const rb = (await c.photo(jamabandi({ khasra: f(id, 1) }))).replies.join('\n');
    assert.ok(rb.includes('`' + id + '` ⚠️'), `read-back shows ${id} exactly, flagged`);
    assert.equal(c.s.c.record.khasra.value, id);
    await c.text('1'); await c.text('1'); await c.text('1');
    const ask = c.turns.at(-1)!.replies.join('\n');
    assert.ok(ask.includes('`' + id + '`') && /Khasra/.test(ask), `the khasra check shows ${id}`);
    await c.text('1'); await c.text('1');
    assert.ok(basisBlock(c.all()).includes('`' + id + '` — read from the photo, you checked it against the paper'), `checklist keeps ${id}`);
  }
});

test('the message sent to WhatsApp carries "112//5/2" byte for byte (Cloud API request body)', async () => {
  const w = await waApp(rawModel('112//5/2'));
  await w.say('m1', { type: 'text', text: { body: 'English' } }); await w.say('m2', { type: 'text', text: { body: 'yes' } });
  await w.say('m3', { type: 'image', image: { id: '555', mime_type: 'image/jpeg' } });
  assert.ok(w.sent.some(b => b.includes('`112//5/2`')));
  assert.ok(!w.sent.some(b => /`112\/5\/2`/.test(b)));
});

/* ---------- 2. confidence is never proof; every number is checked by the person ---------- */

test('a confidently wrong reading (112/5/2 at confidence 1.0) is still put to the person, who can type the right value', async () => {
  const c = new Chat(); await c.start();
  await c.photo(jamabandi({ khasra: f('112/5/2', 1), khewat: f('K-014', 1), khatauni: f('KH-022', 1) }));
  const first = await c.text('1');
  assert.equal(c.s.step, 'idcheck'); assert.match(first[0]!, /Khewat\* \(1 of 3\)/);
  await c.text('1'); await c.text('1'); // khewat, khatauni: exactly the same
  assert.match(c.turns.at(-1)!.replies[0]!, /Khasra\* \(3 of 3\)[\s\S]*`112\/5\/2`/);
  const r = await c.text('112//5/2'); // a bare value while checking the khasra is a correction to the khasra
  assert.match(r[0]!, /Khasra changed from `112\/5\/2` to `112\/\/5\/2`/);
  assert.equal(c.s.step, 'alive');
  assert.deepEqual(c.s.c.record.khasra, { value: '112//5/2', source: 'self' });
  assert.deepEqual(c.s.readings!.khasra!.map(x => x.value), ['112/5/2'], 'the original reading is kept separately (provenance)');
  await c.text('1');
  assert.match(basisBlock(c.all()), /Khasra: `112\/\/5\/2` — you typed it \(the photo was read as `112\/5\/2`\)/);
});

test('"1" on the read-back does not confirm record numbers; each needs its own answer, and "2" leaves it marked unchecked', async () => {
  const c = new Chat(); await c.start(); await c.photo(jamabandi());
  await c.text('1');
  assert.equal(c.s.c.record.owner.source, 'confirmed'); assert.equal(c.s.c.record.khewat.source, 'extracted'); assert.equal(c.s.c.record.khasra.source, 'extracted');
  await c.text('1'); assert.equal(c.s.c.record.khewat.source, 'confirmed');
  const two = await c.text('2'); // cannot read the khatauni on the paper
  assert.match(two[0]!, /not checked by you/); assert.equal(c.s.c.record.khatauni.source, 'extracted');
  await c.text('1'); await c.text('1');
  const t = c.all();
  assert.match(basisBlock(t), /Khatauni: `KH-022` — read from the photo, \*not\* checked by you ⚠️/);
  assert.match(t, /Not checked against your paper: Khatauni `KH-022`/);
});

test('unclear answers while checking a number change nothing and repeat the same question', async () => {
  const c = new Chat(); await c.start(); await c.photo(jamabandi({ khasra: f('112/5/2', 1) })); await c.text('1'); await c.text('1'); await c.text('1');
  for (const msg of ['112/5/2 or 112//5/2', '112//5/2?', 'hello', 'khasra']) {
    const r = await c.text(msg);
    assert.match(r[0]!, /🤔/, msg); assert.match(r[1]!, /Khasra\* \(3 of 3\)/, `${msg}: same question again`);
    assert.deepEqual(c.s.c.record.khasra, { value: '112/5/2', source: 'extracted', confidence: 1 }, `${msg}: saved value unchanged`);
  }
  const photo = await c.send({ kind: 'media', mediaId: 'x', mime: 'image/jpeg' });
  assert.match(photo.join('\n'), /Khasra\* \(3 of 3\)/, 'a photo is not read here and not taken as an answer'); assert.equal(c.scans, 1);
});

/* ---------- 3. corrections: kept, attached to the right field, surviving everything later ---------- */

test('parsing: exact as typed; anything unclear is asked about, never guessed', () => {
  assert.deepEqual(parseCorrection('khasra 112//5/2'), { key: 'khasra', value: '112//5/2' });
  assert.deepEqual(parseCorrection('खसरा 45//12 मिन'), { key: 'khasra', value: '45//12 मिन' });
  assert.deepEqual(parseCorrection('khewat 0045'), { key: 'khewat', value: '0045' }, 'leading zeros kept');
  assert.deepEqual(parseCorrection('owner Ramesh Kumar'), { key: 'owner', value: 'Ramesh Kumar' });
  assert.deepEqual(parseCorrection('मालिक: रमेश कुमार पुत्र हरि सिंह'), { key: 'owner', value: 'रमेश कुमार पुत्र हरि सिंह' });
  assert.deepEqual(parseCorrection('area 15 kanal 4 marla'), { key: 'area', value: '15 kanal 4 marla' });
  assert.deepEqual(parseCorrection('khasra 112/5/2 or 112//5/2'), { key: 'khasra', unclear: 'alternatives' });
  assert.deepEqual(parseCorrection('खसरा 112/5/2 या 112//5/2'), { key: 'khasra', unclear: 'alternatives' });
  assert.deepEqual(parseCorrection('khasra 112/5/2 112//5/2'), { key: 'khasra', unclear: 'alternatives' });
  assert.deepEqual(parseCorrection('khasra 112//5/2?'), { key: 'khasra', unclear: 'alternatives' });
  assert.deepEqual(parseCorrection('owner Ram or Shyam'), { key: 'owner', unclear: 'alternatives' });
  assert.deepEqual(parseCorrection('112//5/2'), { unclear: 'no-field' });
  assert.deepEqual(parseCorrection('khasra'), { key: 'khasra', unclear: 'no-value' });
  assert.deepEqual(parseCorrection('area sixteen'), { key: 'area', unclear: 'no-value' });
  assert.equal(parseCorrection('1'), null); assert.equal(parseCorrection('Meera wife, Raju son'), null);
});

test('before confirming: names, area and record numbers corrected; a correction to a correction; ambiguous ones change nothing', async () => {
  const c = new Chat(); await c.start();
  await c.photo(jamabandi({ khasra: f('112/5/2', 1), khewat: f('K-O14'), owner: f('Ramesh Kumr') }));
  await c.text('khasra 112//5/3'); await c.text('khasra 112//5/2');
  const amb = await c.text('khasra 112//5/2 or 112//5/3');
  assert.match(amb[0]!, /🤔/); assert.equal(c.s.c.record.khasra.value, '112//5/2', 'ambiguous: the previous saved value is unchanged');
  await c.text('khewat K-014'); await c.text('owner Ramesh Kumar'); await c.text('area 15 kanal 4 marla');
  const r = c.s.c.record;
  assert.deepEqual([r.khasra.value, r.khewat.value, r.owner.value, r.area.value, r.unit.value], ['112//5/2', 'K-014', 'Ramesh Kumar', '15 kanal 4 marla', '']);
  assert.ok([r.khasra, r.khewat, r.owner, r.area].every(x => x.source === 'self'));
  assert.equal(r.village.value, 'Demo Nagar'); assert.equal(r.khatauni.value, 'KH-022', 'other fields untouched');
  await c.confirm();
  assert.equal(c.turns.filter(t => /🔢 \*/.test(t.replies.join())).length, 1, 'only the untyped number (khatauni) is checked; typed ones are the person’s own');
  assert.match(c.all(), /The record shows \*Ramesh Kumar\*/);
  await c.text('1');
  const b = basisBlock(c.all());
  assert.match(b, /Khasra: `112\/\/5\/2` — you typed it \(the photo was read as `112\/5\/2`\)/);
  assert.match(b, /Owner: \*Ramesh Kumar\* — you typed it/); assert.match(b, /Area: \*15 kanal 4 marla\* — you typed it/);
  assert.match(b, /`112\/5\/2` → `112\/\/5\/3`[\s\S]*`112\/\/5\/3` → `112\/\/5\/2`/, 'corrections listed in order');
});

test('later stages: record numbers can be corrected while checking numbers, during the owner questions and after the result; owner names are locked after the check', async () => {
  const c = new Chat(); await c.start(); await c.photo(jamabandi()); await c.text('1');
  assert.match((await c.text('khasra 45//13'))[0]!, /Khasra changed from `45\/\/12` to `45\/\/13`/);
  assert.equal(c.s.step, 'idcheck'); assert.ok(!c.s.idQueue!.includes('khasra'), 'a typed number is not asked about again');
  await c.text('owner Ramesh K.'); assert.equal(c.s.c.record.owner.value, 'Ramesh K.', 'owner still correctable while numbers are checked');
  await c.text('1'); await c.text('1'); assert.equal(c.s.step, 'alive');
  assert.match((await c.text('khewat K-015'))[1]!, /is this person alive/);
  assert.match((await c.text('owner Suresh'))[0]!, /only be changed before the owner questions/); assert.equal(c.s.c.record.owner.value, 'Ramesh K.');
  await c.text('1');
  const after = (await c.text('khatauni KH-023')).join('\n');
  assert.match(basisBlock(after), /Khatauni: `KH-023` — you typed it/); assert.equal(c.s.step, 'done');
  const unclear = await c.text('khatauni KH-023 or KH-024');
  assert.equal(unclear.length, 2); assert.equal(c.s.c.record.khatauni.value, 'KH-023');
});

test('a correction survives the exact same photo, a later photo of the same page, and a conflicting record', async () => {
  const c = new Chat(); await c.start();
  const p = await c.photo(jamabandi({ khasra: f('112/5/2', 1) }));
  await c.text('khasra 112//5/2');
  assert.match((await c.samePhoto(p.id))[0]!, /same photo/); assert.equal(c.scans, 1);
  assert.deepEqual(c.s.c.record.khasra, { value: '112//5/2', source: 'self' });
  const other = (await c.photo(jamabandi({ khasra: f('112/5/2', 1) }))).replies.join('\n');
  assert.match(other, /Khasra: `112\/\/5\/2` ✏️ \(you typed this\)/);
  assert.match(other, /this photo shows `112\/5\/2`; I kept `112\/\/5\/2` that you typed/);
  await c.confirm(); await c.text('1');
  const conflict = (await c.photo(jamabandi({ khasra: f('113//5/2', 1) }))).replies.join('\n');
  assert.match(conflict, /Khasra: your case has `112\/\/5\/2` \(you typed it\), this paper shows `113\/\/5\/2`/);
  assert.equal(c.s.c.record.khasra.value, '112//5/2'); assert.equal(c.s.step, 'done');
  assert.match(basisBlock(conflict), /Khasra: `112\/\/5\/2` — you typed it/);
  assert.match(conflict, /Your papers disagree: Khasra `112\/\/5\/2` vs `113\/\/5\/2`/);
  assert.deepEqual(c.s.readings!.khasra!.map(x => x.value), ['112/5/2', '112/5/2', '113//5/2'], 'every reading kept as provenance');
});

test('a reading still in flight cannot overwrite a correction typed while it was running', async () => {
  let release!: (s: ScanResult) => void;
  const s = newSession(); let n = 0;
  const d: BotDeps = { readMedia: async id => ({ bytes: Buffer.from(`p-${id}`), mime: 'image/jpeg' }), now: () => new Date('2026-12-16T10:00:00Z'), maxScansPerSession: 8,
    scan: async () => (++n === 1 ? jamabandi({ khasra: f('112/5/2', 1) }) : new Promise<ScanResult>(r => { release = r; })) };
  await handle(s, { kind: 'text', text: 'English' }, d); await handle(s, { kind: 'text', text: 'yes' }, d);
  await handle(s, { kind: 'media', mediaId: 'a', mime: 'image/jpeg' }, d);
  const slow = handle(s, { kind: 'media', mediaId: 'b', mime: 'image/jpeg' }, d); // second photo: reading starts
  await new Promise(r => setImmediate(r));
  await handle(s, { kind: 'text', text: 'khasra 112//5/2' }, d); // typed while that reading runs
  release(jamabandi({ khasra: f('112/5/2', 1) }));
  const r = (await slow).join('\n');
  assert.deepEqual(s.c.record.khasra, { value: '112//5/2', source: 'self' }, 'the late reading did not overwrite the newer correction');
  assert.match(r, /I kept `112\/\/5\/2` that you typed/);
});

test('webhook: photo and correction in order, then Meta re-delivers the old photo message; the correction stands', async () => {
  const w = await waApp(rawModel('112/5/2'));
  await w.say('m1', { type: 'text', text: { body: 'English' } }); await w.say('m2', { type: 'text', text: { body: 'yes' } });
  await w.say('m3', { type: 'image', image: { id: '555', mime_type: 'image/jpeg' } });
  await w.say('m4', { type: 'text', text: { body: 'khasra 112//5/2' } });
  const before = w.sent.length;
  await w.say('m3', { type: 'image', image: { id: '555', mime_type: 'image/jpeg' } }); // retried delivery: same message id
  assert.equal(w.sent.length, before, 'a re-delivered message is ignored');
  await w.say('m5', { type: 'image', image: { id: '555', mime_type: 'image/jpeg' } }); // a new message with the same file
  assert.match(w.sent.at(-2)!, /same photo/);
  for (const [id, body] of [['m6', '1'], ['m7', '1'], ['m8', '1']] as const) await w.say(id, { type: 'text', text: { body } }); // read-back, khewat check, owner alive
  await w.say('m4', { type: 'text', text: { body: 'khasra 112//5/2' } }); // the correction itself re-delivered: also ignored
  assert.equal(w.prompts.length, 1, 'one AI reading only');
  assert.ok(w.sent.some(b => /Khasra: `112\/\/5\/2` — you typed it \(the photo was read as `112\/5\/2`\)/.test(b)), 'final checklist shows the correction and its provenance');
});

test('"new" and "delete" clear the case, corrections, readings, checks and conflicts; old record numbers never reappear', async () => {
  const c = new Chat(); await c.start(); await c.photo(jamabandi({ khasra: f('112/5/2', 1) })); await c.text('khasra 112//5/2'); await c.confirm(); await c.text('1');
  await c.photo(jamabandi({ khewat: f('K-099') }));
  assert.ok(c.s.conflicts?.length && c.s.edits?.length && c.s.readings);
  await c.text('new');
  assert.equal(c.s.step, 'photo');
  for (const k of ['edits', 'conflicts', 'readings', 'idQueue', 'seen', 'owners'] as const) assert.equal(c.s[k], undefined, k);
  assert.equal(c.s.c.record.khasra.value, '');
  const mark = c.turns.length;
  await c.photo(jamabandi({ khasra: f('77//1', 1), khewat: f('K-500'), khatauni: f('KH-501') })); await c.confirm(); await c.text('1');
  const later = c.turns.slice(mark).flatMap(t => t.replies).join('\n');
  assert.doesNotMatch(later, /`112\/\/5\/2`|`112\/5\/2`|`K-099`|`K-014`/, 'no value from the previous case leaks into the new one (the fixed help example is not a case value)');
  await c.text('delete');
  assert.equal(c.s.step, 'new'); assert.equal(c.s.readings, undefined); assert.equal(c.s.c.record.khasra.value, '');
});

test('a correction before any photo asks for the photo first', async () => {
  const c = new Chat(); await c.start();
  assert.match((await c.text('khasra 45//12'))[0]!, /Send a photo of the record first/); assert.equal(c.s.c.record.khasra.value, '');
});

test('accepting a correct reading: nothing is called verified; numbers are "checked against the paper", other fields "confirmed"', async () => {
  const c = new Chat(); await c.start(); await c.photo(jamabandi()); await c.confirm(); await c.text('1');
  const b = basisBlock(c.all());
  assert.match(b, /none of it checked against the official record/);
  assert.match(b, /Khasra: `45\/\/12` — read from the photo, you checked it against the paper/);
  assert.match(b, /Village: \*Demo Nagar\* — read from the photo, you confirmed it/);
  for (const x of universalChecks(c)) assert.ok(x.ok, x.name);
});

/* ---------- 4. checklist scenarios and replays ---------- */

for (const sc of SCENARIOS) {
  test(`checklist scenario ${sc.id}: ${sc.title}`, async () => {
    const { checks } = await runScenario(sc);
    for (const x of checks) assert.ok(x.ok, `${x.name}${x.detail ? ` (${x.detail})` : ''}`);
  });
}

test('replaying the synthetic fixture readings with ground-truth corrections: every journey check passes', async () => {
  for (const id of ['SY-JB-0001', 'SY-JB-0002', 'SY-JB-0005']) {
    const scan = normalizeDocumentScan(JSON.parse(fs.readFileSync(path.join(FIXTURE, 'mock-responses', `${id}.json`), 'utf8')));
    const truth = JSON.parse(fs.readFileSync(path.join(FIXTURE, 'annotations', `${id}.json`), 'utf8')) as Annotation;
    const { checks, corrected } = await replayWithCorrections(scan, truth);
    if (id === 'SY-JB-0002') assert.deepEqual(corrected, ['khasra']);
    if (id === 'SY-JB-0005') assert.deepEqual(corrected, ['khewat']);
    for (const x of checks) assert.ok(x.ok, `${id}: ${x.name} ${x.detail}`);
  }
});

/** WhatsApp routes only, with a fake Graph API and a fake AI that returns `scanText`. Message ids are chosen by the test. */
async function waApp(scanText: string) {
  const prompts: string[] = []; const sent: string[] = [];
  const fakeFetch = (async (url: string, init: any) => {
    if (url.endsWith('/1111/messages')) { sent.push(JSON.parse(init.body).text.body); return new Response('{}', { status: 200 }); }
    if (url.includes('/555?')) return Response.json({ url: 'https://lookaside.fbsbx.com/x', mime_type: 'image/jpeg', file_size: 3 });
    if (url.startsWith('https://lookaside.fbsbx.com/')) return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'image/jpeg' } });
    return new Response('', { status: 404 });
  }) as typeof fetch;
  const hooks: { idle?: () => Promise<void> } = {};
  const app = Fastify();
  await app.register(whatsappRoutes({ wa: { token: 'EAAtesttoken', phoneNumberId: '1111', appSecret: 'app-secret', verifyToken: 'verify-token-123456', graphVersion: 'v23.0' },
    provider: { name: 'fake', model: 'fake', chat: async () => 'x', scan: async (a: { prompt: string }) => { prompts.push(a.prompt); return scanText; } } as any,
    secret: 'x'.repeat(40), maxBytes: 1_000_000, globalScanDailyLimit: 50, fetchImpl: fakeFetch, hooks }), { prefix: '/wa' });
  await app.ready();
  const say = async (id: string, m: object) => {
    const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ value: { metadata: { phone_number_id: '1111' }, messages: [{ id, from: '919000000009', ...m }] } }] }] });
    await app.inject({ method: 'POST', url: '/wa/webhook', payload, headers: { 'content-type': 'application/json', 'x-hub-signature-256': 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(payload).digest('hex') } });
    await hooks.idle!();
  };
  return { app, prompts, sent, say };
}

test('WhatsApp re-delivering earlier messages after a withdrawal does not resend the withdrawn example', async () => {
  const w = await waApp(rawModel('112//5/2'));
  const t = (id: string, body: string) => w.say(id, { type: 'text', text: { body } });
  await t('a1', 'English'); await t('a2', 'yes'); await w.say('a3', { type: 'image', image: { id: '555', mime_type: 'image/jpeg' } });
  let i = 0; for (const b of ['1', '1', '1', '2', 'Meera wife, Raju son, Sita daughter, Kamla mother', '1', 'shares', '1', '1', '1', '1', '1', '1/2']) await t(`b${++i}`, b);
  await t('final', '1');
  assert.match(w.sent.join('\n'), /\(share example 1\)[\s\S]*1\/4 of their interest = 1\/8 of the whole khewat/);
  const m = w.sent.length; await t('fix', 'share 1/3');
  const n = w.sent.length;
  const replies = w.sent.slice(m); const k = replies.findIndex(x => /^⚠️ \*Share example 1 is withdrawn\* — the record's owner or share changed after it was sent/.test(x));
  assert.ok(k >= 0, 'explicit notice sent'); assert.ok(k < replies.findIndex(x => /Listed in Haryana's published guide/.test(x)), 'before the new summary and checklist');
  await t('final', '1'); await t('b7', 'shares'); await t('fix', 'share 1/3'); // the same message ids again
  assert.equal(w.sent.length, n, 'nothing is sent for re-delivered messages');
  await t('next', 'khasra 45//13');
  const later = w.sent.slice(n).join('\n');
  assert.doesNotMatch(later, /1\/8 of the whole khewat|\(share example 1\)|is withdrawn/); assert.match(later, /Listed in Haryana's published guide/);
});
