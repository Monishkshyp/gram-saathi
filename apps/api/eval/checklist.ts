/**
 * Next-step checklist scenarios for the WhatsApp bot.
 *
 * Two different questions, kept apart:
 * - Software consistency (tested here, in CI): does the checklist use the case as the person confirmed or corrected it,
 *   say what is missing or uncertain, ask for clarification or a human review when it should, and avoid stating
 *   ownership, heirship, a completed mutation, eligibility or an official decision?
 * - Domain correctness (NOT tested here): is the action, office and document list right for Haryana? Only a qualified
 *   local reviewer can say. `npm run eval:checklist-pack` writes the bot's actual output for every scenario into
 *   docs/evaluation/whatsapp/CHECKLIST_REVIEW_PACK.md with blank fields for that reviewer.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { ScanResult } from '../src/ai/prompts.ts';
import { basisBlock, Chat, universalChecks, type Check } from './journey.ts';

const f = (value: string | null, confidence = 0.95) => ({ value, confidence });
export function jamabandi(over: Partial<Record<string, { value: string | null; confidence: number }>> = {}): ScanResult {
  return {
    kind: 'record_of_rights', language: 'Hindi', summary: 'Synthetic Jamabandi', synthetic: true, quality: { readable: true, note: '' },
    fields: {
      village: f('Demo Nagar'), tehsil: f('Demo Tehsil'), district: f('Demo District'), year: f('2024-25'), khewat: f('K-014'), khatauni: f('KH-022'),
      khasra: f('45//12'), area: f('16'), unit: f('kanal'), owner: f('Ramesh Kumar'), share: f('1/1'), landUse: f(null, 0), remarks: f(null, 0), ...over,
    } as ScanResult['fields'],
    facts: {},
  };
}

export interface Scenario { id: string; title: string; inputs: string; lang: 'en' | 'hi'; play(c: Chat): Promise<void>; checks(c: Chat, final: string): Check[] }
const has = (name: string, ok: boolean, detail = ''): Check => ({ name, ok, detail });
const lastResult = (c: Chat) => { const t = [...c.turns].reverse().find(t => /👣|🔎/.test(t.replies.join('\n'))); return t ? t.replies.join('\n\n') : ''; };

export const SCENARIOS: Scenario[] = [
  {
    id: 'C1-straightforward', title: 'Straightforward record: one owner, alive, nothing flagged', lang: 'en',
    inputs: 'Jamabandi 2024-25, one owner (Ramesh Kumar), khewat K-014, khasra 45//12; person confirms the reading; owner is alive.',
    async play(c) { await c.start('en'); await c.photo(jamabandi()); await c.confirm(); await c.text('1'); },
    checks: (c, t) => [
      has('no problem is invented', !/🔴|🟡/.test(t)),
      has('says it found nothing only within the checks it can do', /In the checks I can do/.test(t)),
      has('names what it could not check (latest record, pending mutations, loans, court cases, boundaries)', /could not check:.*latest record.*pending mutations.*loans.*court cases.*boundaries/s.test(t)),
      has('the checklist lists the confirmed record numbers', basisBlock(t).includes('`K-014`') && basisBlock(t).includes('`45//12`')),
      has('the only suggestion (a certified copy) is labelled as not required and cites its basis', /Not required, just so you know/.test(t) && /Haryana Right to Service Act/.test(t) && !/Your next step/.test(t)),
      has('every record number was checked by the person before the result', ['khewat', 'khatauni', 'khasra'].every(k => (c.s.c.record as any)[k].source === 'confirmed') && /you checked it against the paper/.test(basisBlock(t))),
    ],
  },
  {
    id: 'C2-deceased-owner', title: 'Recorded owner has died; family listed (with a daughter)', lang: 'en',
    inputs: 'Same record; the person says the owner has passed away and lists: Meera wife, Raju son, Sita daughter.',
    async play(c) { await c.start('en'); await c.photo(jamabandi()); await c.confirm(); await c.text('2'); await c.text('Meera wife, Raju son, Sita daughter'); await c.text('1'); },
    checks: (c, t) => [
      has('says the owner who died is still named on this copy, as reported by the person', /\*Ramesh Kumar\* is still named as an owner on this copy, and you told me/.test(t)),
      has('cites the law it relies on, and asks first whether an application or mutation already exists', /Punjab Land Revenue Act, 1887, s\. 34/.test(t) && /already applied, or a mutation is already entered or pending/.test(t)),
      has('separates the published guide, preparation advice and what to confirm with the office', /Listed in Haryana's published guide/.test(t) && /Useful to keep ready, if available/.test(t) && /Confirm with the office that handles it/.test(t)),
      has('never says an inheritance mutation is definitely needed', !/needs? an inheritance mutation/i.test(t)),
      has('keeps the daughter in the family list', /Sita \(daughter\)/.test(c.all()) && c.s.c.heirs.some(h => h.relation === 'Daughter')),
      has('no-will route: death certificate and an application with the list of heirs, from the published guide', /published guide[\s\S]*Death certificate\n• An application with the list of heirs/.test(t)),
      has('points to the patwari / tehsil, as guidance', /patwari \/ tehsil/.test(t) && /guidance, not a legal decision/.test(t)),
      has('does not say who the legal heirs are', !/legal heirs? (is|are)\b/i.test(t) && !/[Hh]eirs are:? \*?[A-Z]/.test(t) && !/वारिस (हैं|है):? \*?\S/.test(t.replace(/वारिस कौन हैं/g, ''))),
    ],
  },
  {
    id: 'C3-missing-family', title: 'Recorded owner has died; no family members given', lang: 'en',
    inputs: 'Same record; owner has passed away; the person types 0 for family members.',
    async play(c) { await c.start('en'); await c.photo(jamabandi()); await c.confirm(); await c.text('2'); await c.text('0'); await c.text('4'); },
    checks: (c, t) => [
      has('says plainly that no family members were listed and that every heir is needed', /No family members were listed/.test(t) && /every legal heir/.test(t)),
      has('mentions married daughters', /married daughters/.test(t)),
      has('still names the owner who died', /is still named as an owner on this copy/.test(t)),
    ],
  },
  {
    id: 'C4-conflicting-documents', title: 'A second Jamabandi disagrees with the confirmed one', lang: 'en',
    inputs: 'Record confirmed (khewat K-014, owner alive); then a different Jamabandi photo showing khewat K-099 and owner Mahesh Singh.',
    async play(c) { await c.start('en'); await c.photo(jamabandi()); await c.confirm(); await c.text('1'); await c.photo(jamabandi({ khewat: f('K-099'), owner: f('Mahesh Singh') })); },
    checks: (c, t) => [
      has('says the papers disagree and names both values', /does \*not\* match your case/.test(c.all()) && /`K-014`[^\n]*`K-099`/.test(c.all())),
      has('the confirmed case is not changed by the later paper', c.s.c.record.khewat.value === 'K-014' && c.s.c.record.owner.value === 'Ramesh Kumar'),
      has('the questions are not restarted', c.s.step === 'done'),
      has('asks the patwari which entry is current instead of choosing', /ask the patwari which/i.test(t)),
      has('offers a separate case if it is different land', /type \*new\*/.test(c.all())),
    ],
  },
  {
    id: 'C5-unreadable-critical-field', title: 'Khewat and khasra could not be read', lang: 'en',
    inputs: 'Jamabandi photo where the AI returns no khewat and no khasra (both unreadable); person confirms; owner alive.',
    async play(c) { await c.start('en'); await c.photo(jamabandi({ khewat: f(null, 0), khasra: f(null, 0) })); await c.confirm(); await c.text('1'); },
    checks: (c, t) => [
      has('the read-back names the numbers that were not read', /Khewat: — not read/.test(c.all()) && /Khasra: — not read/.test(c.all())),
      has('the result says they were not read and asks the person to type them or ask the patwari', /Not read from your paper: Khewat, Khasra/.test(t) && /ask the patwari/.test(t)),
      has('does not say "no problem"', !/did not find a problem/.test(t)),
      has('the checklist marks them "not read"', /Khewat: — not read/.test(basisBlock(t)) && /Khasra: — not read/.test(basisBlock(t))),
    ],
  },
  {
    id: 'C6-corrections', title: 'Person corrects the khasra (twice) and the owner name before confirming', lang: 'en',
    inputs: 'AI reads khasra 112/5/2 and owner "Ramesh Kumr"; person types "khasra 112//5/3", then "khasra 112//5/2", then "owner Ramesh Kumar"; owner has died; family: Meera wife.',
    async play(c) {
      await c.start('en'); await c.photo(jamabandi({ khasra: f('112/5/2', 1), owner: f('Ramesh Kumr') }));
      await c.text('khasra 112//5/3'); await c.text('khasra 112//5/2'); await c.text('owner Ramesh Kumar'); await c.confirm(); await c.text('2'); await c.text('Meera wife'); await c.text('1');
    },
    checks: (c, t) => [
      has('the last correction wins and is kept exactly', c.s.c.record.khasra.value === '112//5/2' && c.s.c.record.khasra.source === 'self'),
      has('the checklist shows the corrected values as typed', /Khasra: `112\/\/5\/2` — you typed it/.test(basisBlock(t)) && /Owner: \*Ramesh Kumar\* — you typed it/.test(basisBlock(t))),
      has('the checklist lists the corrections in order', /`112\/5\/2` → `112\/\/5\/3`[\s\S]*`112\/\/5\/3` → `112\/\/5\/2`/.test(basisBlock(t))),
      has('the deceased-owner check uses the corrected owner name', /\*Ramesh Kumar\* is still named as an owner/.test(t)),
      has('the wrong reading is not shown as the case value', !/Khasra: `112\/5\/2` —/.test(basisBlock(t))),
    ],
  },
  {
    id: 'C7-two-owners-one-dead', title: 'Two owners; one alive, one has died', lang: 'en',
    inputs: 'Owner field "Aarav Kumar (1/2 share); Meera Kumar (1/2 share)"; Aarav alive, Meera passed away; family: Rohan son, Isha daughter.',
    async play(c) { await c.start('en'); await c.photo(jamabandi({ owner: f('Aarav Kumar (1/2 share); Meera Kumar (1/2 share)') })); await c.confirm(); await c.text('1'); await c.text('2'); await c.text('Rohan son, Isha daughter'); await c.text('4'); },
    checks: (c, t) => [
      has('asks about each owner separately', c.turns.filter(x => /is this person alive/.test(x.replies.join())).length === 2),
      has("only the owner who died is treated as deceased", /Aarav Kumar: alive/.test(c.all()) && /Meera Kumar: passed away/.test(c.all())),
      has('does not say what share anyone now owns', !/now owns|will get \d|gets \d\/\d/i.test(t)),
    ],
  },
  {
    id: 'C8-deceased-owner-hindi', title: 'Deceased owner, in Hindi', lang: 'hi',
    inputs: 'As C2, in Hindi: owner passed away; family: मीरा पत्नी, राजू बेटा, सीता बेटी.',
    async play(c) { await c.start('hi'); await c.photo(jamabandi()); await c.confirm('हाँ'); await c.text('2'); await c.text('मीरा पत्नी, राजू बेटा, सीता बेटी'); await c.text('1'); },
    checks: (c, t) => [
      has('flags the deceased owner in Hindi, citing the law and asking about an existing case', /अभी भी मालिक के रूप में दर्ज हैं/.test(t) && /धारा 34/.test(t) && /पहले ही आवेदन किया है/.test(t)),
      has('Hindi keeps the same three groups', /हरियाणा की प्रकाशित पुस्तिका में दिए काग़ज़/.test(t) && /अगर हों तो साथ रखें/.test(t) && /संबंधित दफ़्तर से पक्का करें/.test(t)),
      has('Hindi disclaimer present', /क़ानूनी फ़ैसला नहीं/.test(t)),
      has('Hindi checklist basis present and says nothing is checked against the official record', /सरकारी रिकॉर्ड से जाँची नहीं गईं/.test(t)),
      has('keeps the daughter', /सीता \(बेटी\)/.test(c.all())),
    ],
  },
  {
    id: 'C9-kanal-marla-area', title: 'Area in kanal / marla, plus another paper with an area in acres', lang: 'en',
    inputs: 'Jamabandi area "8" unit "kanal 4 marla"; owner alive; then a sale deed whose facts give area "1 acre".',
    async play(c) {
      await c.start('en'); await c.photo(jamabandi({ area: f('8'), unit: f('kanal 4 marla') })); await c.confirm(); await c.text('1');
      await c.photo({ ...jamabandi(), kind: 'sale_deed', fields: {} as any, facts: { area: '1 acre' } });
    },
    checks: (c, t) => [
      has('the area is kept exactly as written, with its unit', c.s.c.record.area.value === '8' && c.s.c.record.unit.value === 'kanal 4 marla' && /Area: \*8 kanal 4 marla\*/.test(basisBlock(t))),
      has('no area comparison or conversion is made for kanal / marla', !/Area differs|hectare|\bha\b/i.test(t)),
      has('says plainly that kanal / marla are not converted or compared', /kanal \/ marla are shown exactly as written; I do not convert or compare them/.test(t)),
    ],
  },
  {
    id: 'C11-area-without-unit', title: 'Area read without its unit, plus another paper with an area in acres', lang: 'en',
    inputs: 'Jamabandi area "16" with no unit read; owner alive; then a sale deed whose facts give area "1 acre". (The shared rules would treat a bare 16 as 16 hectares.)',
    async play(c) {
      await c.start('en'); await c.photo(jamabandi({ unit: f(null, 0) })); await c.confirm(); await c.text('1');
      await c.photo({ ...jamabandi(), kind: 'sale_deed', fields: {} as any, facts: { area: '1 acre' } });
    },
    checks: (c, t) => [
      has('no area finding is made from an area with no stated unit', !/Area differs/i.test(t)),
      has('the area is shown exactly as read, without adding a unit', /Area: \*16\* —/.test(basisBlock(t))),
    ],
  },
  {
    id: 'C10-confident-wrong-number', title: 'The AI returns a wrong khasra at full confidence', lang: 'en',
    inputs: 'Paper shows khasra 112//5/2; the AI returns "112/5/2" with confidence 1.0. The person confirms the read-back, then types 112//5/2 when asked to check the khasra.',
    async play(c) {
      await c.start('en'); await c.photo(jamabandi({ khasra: f('112/5/2', 1) })); await c.text('1'); await c.text('1'); await c.text('1'); await c.text('112//5/2'); await c.text('1');
    },
    checks: (c, t) => [
      has('full confidence did not skip the check: the khasra was put to the person', /🔢 \*Khasra\* \(3 of 3\)[^\n]*\n?.*`112\/5\/2`/s.test(c.all())),
      has('the typed value is saved exactly, and the original reading is kept as provenance', c.s.c.record.khasra.value === '112//5/2' && c.s.c.record.khasra.source === 'self' && (c.s.readings?.khasra ?? []).some(r => r.value === '112/5/2')),
      has('the checklist shows the typed value and what the photo was read as', /Khasra: `112\/\/5\/2` — you typed it \(the photo was read as `112\/5\/2`\)/.test(basisBlock(t))),
    ],
  },
];

