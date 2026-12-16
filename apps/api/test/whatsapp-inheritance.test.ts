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
  assert.match(disputed, /disputed or uncertain/); assert.match(disputed, /Whether a disputed will is valid is for a civil court; a mutation only changes the record entry\. I cannot say/);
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
  assert.match(t, /Revenue officers decide whether to record a mutation; an uncontested mutation is attested by the Circle Revenue Officer\. A mutation only updates the record for land revenue: it does not decide who owns the land\. If anyone disputes who owns the land, who the heirs are or whether a will is valid, a civil court decides\./); assert.doesNotMatch(t, /patwari (approves|sanctions)/i);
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
  assert.doesNotMatch(s, NO_NUMBERS); assert.match(s, /examples for Haryana only/);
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
  assert.match(r, /does not say which plot anyone gets/); assert.match(r, /A mutation only updates the record and does not decide ownership; neither it nor the Jamabandi is final proof of ownership\. If anyone disputes ownership, the heirs or a will, a civil court decides\./);
  assert.match(r, /confirming them does not make them verified/);
});

test('whole khewat in one name: shares of the interest equal shares of the holding', async () => {
  const r = await shares(await deceasedCase({ family: 'Raju son, Sita daughter' }), ['1', '1', '1', '1', '1', '1', '2', '1']); // mother: no; nothing complex
  assert.match(r, /Raju \(son\): 1\/2 of their interest = 1\/2 of the whole khewat/);
});

