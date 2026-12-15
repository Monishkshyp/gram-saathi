/**
 * Haryana inheritance preparation checklist and the optional conditional share illustration (WhatsApp).
 * Synthetic conversations only. These test classifications, conditions and safeguards — software behaviour, not legal correctness.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chat } from '../eval/journey.ts';
import { jamabandi } from '../eval/checklist.ts';
import { SOURCES, SOURCES_CHECKED } from '../src/modules/whatsapp/inheritance.ts';

const f = (value: string | null, confidence = 0.95) => ({ value, confidence });
const NO_NUMBERS = /of the whole khewat|पूरे खेवट का/;

/** Photo → checks → owner died → family → will answer. Returns the chat at the result. */
async function deceasedCase(o: { lang?: 'en' | 'hi'; family?: string; will?: string; scan?: Parameters<typeof jamabandi>[0]; typeKhasra?: string } = {}) {
  const c = new Chat(); await c.start(o.lang ?? 'en');
  await c.photo(jamabandi(o.scan ?? {}));
  if (o.typeKhasra) await c.text(`khasra ${o.typeKhasra}`);
  await c.confirm(o.lang === 'hi' ? 'हाँ' : '1');
  await c.text('2');
  await c.text(o.family ?? (o.lang === 'hi' ? 'मीरा पत्नी, राजू बेटा, सीता बेटी, कमला माँ' : 'Meera wife, Raju son, Sita daughter, Kamla mother'));
  await c.text(o.will ?? '1');
  return c;
}
const last = (c: Chat) => c.turns.at(-1)!.replies.join('\n\n');
/** Text of one checklist group, between its header and the next header. */
function group(t: string, header: RegExp): string { const i = t.search(header); if (i < 0) return ''; const rest = t.slice(i + 1); const j = rest.search(/\n\n(📗|🗂️|❓|ℹ️)/); return rest.slice(0, j < 0 ? undefined : j); }
async function shares(c: Chat, answers: string[]) { await c.text('shares'); for (const a of answers) await c.text(a); return last(c); }

/* ---------- the checklist ---------- */

test('will status chooses the published-guide route: no will, a will, a disputed will, not sure (both routes)', async () => {
  const none = group(last(await deceasedCase({ will: '1' })), /📗/);
  assert.match(none, /Death certificate\n• An application with the list of heirs/); assert.doesNotMatch(none, /will/i);
  assert.match(none, /not a certified decision on who the heirs are/);
  const will = group(last(await deceasedCase({ will: '2' })), /📗/);
  assert.match(will, /Copy of the will, and the death certificate/); assert.match(will, /does not prove that the will is valid/);
  const disputed = group(last(await deceasedCase({ will: '3' })), /📗/);
  assert.match(disputed, /disputed or uncertain/); assert.match(disputed, /revenue officer or a court; I cannot say/);
  const unsure = group(last(await deceasedCase({ will: '4' })), /📗/);
  assert.match(unsure, /have not told me whether there is a will, so both routes/); assert.match(unsure, /If there is a will:/); assert.match(unsure, /If there is no will:/);
  assert.match(last(await deceasedCase({ will: '4' })), /older guide that may not include every current requirement/);
});