export async function runScenario(sc: Scenario) {
  const c = new Chat(); await sc.play(c);
  const final = lastResult(c);
  return { chat: c, final, checks: [...sc.checks(c, final), ...universalChecks(c)] };
}

/** Writes the expert review pack: the bot's real output for every scenario, with blank fields for a qualified local reviewer. */
export async function writeReviewPack(file: string) {
  const parts: string[] = [];
  for (const sc of SCENARIOS) {
    const { chat, checks } = await runScenario(sc);
    const conv = chat.turns.map(t => `**Person:** ${t.send.kind === 'text' ? t.send.text : t.send.kind === 'media' ? '[photo of a synthetic Jamabandi]' : `[${t.send.kind}]`}\n\n${t.replies.map(r => `> ${r.replace(/\n/g, '\n> ')}`).join('\n>\n> ---\n>\n')}`).join('\n\n');
    parts.push(`## ${sc.id}: ${sc.title}\n\n**Inputs (synthetic):** ${sc.inputs}\n\n**Software consistency (automated):** ${checks.filter(x => x.ok).length} of ${checks.length} checks pass${checks.some(x => !x.ok) ? ` — failing: ${checks.filter(x => !x.ok).map(x => x.name).join('; ')}` : ''}.\n\n<details><summary>Full conversation as the bot sends it</summary>\n\n${conv}\n\n</details>\n\n### Domain review (to be filled in by a qualified local reviewer)\n\n| Question | Answer (yes / no / partly) | What should it say instead? | Source (rule, circular, office practice) |\n|---|---|---|---|\n| Is the suggested next action right for this situation in this tehsil? | | | |\n| Is the office named the right one (patwari, tehsil, CSC, gram panchayat)? | | | |\n| Is the list of documents to carry complete and correct? | | | |\n| Is anything stated as fact that should be a suggestion or a question? | | | |\n| Is anything important missing (fees, time limits, hearings, consent of heirs living away)? | | | |\n| Would this mislead a family in any way? | | | |\n\nUnresolved questions:\n\n`);
  }
  const head = `# Next-step checklist: expert review pack\n\nGenerated by \`npm run eval:checklist-pack\` from \`apps/api/eval/checklist.ts\`. Every input is **synthetic**. The conversations are the bot's real output for those inputs.\n\nThe automated checks only test **software consistency** (the checklist uses what the person confirmed or typed, says what is missing, and avoids statements of ownership, heirship, completed mutation, eligibility or official decisions). They do **not** test whether the advice is right. That needs the review below. How to fill it in: [EXPERT_REVIEW_TEMPLATE.md](EXPERT_REVIEW_TEMPLATE.md).\n\n| Reviewer | Role / qualification | Jurisdiction (district, tehsil) | Review date | Sources consulted |\n|---|---|---|---|---|\n| | | | | |\n\n`;
  fs.writeFileSync(file, head + parts.join('\n---\n\n'));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = path.resolve(process.argv[2] ?? '../../docs/evaluation/whatsapp/CHECKLIST_REVIEW_PACK.md');
  writeReviewPack(out).then(() => console.log(`Wrote ${out}`));
}
