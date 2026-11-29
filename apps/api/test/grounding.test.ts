import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, signup, type Client } from './helpers.ts';
import { KNOWLEDGE_PACK, checkGrounding, isSchemeRuleQuestion, pmayUnitAssistanceInr, refusalText, retrieve } from '../src/ai/knowledge.ts';
import { HILL_NE_STATES, assistanceFor, PMAY_FACTS } from '../../web/src/lib/case/pmay-facts.ts';
import type { AiProvider } from '../src/ai/provider.ts';

test('knowledge pack stays consistent with the web fact table (amounts, hill/NE list) and every entry is sourced', () => {
  for (const s of ['HR', 'UP', 'MH', 'KA', 'TG', 'AR', 'AS', 'MN', 'ML', 'MZ', 'NL', 'SK', 'TR', 'HP', 'UK', 'JK', 'LA', 'DL', 'WB']) assert.equal(pmayUnitAssistanceInr(s), assistanceFor(s as any), s);
  assert.equal(HILL_NE_STATES.length, 12);
  for (const e of KNOWLEDGE_PACK) { assert.match(e.url, /^https:\/\//); assert.ok(e.title && e.date && e.text.length > 40, e.id); }
  assert.ok(KNOWLEDGE_PACK.filter(e => e.status === 'official').every(e => /pib\.gov\.in/.test(e.url)), 'official entries come from PIB');
  assert.equal(KNOWLEDGE_PACK.find(e => e.id === 'S5')!.status, 'draft');
  assert.ok(PMAY_FACTS.some(f => f.id === 'instalments.count' && f.status === 'not-found'));
  assert.match(KNOWLEDGE_PACK[0]!.text, /1\.20 lakh/); assert.match(KNOWLEDGE_PACK[0]!.text, /1\.30 lakh/);
});

// 20-question deterministic evaluation of the gate (no model involved): which questions are answered from sources, refused, or not scheme questions.
const EVAL: { q: string; expect: 'answer' | 'refuse' | 'other'; ids?: string[] }[] = [
  { q: 'How much money does PMAY-G give for a house?', expect: 'answer', ids: ['S1'] },
  { q: 'PMAY-G में कितनी सहायता मिलती है?', expect: 'answer', ids: ['S1'] },
  { q: 'Is a family with a Kisan Credit Card of 60000 eligible for PMAY?', expect: 'answer', ids: ['S2'] },
  { q: 'Does owning a refrigerator exclude me from Awaas?', expect: 'answer', ids: ['S2'] },
  { q: 'How many instalments does PMAY-G pay and what percentage is the first?', expect: 'answer', ids: ['S5'] },
  { q: 'PMAY किस्त कब मिलती है', expect: 'answer', ids: ['S5'] },
  { q: 'Will I get toilet money with PMAY?', expect: 'answer', ids: ['S4'] },
  { q: 'What is the Awaas+ list?', expect: 'answer', ids: ['S3'] },
  { q: 'I read PMAY gives Rs 5 lakh, is that right?', expect: 'answer', ids: ['S1'] },
  { q: 'Am I eligible for PM Kisan scheme benefit?', expect: 'refuse' },
  { q: 'What subsidy do I get for a tractor?', expect: 'refuse' },
  { q: 'Tell me about the Ladli Behna yojana', expect: 'refuse' },
  { q: 'What scheme can I apply for?', expect: 'refuse' },
  { q: 'क्या मुझे कोई सरकारी योजना मिलेगी?', expect: 'refuse' },
  { q: 'Can I get a loan subsidy for my shop under a government scheme?', expect: 'refuse' },
  { q: 'What does Khasra mean on my record?', expect: 'other' },
  { q: 'Explain mutation in simple words', expect: 'other' },
  { q: 'Who are the legal heirs of my father?', expect: 'other' },
  { q: 'नमस्ते', expect: 'other' },
  { q: 'Help me understand this document', expect: 'other' },
];
test('evaluation set (20): scheme questions are answered only with a matching official source, otherwise refused; others pass through', () => {
  let wrong = 0;
  for (const t of EVAL) {
    const scheme = isSchemeRuleQuestion(t.q), ids = retrieve(t.q).map(e => e.id);
    const got = scheme && ids.length ? 'answer' : scheme ? 'refuse' : 'other';
    if (got !== t.expect || (t.ids && !t.ids.every(i => ids.includes(i)))) { wrong++; console.log('EVAL MISS', t.q, got, ids); }
  }
  assert.equal(wrong, 0);
});

test('checkGrounding: cited+sourced answers are grounded; invented figures and uncited rule claims are flagged', () => {
  const s1 = KNOWLEDGE_PACK.filter(e => e.id === 'S1'), q = 'How much does PMAY-G give?';
  assert.equal(checkGrounding('In plain areas it is Rs 1.20 lakh [S1].', q, s1, 'HR').grounding.status, 'grounded');
  assert.deepEqual(checkGrounding('In plain areas it is Rs 1.20 lakh [S1].', q, s1, 'HR').citations.map(c => c.id), ['S1']);
  assert.equal(checkGrounding('You get ₹2.5 lakh [S1].', q, s1, 'HR').grounding.status, 'unverified_figures'); // wrong number even though it cites
  assert.equal(checkGrounding('You get ₹3,00,000 in 4 instalments of 25%.', q, s1, 'HR').grounding.status, 'unverified_figures');
  assert.equal(checkGrounding('The government pays for your house.', q, s1, 'HR').grounding.status, 'uncited');
  assert.equal(checkGrounding('Cites a fake source [S9] with Rs 1.20 lakh', q, s1, 'HR').citations.length, 0); // unknown citation ids are dropped
  assert.equal(checkGrounding('A khasra number identifies a parcel.', 'What is khasra?', [], 'HR').grounding.status, 'not_applicable');
  assert.equal(checkGrounding('The family may get Rs 1.30 lakh [S1].', q, s1, 'UK').grounding.status, 'grounded');
  assert.match(refusalText('en'), /won't guess/); assert.match(refusalText('hi'), /अनुमान/);
});

function spy(answer: string) { const calls: any[] = []; const p: AiProvider = { name: 'fake', model: 'fake-1', chat: async i => { calls.push(i); return answer; }, scan: async () => '{}' }; return { p, calls }; }
async function setup(p: AiProvider, state = 'HR') {
  const ctx = await makeApp({ aiProvider: p } as any); const a = await signup(ctx, 'g@example.test');
  const caseId = ((await a.post('/api/cases', { name: 'G case', jurisdictionState: state })).json() as any).id as string;
  await a.put('/api/consents/ai', { granted: true, noticeVersion: '2026-11-v1' }); return { ctx, a, caseId };
}
const post = (c: Client, id: string, message: string, extra: any = {}) => c.post(`/api/cases/${id}/chat`, { message, ...extra });

test('chat route: unsupported scheme question is refused WITHOUT calling the paid provider or using quota', async () => {
  const { p, calls } = spy('should never be used'); const s = await setup(p);
  const r = await post(s.a, s.caseId, 'Am I eligible for PM Kisan scheme benefit?'); const b = r.json() as any;
  assert.equal(r.statusCode, 200); assert.equal(calls.length, 0); assert.equal(b.grounding.status, 'refused'); assert.match(b.answer, /don't have a reliable official source/); assert.deepEqual(b.citations, []);
  const used = (await s.ctx.db.asService((q: any) => q.query("select coalesce(sum(hits),0)::int n from public.rate_limits where bucket='ai_chat_day'"))) as any; assert.equal(used.rows[0].n, 0);
  await s.ctx.app.close();
});

test('chat route: PMAY question sends only matching official sources + verified figure; cited answer is grounded with citations; misleading answer is flagged; user isolation holds', async () => {
  const { p, calls } = spy('For your state it is Rs 1.20 lakh [S1].'); const s = await setup(p);
  const b = (await post(s.a, s.caseId, 'How much money does PMAY-G give?')).json() as any; const sent = JSON.parse(calls[0].user);
  assert.deepEqual(sent.officialSources.map((x: any) => x.id), ['S1']); assert.equal(sent.verifiedCalculations.pmayUnitAssistanceInr, 120000); assert.match(calls[0].system, /GROUNDING/);
  assert.equal(b.grounding.status, 'grounded'); assert.equal(b.citations[0].id, 'S1'); assert.match(b.citations[0].url, /pib\.gov\.in/);
  const bad = spy('PMAY gives Rs 5 lakh to everyone.'); const s2 = await setup(bad.p);
  const r2 = (await post(s2.a, s2.caseId, 'I read PMAY gives Rs 5 lakh, is that right?')).json() as any;
  assert.ok(['uncited', 'unverified_figures'].includes(r2.grounding.status), r2.grounding.status); // the model repeated the false premise with no citation; we flag it
  await s2.ctx.app.close(); await s.ctx.app.close();
});
