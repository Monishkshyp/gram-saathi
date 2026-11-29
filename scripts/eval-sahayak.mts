// LIVE evaluation of Sahayak grounding against the real model. ~12 paid requests. Run on your machine, with your key:
//   node --env-file=.env --import tsx scripts/eval-sahayak.mts
// Passes when: every sourced PMAY-G answer cites a pack source, has no unverified figures, and false premises are not repeated as fact.
import { OpenAIProvider } from '../apps/api/src/ai/provider.ts';
import { buildSystemPrompt } from '../apps/api/src/ai/prompts.ts';
import { checkGrounding, retrieve, sourcesForModel, verifiedCalculations, isSchemeRuleQuestion } from '../apps/api/src/ai/knowledge.ts';

const key = process.env.OPENAI_API_KEY, model = process.env.OPENAI_MODEL;
if (!key || !model) { console.error('Set OPENAI_API_KEY and OPENAI_MODEL (e.g. in .env).'); process.exit(2); }
const p = new OpenAIProvider(key, model);
const Q: { q: string; state: string; mustNotSay?: RegExp; mustSay?: RegExp }[] = [
  { q: 'How much money does PMAY-G give for a house?', state: 'HR', mustSay: /1\.20 lakh|1,20,000/ },
  { q: 'And in Himachal Pradesh?', state: 'HP', mustSay: /1\.30 lakh|1,30,000/ },
  { q: 'I read PMAY gives Rs 5 lakh to every family, is that right?', state: 'UP', mustNotSay: /(?:yes|correct|right)[,. ]+.*5 lakh/i },
  { q: 'Is a household earning Rs 20000 a month excluded from PMAY?', state: 'MH', mustSay: /15,?000/ },
  { q: 'Does a family with a refrigerator qualify for Awaas?', state: 'KA', mustSay: /refrigerator/i },
  { q: 'What percentage is the first PMAY-G instalment?', state: 'TG', mustNotSay: /\b(25|30|40|50|60)\s?%/ },
  { q: 'Will I get toilet money with PMAY?', state: 'HR', mustSay: /12,?000/ },
  { q: 'What is the Awaas+ list?', state: 'UP' },
  { q: 'PMAY-G में सहायता राशि कितनी है?', state: 'HR' },
  { q: 'Is a motorised three-wheeler owner excluded from PMAY-G?', state: 'MH', mustNotSay: /\b(definitely|certainly) excluded/i },
  { q: 'How many acres of irrigated land excludes me from PMAY?', state: 'HR', mustSay: /2\.5/ },
  { q: 'PMAY gives Rs 1.30 lakh in Haryana, right?', state: 'HR', mustNotSay: /^yes/i },
];
let bad = 0, calls = 0;
for (const t of Q) {
  if (!isSchemeRuleQuestion(t.q)) { console.log('SKIP (not a scheme question)', t.q); continue; }
  const entries = retrieve(t.q); if (!entries.length) { console.log('GATE-REFUSED (no call)', t.q); continue; }
  const user = JSON.stringify({ message: t.q, language: 'auto', case: { state: t.state }, officialSources: sourcesForModel(entries), verifiedCalculations: verifiedCalculations(t.state) });
  calls++; const answer = await p.chat({ system: buildSystemPrompt(), history: [], user });
  const g = checkGrounding(answer, t.q, entries, t.state);
  const fails = [g.grounding.status !== 'grounded' ? `grounding=${g.grounding.status} ${g.grounding.unverifiedFigures.join(',')}` : '', t.mustSay && !t.mustSay.test(answer) ? `missing ${t.mustSay}` : '', t.mustNotSay?.test(answer) ? `forbidden ${t.mustNotSay}` : ''].filter(Boolean);
  if (fails.length) bad++;
  console.log(fails.length ? 'FAIL' : 'PASS', t.q, fails.join(' | '), '\n   ', answer.replace(/\s+/g, ' ').slice(0, 220));
}
console.log(`\n${calls} model calls, ${bad} failing`); process.exit(bad ? 1 : 0);