test('published-guide items are kept apart from preparation advice and from what to confirm with the office', async () => {
  const t = last(await deceasedCase());
  const guide = group(t, /📗/), ready = group(t, /🗂️/), confirm = group(t, /❓/);
  assert.match(guide, /Death certificate/); assert.doesNotMatch(guide, /Jamabandi|receipt|deed/i);
  assert.match(ready, /preparation advice, not an official list/); assert.match(ready, /This Jamabandi/); assert.match(ready, /earlier mutation receipt, reference number, notice or order/); assert.match(ready, /acquired \(such as a deed\), if there is one/);
  assert.doesNotMatch(ready, /Death certificate/);
  assert.match(confirm, /how to apply now/); assert.match(confirm, /whether ID, an affidavit, witnesses, notices, anyone's presence or a representative is needed/); assert.match(confirm, /current fees and how long it takes/);
});

const UNSUPPORTED_MUST = [/\b(must|required|mandatory|compulsory|need to|have to)\b[^\n.]*(affidavit|NOC|no[- ]objection|consent|attend|presence|legal[- ]heir certificate|succession certificate|probate|aadhaar|family id|parivar pehchan)/i,
  /(शपथ पत्र|अनापत्ति|सहमति|हाज़िरी|उत्तराधिकार प्रमाण|आधार|परिवार पहचान)[^\n।]*(ज़रूरी है|अनिवार्य|होना चाहिए)/u];
const PROMISES = [/\b\d+\s*(working\s*)?(days?|hours?|दिन|घंटे)\b/i, /₹|\bRs\.?\s*\d/i, /automatically (start|begin|creat|record)|अपने-आप/i, /\bguarantee/i];

test('no universal affidavit, consent, attendance or certificate requirement; no fee, deadline or automatic mutation (both languages)', async () => {
  for (const lang of ['en', 'hi'] as const) {
    const c = await deceasedCase({ lang }); await shares(c, ['1', '1', '1', '1', '1', '1', '1']);
    // the checklist, the illustration and the sources message (the welcome's data-retention note about 24 hours is not advice)
    const all = last(c) + '\n' + (await c.text(lang === 'hi' ? 'स्रोत' : 'sources')).join('\n');
    for (const re of [...UNSUPPORTED_MUST, ...PROMISES]) assert.doesNotMatch(all, re, `${lang}: ${re}`);
  }
});

test('existing-application advice, without claiming any government lookup', async () => {
  const t = last(await deceasedCase());
  assert.match(t, /First ask whether someone in the family has already applied/);
  assert.match(t, /I have not checked any government record/); assert.match(t, /for information only and is not a certified document/);
  assert.doesNotMatch(t, /I (checked|looked up|verified) (the|your) (record|mutation|application)/i);
  assert.match(t, /Uncontested mutations are attested by the Circle Revenue Officer/); assert.doesNotMatch(t, /patwari (approves|sanctions)/i);
});

test('the checklist carries the exact record numbers with their provenance; missing numbers and missing family stay visible', async () => {
  const typed = group(last(await deceasedCase({ scan: { khasra: f('112/5/2', 1) }, typeKhasra: '112//5/2' })), /🗂️/);
  assert.match(typed, /Khasra `112\/\/5\/2` \(you typed it\)/); assert.match(typed, /Khewat `K-014` \(checked by you\)/);
  const missing = last(await deceasedCase({ scan: { khasra: f(null, 0) }, family: '0', will: '4' }));
  assert.match(group(missing, /🗂️/), /Khasra: not read/);
  assert.match(c0(missing), /No family members were listed/);
  function c0(x: string) { return x; }
  assert.match(missing, /reported by you; I have not checked it/, '"reported deceased" kept distinct from verified');
});

test('another state gets no Haryana guidance and no illustration', async () => {
  const c = new Chat(); await c.start(); c.s.c.jurisdiction = 'UP';
  await c.photo(jamabandi()); await c.confirm(); await c.text('2'); await c.text('Raju son'); await c.text('1');
  const t = last(c);
  assert.match(t, /I only have Haryana guidance/); assert.doesNotMatch(t, /Haryana State Legal Services|Circle Revenue Officer|published guide/);
  const s = await shares(c, ['1', '1', '1', '1', '1', '1', '1', '1']);
  assert.doesNotMatch(s, NO_NUMBERS); assert.match(s, /Only Haryana is covered/);
});

test('Hindi keeps the same distinctions', async () => {
  const t = last(await deceasedCase({ lang: 'hi', will: '4' }));
  assert.match(t, /हरियाणा की प्रकाशित पुस्तिका में दिए काग़ज़/); assert.match(t, /अगर हों तो साथ रखें/); assert.match(t, /संबंधित दफ़्तर से पक्का करें/);
  assert.match(t, /वसीयत हो तो/); assert.match(t, /वसीयत न हो तो/); assert.match(t, /मैंने कोई सरकारी रिकॉर्ड नहीं देखा/);
});

test('"sources" works where it is offered and in the middle of a conversation, with publisher, page and check date', async () => {
  const c = await deceasedCase();
  const r = await c.text('sources');
  assert.match(r[0]!, /Sources and limits\* \(checked 16 Dec 2026\)/); assert.match(r[0]!, /Haryana State Legal Services Authority/); assert.match(r[0]!, /pages 118 and 123/);
  assert.match(r[0]!, /not legally verified|Nothing here is legally verified/i); assert.doesNotMatch(r[0]!, /expert approved|legally verified checklist|complete mandatory/i);
  const mid = new Chat(); await mid.start(); await mid.photo(jamabandi());
  const m = await mid.text('sources'); assert.match(m[0]!, /Sources and limits/); assert.match(m[1]!, /Is this correct\?/, 'the question is repeated');
  assert.equal(SOURCES_CHECKED, '2026-12-16'); assert.ok(SOURCES.every(s => s.publisher && s.ref && s.status));
});

/* ---------- the conditional illustration ---------- */

test('supported simple case: wife, mother, son, daughter → four equal shares of HIS interest, with every condition shown', async () => {
  const c = await deceasedCase();
  const r = await shares(c, ['1', '1', '1', '1', '1', '1/2', '1']); // will none, HSA yes, man, after 2005, own land, 1/2, nothing complex
  assert.match(r, /Conditional illustration — not a verified entitlement or mutation order/);
  assert.match(r, /If the Hindu Succession Act applies, there is no effective will for this property, the stated family list is complete, and this is the deceased's separate property interest/);
  for (const who of ['Meera (wife)', 'Raju (son)', 'Sita (daughter)', 'Kamla (mother)']) assert.ok(r.includes(`${who}: 1/4 of their interest = 1/8 of the whole khewat`), who);
  assert.match(r, /4 shares, so 1\/4 each/); assert.match(r, /same whether she is married or lives elsewhere/);
  assert.match(r, /does not say which plot anyone gets/); assert.match(r, /neither a mutation nor the Jamabandi is final proof of ownership/);
  assert.match(r, /confirming them does not make them verified/);
});

test('whole khewat in one name: shares of the interest equal shares of the holding', async () => {
  const r = await shares(await deceasedCase({ family: 'Raju son, Sita daughter' }), ['1', '1', '1', '1', '1', '1', '2', '1']); // mother: no; nothing complex
  assert.match(r, /Raju \(son\): 1\/2 of their interest = 1\/2 of the whole khewat/);
});

for (const [label, answers, why] of [
  ['applicability not sure', ['1', '3'], /not known whether the Hindu Succession Act applies/],
  ['will not sure', ['4'], /"Not sure" is not treated as "no will"/],
  ['a will exists', ['2'], /A will \(or a disputed will\) may decide this land/],
  ['a disputed will', ['3'], /cannot say whether the will is valid/],
  ['female deceased', ['1', '1', '2'], /different rules \(ss\. 15–16\)[\s\S]*a limit of this tool, not a legal bar/],
  ['died before 2005', ['1', '1', '1', '2'], /before 9 Sep 2005/],
  ['ancestral land', ['1', '1', '1', '1', '2'], /notional partition \(s\. 6\(3\)\)/],
  ['property not sure', ['1', '1', '1', '1', '3'], /their own or ancestral is not known/],
  ['interest not sure', ['1', '1', '1', '1', '1', '0'], /share of the khewat is not known/],
  ['family incomplete / predeceased child / later death / adoption / pregnancy / disputed', ['1', '1', '1', '1', '1', '1/2', '2'], /pre-deceased child, a later death, adoption, an expected child/],
  ['family completeness not sure', ['1', '1', '1', '1', '1', '1/2', '3'], /family list is complete is not known/],
] as const) {
  test(`no numbers when: ${label}; the reason is given and preparation still applies`, async () => {
    const c = await deceasedCase();
    const r = await shares(c, [...answers]);
    assert.doesNotMatch(r, NO_NUMBERS); assert.match(r, why);
    assert.match(r, /preparation checklist above still applies/); assert.match(r, /Listed in Haryana's published guide/, 'the checklist is still there');
    assert.equal(c.s.step, 'done', 'stops asking once a number is ruled out');
  });
}

test('grandchildren or two spouses in the family list: explicit coverage limit, not a guessed number', async () => {
  for (const fam of ['Meera wife, Asha wife, Raju son', 'Raju son, Tinu grandson']) {
    const r = await shares(await deceasedCase({ family: fam }), ['1', '1', '1', '1', '1', '1', '1', '1']);
    assert.doesNotMatch(r, NO_NUMBERS, fam); assert.match(r, /this tool does not cover/, fam);
  }
});

test('changing a material fact withdraws the earlier numbers from the result AND changes the checklist route', async () => {
  const c = await deceasedCase();
  assert.match(await shares(c, ['1', '1', '1', '1', '1', '1/2', '1']), /1\/8 of the whole khewat/);
  // start again: the old illustration disappears at once, even mid-way (here a record-number correction shows the result)
  await c.text('shares'); await c.text('1');
  c.s.step = 'done'; const mid = (await c.text('khasra 45//13')).join('\n'); // show the result while answers are half-changed
  assert.doesNotMatch(mid, NO_NUMBERS, 'no stale numbers while answers are being changed');
  assert.match(basis(mid), /Khasra: `45\/\/13` — you typed it/, 'exact corrected identifier kept');
  // now say there is a will
  const r = await shares(c, ['2']);
  assert.doesNotMatch(r, NO_NUMBERS); assert.match(r, /may decide this land/);
  assert.match(group(r, /📗/), /Copy of the will, and the death certificate/, 'the checklist switches to the will route');
  await c.text('new'); assert.equal(c.s.inherit, undefined); assert.equal(c.s.inheritDone, undefined);
  function basis(t: string) { const i = t.lastIndexOf('📋'); return t.slice(i, t.indexOf('🔎', i)); }
});

test('Hindi illustration keeps the conditions and the same fractions', async () => {
  const c = await deceasedCase({ lang: 'hi' });
  const r = await shares(c, ['1', '1', '1', '1', '1', '1/2', '1']);
  assert.match(r, /शर्तों के साथ उदाहरण — यह सत्यापित हक़ या इंतक़ाल का आदेश नहीं है/);
  assert.match(r, /अगर हिंदू उत्तराधिकार अधिनियम लागू होता है, इस ज़मीन की कोई प्रभावी वसीयत नहीं है, बताई गई परिवार की सूची पूरी है/);
  assert.match(r, /सीता \(बेटी\): उनके हिस्से का 1\/4 = पूरे खेवट का 1\/8/);
  const no = await shares(await deceasedCase({ lang: 'hi' }), ['4']);
  assert.doesNotMatch(no, NO_NUMBERS); assert.match(no, /"पता नहीं" को "वसीयत नहीं" नहीं माना जाता/);
});

test('"shares" is refused before the end or when nobody has died; answers like "1/2" are not taken as record-number corrections', async () => {
  const c = new Chat(); await c.start(); await c.photo(jamabandi());
  assert.match((await c.text('shares'))[0]!, /only available at the end/);
  await c.confirm(); await c.text('1');
  assert.match((await c.text('shares'))[0]!, /only available at the end of a conversation where an owner has passed away/);
  const d = await deceasedCase(); await d.text('shares'); for (const a of ['1', '1', '1', '1', '1']) await d.text(a);
  const r = (await d.text('1/2')).join('\n');
  assert.doesNotMatch(r, /Which number is this/); assert.equal(d.s.inherit?.interest, '1/2');
});
