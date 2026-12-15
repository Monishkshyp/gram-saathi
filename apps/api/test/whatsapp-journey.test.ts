/**
 * WhatsApp verification-and-correction journey, and the next-step checklist (synthetic readings; no AI calls).
 * Covers the cases in docs/evaluation/whatsapp/README.md §4–5. "Confirmed by the person" is never treated as "verified".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCorrection } from '../src/modules/whatsapp/bot.ts';
import { normalizeDocumentScan } from '../src/ai/prompts.ts';
import { basisBlock, Chat, replayWithCorrections, universalChecks } from '../eval/journey.ts';
import { jamabandi, runScenario, SCENARIOS } from '../eval/checklist.ts';
import type { Annotation } from '../eval/schema.ts';

const f = (value: string | null, confidence = 0.95) => ({ value, confidence });
const FIXTURE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'test-fixtures', 'synthetic', 'eval-jamabandi');

test('corrections are parsed exactly as typed; anything unclear is asked about, never guessed', () => {
  assert.deepEqual(parseCorrection('khasra 112//5/2'), { key: 'khasra', value: '112//5/2' });
  assert.deepEqual(parseCorrection('खसरा 45//12 मिन'), { key: 'khasra', value: '45//12 मिन' }, 'a Haryana "min" suffix is part of the number');
  assert.deepEqual(parseCorrection('owner Ramesh Kumar'), { key: 'owner', value: 'Ramesh Kumar' });
  assert.deepEqual(parseCorrection('मालिक: रमेश कुमार पुत्र हरि सिंह'), { key: 'owner', value: 'रमेश कुमार पुत्र हरि सिंह' });
  assert.deepEqual(parseCorrection('area 15 kanal 4 marla'), { key: 'area', value: '15 kanal 4 marla' });
  assert.deepEqual(parseCorrection('रकबा 8 कनाल'), { key: 'area', value: '8 कनाल' });
  assert.deepEqual(parseCorrection('village Demo Nagar'), { key: 'village', value: 'Demo Nagar' });
  // unclear: two readings, a bare number, no value, letters where a number is needed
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

test('accepting a correct reading: every value is marked "you confirmed it", nothing is called verified', async () => {
  const c = new Chat(); await c.start(); await c.photo(jamabandi()); await c.text('1'); await c.text('1');
  assert.equal(c.s.step, 'done');
  for (const k of ['owner', 'khewat', 'khasra', 'area'] as const) assert.equal(c.s.c.record[k].source, 'confirmed');
  const b = basisBlock(c.all());
  assert.match(b, /none of it checked against the official record/); assert.match(b, /Khasra: `45\/\/12` — read from the photo, you confirmed it/);
  for (const x of universalChecks(c)) assert.ok(x.ok, x.name);
});

test('correcting names, area and record numbers; a correction to a correction; all kept on the right field', async () => {
  const c = new Chat(); await c.start();
  await c.photo(jamabandi({ khasra: f('112/5/2', 1), khewat: f('K-O14'), owner: f('Ramesh Kumr'), area: f('16'), unit: f('kanal') }));
  assert.match((await c.text('khasra 112//5/3'))[0]!, /Khasra changed from `112\/5\/2` to `112\/\/5\/3`/);
  assert.match((await c.text('khasra 112//5/2'))[0]!, /from `112\/\/5\/3` to `112\/\/5\/2`/, 'a correction to an earlier correction');
  await c.text('khewat K-014'); await c.text('owner Ramesh Kumar'); await c.text('area 15 kanal 4 marla');
  const r = c.s.c.record;
  assert.deepEqual([r.khasra.value, r.khewat.value, r.owner.value, r.area.value, r.unit.value], ['112//5/2', 'K-014', 'Ramesh Kumar', '15 kanal 4 marla', '']);
  assert.ok([r.khasra, r.khewat, r.owner, r.area].every(x => x.source === 'self'));
  assert.equal(r.village.value, 'Demo Nagar', 'other fields untouched'); assert.equal(r.khatauni.value, 'KH-022');
  assert.equal(c.s.edits!.length, 5);
  await c.text('1');
  assert.match(c.all(), /The record shows \*Ramesh Kumar\*/, 'the owner question uses the corrected name');
  await c.text('1');
  const b = basisBlock(c.all());
  assert.match(b, /Khasra: `112\/\/5\/2` — you typed it/); assert.match(b, /Owner: \*Ramesh Kumar\* — you typed it/); assert.match(b, /Area: \*15 kanal 4 marla\* — you typed it/);
  assert.match(b, /Village: \*Demo Nagar\* — read from the photo, you confirmed it/);
});