for (const [label, answers, why] of [
  ['applicability not sure', ['1', '3'], /not known whether the Hindu Succession Act applies/],
  ['will not sure', ['4'], /"Not sure" is not treated as "no will"/],
  ['a will exists', ['2'], /A will can decide how this land passes \(s\. 30\)/],
  ['a disputed will', ['3'], /cannot say whether the will is valid/],
  ['female deceased', ['1', '1', '2'], /different rules \(ss\. 15–16\)[\s\S]*a limit of this tool/],
  ['died before 2005', ['1', '1', '1', '2'], /before 9 Sep 2005[\s\S]*does not mean the heirs have no rights/],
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
  assert.doesNotMatch(r, NO_NUMBERS); assert.match(r, /A will can decide how this land passes/);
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

/* ---------- every material fact withdraws an earlier example ---------- */

const BASE = ['1', '1', '1', '1', '1', '1/2', '1']; // will none, Act applies, man, after 2005, own land, 1/2, nothing complex
const EIGHTH = /1\/8 of the whole khewat/;
async function withExample(o: Parameters<typeof deceasedCase>[0] = {}, answers = BASE) {
  const c = await deceasedCase(o); const r = await shares(c, answers);
  assert.match(r, /Conditional illustration/, 'precondition: an example was shown'); return c;
}

for (const [fact, i, value, expect] of [
  ['will status', 0, '2', /A will can decide how this land passes/],
  ['applicability of the Act', 1, '2', /does not apply\. Another law then decides/],
  ['sex of the deceased', 2, '2', /woman's property follows different rules/],
  ['date of death', 3, '2', /before 9 Sep 2005/],
  ['property classification', 4, '2', /notional partition/],
  ['family completeness (a predeceased child, later death, adoption…)', 6, '2', /pre-deceased child, a later death/],
  ['ownership fraction', 5, '1/3', /1\/12 of the whole khewat/],
] as const) {
  test(`changing the ${fact} replaces the earlier example everywhere`, async () => {
    const c = await withExample();
    await c.text('shares');
    assert.deepEqual(c.s.inherit, {}, 'answers cleared the moment the questions restart'); assert.equal(c.s.inheritDone, false);
    const answers = [...BASE]; answers[i] = value;
    const asked = answers.slice(0, ['will', 'hsa', 'sex', 'date', 'property'].length > i && value === '2' ? i + 1 : answers.length);
    let r = ''; for (const a of asked) r = (await c.text(a)).join('\n\n');
    assert.doesNotMatch(r, EIGHTH, 'no stale 1/8 in the result or the checklist');
    assert.match(r, expect);
    assert.match(r, /📗 \*Listed in Haryana's published guide\*/, 'the checklist is still given');
    if (fact === 'will status') assert.match(group(r, /📗/), /Copy of the will, and the death certificate/, 'and its route follows the new answer');
  });
}

test('mother alive or not changes the count, and the old figures go', async () => {
  const fam = 'Meera wife, Raju son, Sita daughter';
  const c = await withExample({ family: fam }, ['1', '1', '1', '1', '1', '1/2', '2', '1']); // mother: no → 3 shares
  assert.match(last(c), /Raju \(son\): 1\/3 of their interest = 1\/6 of the whole khewat/);
  const r = await shares(c, ['1', '1', '1', '1', '1', '1/2', '1', '1']); // mother: yes → 4 shares
  assert.match(r, /4 shares, so 1\/4 each/); assert.match(r, /\(mother, name not given\): 1\/4 of their interest = 1\/8/);
  assert.doesNotMatch(r, /1\/6 of the whole/);
});

test('correcting the record share after an example withdraws it at once, keeping the will route', async () => {
  const c = await withExample();
  const r = (await c.text('share 1/3')).join('\n\n');
  assert.match(r, /Share example 1 is withdrawn/); assert.doesNotMatch(r, EIGHTH);
  assert.match(r, /For a conditional illustration of shares under the Hindu Succession Act, type \*shares\*/);
  assert.match(group(r, /📗/), /Death certificate\n• An application with the list of heirs/, 'the stated will answer still chooses the route');
  assert.deepEqual(c.s.inherit, { will: 'none' }); assert.equal(c.s.inheritDone, false);
  // later results do not bring the old example back
  assert.doesNotMatch((await c.text('khasra 45//13')).join('\n'), /1\/8 of the whole|has been withdrawn/);
});

test('a new family list withdraws every share answer and asks about the will again', async () => {
  const c = await withExample();
  const r = await c.text('family');
  assert.match(r.join('\n'), /new list will replace the old one\. Your share answers and any share example have been withdrawn/);
  assert.equal(c.s.step, 'family'); assert.equal(c.s.inherit, undefined);
  await c.text('Meera wife, Raju son');
  const res = (await c.text('1')).join('\n\n');
  assert.doesNotMatch(res, /of the whole khewat/); assert.match(res, /type \*shares\*/);
  assert.deepEqual(c.s.c.heirs.map(h => h.name), ['Meera', 'Raju']);
  const again = await shares(c, ['1', '1', '1', '1', '1', '1/2', '2', '1']);
  assert.match(again, /Raju \(son\): 1\/2 of their interest = 1\/4 of the whole khewat/, 'recomputed from the new list only');
  // "0" now really empties the list
  await c.text('family'); await c.text('0'); assert.deepEqual(c.s.c.heirs, []);
});

test('"family" is refused before the end and when nobody has died', async () => {
  const c = new Chat(); await c.start(); await c.photo(jamabandi());
  assert.match((await c.text('family'))[0]!, /can be changed at the end/);
  await c.confirm(); await c.text('1');
  assert.match((await c.text('family'))[0]!, /can be changed at the end of a conversation where an owner has passed away/);
});

test('any change to the facts behind an example withdraws it, whatever path changed them', async () => {
  const changes: [string, (c: Chat) => void][] = [
    ['an heir marked as no longer alive', c => { c.s.c.heirs[1]!.alive = false; }],
    ['an heir removed', c => { c.s.c.heirs.pop(); }],
    ['a relation changed', c => { c.s.c.heirs[2]!.relation = 'Son'; }],
    ['the deceased changed', c => { c.s.c.deceasedName = 'Someone Else'; }],
    ['the owner field changed', c => { c.s.c.record.owner = { value: 'Ramesh Kumar — 1/3', source: 'self' }; }],
    ['the state changed', c => { c.s.c.jurisdiction = 'UP'; }],
  ];
  for (const [what, change] of changes) {
    const c = await withExample(); change(c);
    const r = (await c.text('khasra 45//13')).join('\n\n'); // any message that shows the result again
    assert.doesNotMatch(r, /of the whole khewat/, what); assert.equal(c.s.inheritDone, false, what);
    if (r.includes('🧮')) assert.match(r, /is withdrawn/, what); // shown wherever the share section appears
  }
});

/* ---------- excluded cases are limits of this tool, never a finding about rights ---------- */

const RIGHTS_CLAIM = /\b(not entitled|no entitlement|cannot inherit|can ?not claim|has no right|have no right(?!s\.)|no legal right|legal bar|legally barred|excluded from inheritance|disinherit)/i;
test('every excluded case says "a limit of this tool" and that no numbers is not a finding about anyone\'s rights (both languages)', async () => {
  const cases: [string, string[], string?][] = [
    ['before 2005', ['1', '1', '1', '2']], ['a woman', ['1', '1', '2']], ['ancestral land', ['1', '1', '1', '1', '2']],
    ['a will', ['2']], ['a disputed will', ['3']], ['the Act does not apply', ['1', '2']], ['complex family', [...BASE.slice(0, 6), '2']],
    ['grandchildren', [...BASE, '1'], 'Raju son, Tinu grandson'], ['two spouses', [...BASE, '1'], 'Meera wife, Asha wife, Raju son'],
  ];
  for (const lang of ['en', 'hi'] as const) for (const [what, answers, fam] of cases) {
    const c = await deceasedCase({ lang, ...(fam ? { family: fam } : {}) });
    const r = await shares(c, answers);
    const box = r.slice(r.indexOf('🧮'));
    assert.doesNotMatch(box, /\d+\/\d+ (of the whole|पूरे)/, `${lang} ${what}: no numbers`);
    assert.match(box, lang === 'en' ? /_\(a limit of this tool\)_/ : /_\(इस टूल की सीमा\)_/, `${lang} ${what}: labelled a tool limit`);
    assert.match(box, lang === 'en' ? /No numbers does not mean that anyone has no right to inherit/ : /अंक न दिखाने का मतलब यह नहीं कि किसी का विरासत में हक़ नहीं है/, `${lang} ${what}`);
    assert.doesNotMatch(box.replace(/No numbers does not mean that anyone has no right to inherit|does not mean the heirs have no rights/g, ''), RIGHTS_CLAIM, `${lang} ${what}`);
    assert.doesNotMatch(box, /legal reason|क़ानूनी कारण|not a legal bar|क़ानूनी रोक/, `${lang} ${what}: no "legal reason" label`);
  }
  const hi = await shares(await deceasedCase({ lang: 'hi' }), ['1', '1', '1', '2']);
  assert.match(hi, /इसका मतलब यह नहीं कि वारिसों का कोई हक़ नहीं है/, 'before 2005 says so explicitly in Hindi too');
});

/* ---------- a withdrawn example: an explicit notice once, then its figures never again ---------- */

const NOTICE = /⚠️ \*Share example (\d+) is withdrawn\* — ([^.]+)\. Its numbers no longer apply: do not use or forward them\. They will not appear in any later message\./;
const OLD_FIGURES = /1\/8 of the whole khewat|1\/4 of their interest|\(share example 1\)/;
const FAMILY = 'Meera wife, Raju son, Sita daughter, Kamla mother';
type Path = [string, (c: Chat) => Promise<string[]>, string, (c: Chat) => Promise<void>];
const PATHS: Path[] = [
  ['the record share is corrected', c => c.text('share 1/3'), "the record's owner or share changed after it was sent", async () => {}],
  ['the share questions are answered again', c => c.text('shares'), 'you are answering the share questions again', async c => { await c.text('4'); }],
  ['the family list is changed', c => c.text('family'), 'you are changing the family list', async c => { await c.text('Meera wife, Raju son'); await c.text('1'); }],
  ['a new case is started', c => c.text('new'), 'you started a new case', async c => { await c.photo(jamabandi()); await c.confirm(); await c.text('2'); await c.text(FAMILY); await c.text('1'); }],
  ['the family changed some other way', async c => { c.s.c.heirs.pop(); return c.text('khasra 45//13'); }, 'the family list changed after it was sent', async () => {}],
  ['the person who died changed some other way', async c => { c.s.c.deceasedName = 'Someone Else'; c.s.c.ownerDeceased = true; return c.text('khasra 45//13'); }, 'the person who died changed after it was sent', async () => {}],
  ['the state changed some other way', async c => { c.s.c.jurisdiction = 'UP'; return c.text('khasra 45//13'); }, 'the state changed after it was sent', async () => {}],
];
for (const [path, act, reason, backToEnd] of PATHS) {
  test(`${path}: an explicit notice names example 1 and why; later summaries, checklists and repeats never show its figures`, async () => {
    const c = await withExample();
    assert.match(last(c), /Conditional illustration — not a verified entitlement or mutation order\.\* \(share example 1\)/, 'the example is numbered');
    const r = (await act(c)).join('\n\n');
    const m = r.match(NOTICE); assert.ok(m, `${path}: notice sent\n${r.slice(0, 300)}`);
    assert.equal(m![1], '1'); assert.equal(m![2], reason);
    assert.doesNotMatch(r.replace(NOTICE, ''), OLD_FIGURES, 'the message carrying the notice has no old figures');
    assert.equal(c.s.liveExample, undefined);
    // every later output: finishing the step in progress, then the repeated result (summary + checklist), sources, other text, a later photo
    const before = c.turns.length;
    await backToEnd(c);
    for (const t of ['sources', 'khasra 45//13', 'hello', 'khewat K-014']) await c.text(t);
    await c.photo(jamabandi());
    const later = c.turns.slice(before).flatMap(t => t.replies).join('\n\n');
    assert.doesNotMatch(later, OLD_FIGURES, `${path}: no stale figures later`);
    assert.doesNotMatch(later, NOTICE, `${path}: the notice is sent once`);
    if (path !== 'the person who died changed some other way' && path !== 'the state changed some other way') assert.match(later, /📗 \*Listed in Haryana's published guide\*/, 'the checklist itself is still given');
  });
}

test('re-answering gives a new numbered example; withdrawing that one names example 2', async () => {
  const c = await withExample();
  const r1 = await shares(c, ['1', '1', '1', '1', '1', '1/3', '1']);
  assert.match(r1, /\(share example 2\)/); assert.match(r1, /1\/4 of their interest = 1\/12 of the whole khewat/); assert.doesNotMatch(r1, /1\/8 of the whole khewat|\(share example 1\)/);
  const r2 = (await c.text('family')).join('\n');
  assert.equal(r2.match(NOTICE)![1], '2');
});

test('no notice when the earlier result had no numbers (nothing to withdraw)', async () => {
  const c = await deceasedCase(); await shares(c, ['4']); // will not sure: no numbers
  assert.equal(c.s.liveExample, undefined);
  for (const t of ['shares', 'family', 'new']) assert.doesNotMatch((await c.text(t)).join('\n'), NOTICE, t);
});

test('the notice in Hindi', async () => {
  const c = await deceasedCase({ lang: 'hi' }); await shares(c, BASE);
  assert.match(last(c), /\(हिस्सों का उदाहरण 1\)/);
  const r = (await c.text('हिस्से')).join('\n');
  assert.match(r, /⚠️ \*हिस्सों का उदाहरण 1 वापस लिया गया\* — आप हिस्सों के सवालों के जवाब फिर से दे रहे हैं। उसके अंक अब लागू नहीं हैं: उनका इस्तेमाल न करें, न आगे भेजें। वे आगे किसी संदेश में नहीं दिखेंगे।/);
});

/* ---------- who decides: mutation vs ownership disputes ---------- */

test('the wording separates mutation (revenue officers, a record entry) from ownership disputes (a civil court)', async () => {
  const c = await deceasedCase(); await shares(c, BASE); const t = last(c);
  assert.match(t, /Revenue officers decide whether to record a mutation/); assert.match(t, /it does not decide who owns the land/);
  assert.match(t, /If anyone disputes ownership, the heirs or a will, a civil court decides/);
  const no = await shares(await deceasedCase(), ['1', '1', '1', '2']);
  assert.match(no, /Revenue officers decide mutations \(the record entry\); a dispute about ownership, the heirs or a will is decided by a civil court\./);
  const src = (await c.text('sources'))[0]!;
  assert.match(src, /s\. 45: a person aggrieved by an entry in the record may ask a civil court for a declaration/); assert.match(src, /Suraj Bhan, 2007; Jitendra Singh, 2021/);
  // no sentence that lumps the two together any more
  for (const x of [t, no, src]) assert.doesNotMatch(x, /revenue office(r)? or a court/i);
  const hi = last(await deceasedCase({ lang: 'hi' }));
  assert.match(hi, /दीवानी \(सिविल\) अदालत तय करती है/); assert.doesNotMatch(hi, /राजस्व अधिकारी या अदालत/);
});