test('corrections after confirming: record numbers can still be fixed and the checklist is refreshed; owner names cannot', async () => {
  const c = new Chat(); await c.start(); await c.photo(jamabandi()); await c.text('1');
  const during = await c.text('khewat K-015');
  assert.match(during[0]!, /Khewat changed from `K-014` to `K-015`/); assert.match(during[1]!, /is this person alive/, 'the owner question is asked again');
  const locked = await c.text('owner Suresh');
  assert.match(locked[0]!, /only be changed before the owner questions/); assert.equal(c.s.c.record.owner.value, 'Ramesh Kumar');
  await c.text('1');
  const after = (await c.text('khasra 45//13')).join('\n');
  assert.match(after, /Khasra changed from `45\/\/12` to `45\/\/13`/); assert.match(basisBlock(after), /Khasra: `45\/\/13` — you typed it/);
  assert.equal(c.s.step, 'done');
  const unclear = await c.text('khasra 45//13 or 45//14');
  assert.equal(unclear.length, 2, 'an unclear correction after the result gets the question back and the short next line, not the whole checklist'); assert.match(unclear[1]!, /New case: type \*new\*/);
  assert.equal(c.s.c.record.khasra.value, '45//13');
});

test('ambiguous corrections are asked about and change nothing', async () => {
  const c = new Chat(); await c.start(); await c.photo(jamabandi({ khasra: f('112/5/2', 1) }));
  for (const msg of ['khasra 112/5/2 or 112//5/2', 'khasra 112//5/2?', '112//5/2', 'khasra']) {
    const r = await c.text(msg);
    assert.match(r[0]!, /🤔/, msg); assert.match(r[1]!, /Is this correct\?/, `${msg}: the question is repeated`);
    assert.equal(c.s.c.record.khasra.value, '112/5/2', `${msg}: nothing changed`); assert.equal(c.s.step, 'confirm');
  }
  assert.equal(c.s.edits, undefined);
});

test('the same photo after a correction cannot overwrite it; a different photo of the same page shows the typed value and the difference', async () => {
  const c = new Chat(); await c.start();
  const p = await c.photo(jamabandi({ khasra: f('112/5/2', 1) }));
  await c.text('khasra 112//5/2');
  const same = await c.samePhoto(p.id);
  assert.match(same[0]!, /same photo/); assert.equal(c.scans, 1, 'not read again');
  assert.equal(c.s.c.record.khasra.value, '112//5/2'); assert.equal(c.s.c.record.khasra.source, 'self');
  const other = (await c.photo(jamabandi({ khasra: f('112/5/2', 1) }))).replies.join('\n');
  assert.match(other, /Khasra: `112\/\/5\/2` ✏️ \(you typed this\)/, 'the read-back shows what the case holds');
  assert.match(other, /this photo shows `112\/5\/2`; I kept `112\/\/5\/2` that you typed/);
  assert.equal(c.s.c.record.khasra.value, '112//5/2');
});

test('a later record that disagrees is reported, changes nothing, and does not restart a finished conversation', async () => {
  const c = new Chat(); await c.start(); await c.photo(jamabandi()); await c.text('1'); await c.text('1');
  const before = JSON.stringify(c.s.c.record);
  const r = (await c.photo(jamabandi({ khewat: f('K-099'), owner: f('Mahesh Singh') }))).replies.join('\n');
  assert.match(r, /does \*not\* match your case/); assert.match(r, /Khewat: your case has `K-014` \(you confirmed it\), this paper shows `K-099`/);
  assert.match(r, /Your papers disagree/); assert.equal(JSON.stringify(c.s.c.record), before); assert.equal(c.s.step, 'done');
  // a matching record is added without restarting either
  const ok = (await c.photo(jamabandi())).replies.join('\n');
  assert.match(ok, /matches what you already confirmed/); assert.equal(c.s.step, 'done');
  assert.equal(c.s.c.docs.length, 3);
});

test('a repeated photo after the result does not restart the flow', async () => {
  const c = new Chat(); await c.start(); const p = await c.photo(jamabandi()); await c.text('1'); await c.text('1');
  const r = await c.samePhoto(p.id);
  assert.match(r[0]!, /same photo/); assert.equal(c.s.step, 'done'); assert.equal(c.scans, 1);
});

test('"new" starts a clean case and "delete" removes everything, including corrections and conflicts', async () => {
  const c = new Chat(); await c.start(); await c.photo(jamabandi()); await c.text('khasra 45//13'); await c.text('1'); await c.text('1');
  await c.photo(jamabandi({ khewat: f('K-099') }));
  assert.ok(c.s.conflicts?.length && c.s.edits?.length);
  await c.text('new');
  assert.equal(c.s.step, 'photo'); assert.equal(c.s.edits, undefined); assert.equal(c.s.conflicts, undefined); assert.equal(c.s.c.record.khasra.value, '');
  await c.photo(jamabandi()); await c.text('khasra 45//14');
  await c.text('delete');
  assert.equal(c.s.step, 'new'); assert.equal(c.s.edits, undefined); assert.equal(c.s.c.record.khasra.value, ''); assert.equal(c.s.seen, undefined);
});

test('a correction before any photo asks for the photo first', async () => {
  const c = new Chat(); await c.start();
  assert.match((await c.text('khasra 45//12'))[0]!, /Send a photo of the record first/); assert.equal(c.s.c.record.khasra.value, '');
});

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
    for (const x of checks) assert.ok(x.ok, `${id}: ${x.name}`);
  }
});
