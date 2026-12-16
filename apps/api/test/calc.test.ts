import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, signup, type Client } from './helpers.ts';
import { detectTopics } from '../src/ai/calc.ts';
import { checkGrounding } from '../src/ai/knowledge.ts';
import { caseFromRows, calculationReport, INPUT_MODULES, shareBasis, type CalcTopic } from '@gram-saathi/domain';
import type { AiProvider } from '../src/ai/provider.ts';

test('topic detection: calculation questions route to verified functions; others do not', () => {
  assert.deepEqual(detectTopics('How will the land be divided among the heirs?'), ['shares']);
  assert.deepEqual(detectTopics('मेरा हिस्सा कितना होगा?'), ['shares']);
  assert.deepEqual(detectTopics('What is the funding gap and bridge loan interest?'), ['money']);
  assert.deepEqual(detectTopics('What is my land worth at circle rate?'), ['value']);
  assert.deepEqual(detectTopics('Am I eligible for PMAY?'), ['pmay']);
  assert.deepEqual(detectTopics('Hello, how are you?'), []);
  assert.deepEqual(detectTopics('and for my brother?', 'how will the heirs divide the land'), ['shares'], 'short follow-up inherits the recent topic');
  assert.deepEqual(detectTopics('Please write me a long and detailed explanation of what documents I should collect first', 'heirs share'), [], 'a long unrelated question does not inherit');
});

function spy(answer: string) { const calls: any[] = []; const p: AiProvider = { name: 'fake', model: 'fake-1', chat: async i => { calls.push(i); return answer; }, scan: async () => '{}' }; return { p, calls }; }

/** Builds a case through the real API exactly as the web app does. */
async function seed(a: Client, caseId: string) {
  const v = ((await a.get(`/api/cases/${caseId}`)).json() as any).version as number;
  assert.equal((await a.patch(`/api/cases/${caseId}`, { version: v, ownerDeceased: true, deceasedName: 'Aarav Kumar', applicantName: 'Meera Kumar' })).statusCode, 200);
  for (const [k, value] of [['owner', 'Aarav Kumar — 1/2; Dev Kumar — 1/2'], ['area', '2'], ['unit', 'acre']] as const) assert.equal((await a.put(`/api/cases/${caseId}/land/${k}`, { value, source: 'self' })).statusCode, 200);
  for (const [name, relation] of [['Meera Kumar', 'Spouse'], ['Rohan Kumar', 'Son'], ['Anaya Kumar', 'Daughter']]) assert.equal((await a.post(`/api/cases/${caseId}/family`, { name, relation })).statusCode, 201);
  const put = async (m: string, data: unknown) => assert.equal((await a.put(`/api/cases/${caseId}/inputs/${m}`, { version: 0, data })).statusCode, 200, m);
  await put('housing', { currentHouse: 'kutcha', rooms: 1, hilly: false });
  await put('pmay', { onAwaasList: 'yes' });
  // The share example's conditions, as the Family tree screen saves them (tied to the family list as the server holds it).
  const v2 = ((await a.get(`/api/cases/${caseId}`)).json() as any).version as number;
  assert.equal((await a.patch(`/api/cases/${caseId}`, { version: v2, deathDate: '2025-01-04' })).statusCode, 200);
  const g = async (u: string) => (await a.get(u)).json() as any;
  const now = caseFromRows(await g(`/api/cases/${caseId}`), (await g(`/api/cases/${caseId}/land`)).fields, (await g(`/api/cases/${caseId}/family`)).members, {});
  await put('proof', { deceasedSex: 'male', religion: 'hindu', will: 'no', property: 'self', mutations: [], shareCheck: { hsa: 'yes', mother: 'no', family: 'no', basis: shareBasis(now) } });
  await put('money', { stages: [{ label: 'Foundation', spend: 100000, month: 1 }, { label: 'Walls', spend: 200000, month: 2 }, { label: 'Roof', spend: 100000, month: 4 }], instalmentMonths: [1, 3, 5], savings: 50000, otherSupport: 0, mgnregaDays: 90, mgnregaWage: 200, toiletSupport: true, bridgeRatePct: 12 });
  await put('value', { circleRatePerUnit: 500000, unit: 'acre', comparables: [] });
}
async function setup(p: AiProvider) {
  const ctx = await makeApp({ aiProvider: p } as any); const a = await signup(ctx, 'calc-a@example.test'); const b = await signup(ctx, 'calc-b@example.test');
  const caseId = ((await a.post('/api/cases', { name: 'Calc case', jurisdictionState: 'HR' })).json() as any).id as string;
  await a.put('/api/consents/ai', { granted: true, noticeVersion: '2026-11-v1' }); await b.put('/api/consents/ai', { granted: true, noticeVersion: '2026-11-v1' });
  await seed(a, caseId); return { ctx, a, b, caseId };
}
const ask = (c: Client, id: string, message: string) => c.post(`/api/cases/${id}/chat`, { message });

test('Sahayak receives verified figures equal to HAND-COMPUTED values (not program output)', async () => {
  const { p, calls } = spy('ok'); const s = await setup(p);
  const r = await ask(s.a, s.caseId, 'How will the land be divided among heirs, what is the funding gap and what is the land worth?');
  assert.equal(r.statusCode, 200); assert.deepEqual((r.json() as any).calculated.sort(), ['money', 'shares', 'value']);
  const res = JSON.parse(calls[0].user).verifiedCalculations.results;
  // Shares: a conditional example. Aarav's recorded share 1/2; Class I heirs spouse, son, daughter (mother not alive) = 3 shares (s. 10 Rules 1–2): 1/3 of his share = 1/2 x 1/3 = 1/6 of the khewat each.
  assert.equal(res.shares.deceasedShare, '1/2'); assert.deepEqual(res.shares.lines.map((l: any) => [l.name, l.ofDeceasedShare, l.ofWholeKhewat]), [['Meera Kumar', '1/3', '1/6'], ['Rohan Kumar', '1/3', '1/6'], ['Anaya Kumar', '1/3', '1/6']]);
  assert.equal(res.shares.kind, 'conditional-illustration'); assert.match(res.shares.label, /not a verified entitlement or mutation order/); assert.match(res.shares.conditions, /If the Hindu Succession Act applies/);
  // Money: cost 100k+200k+100k = 4,00,000. Support = PMAY 1,20,000 (Haryana, plain rate) + MGNREGA 90x200 = 18,000 + toilet 12,000 + savings 50,000 = 2,00,000. Gap = 2,00,000.
  // Monthly balance: m1 -5,500; m2 -2,01,000; m3 -1,56,500; m4 -2,52,000 (peak); m5 -2,00,000. Bridge interest = 2,52,000 x 12% x 2 months / 12 = 5,040.
  assert.deepEqual([res.money.totalCostInr, res.money.pmayAssistanceInr, res.money.instalmentInr, res.money.mgnregaInr, res.money.toiletInr, res.money.totalSupportInr, res.money.gapInr, res.money.peakShortfallInr, res.money.peakMonth, res.money.bridgeInterestInr],
    [400000, 120000, 40000, 18000, 12000, 200000, 200000, 252000, 4, 5040]);
  assert.equal(res.money.kind, 'estimate'); assert.ok(res.money.assumptions.some((x: string) => /illustrative/.test(x)));
  // Value: 2 acres x Rs 5,00,000 circle rate = 10,00,000; no comparables so no market estimate.
  assert.equal(res.value.governmentReferenceValueInr, 1000000); assert.equal(res.value.market.available, false); assert.match(res.value.caveat, /Not a certified valuation/);
  await s.ctx.app.close();
});

test('CONSISTENCY: what Sahayak is given equals what the web app computes from the same stored case', async () => {
  const { p, calls } = spy('ok'); const s = await setup(p);
  await ask(s.a, s.caseId, 'Tell me the heirs share, funding gap, land value and PMAY eligibility');
  const sent = JSON.parse(calls[0].user).verifiedCalculations;
  // The web app loads the case from these same endpoints and maps them with caseFromRows.
  const get = async (u: string) => (await s.a.get(u)).json() as any;
  const row = await get(`/api/cases/${s.caseId}`), land = await get(`/api/cases/${s.caseId}/land`), fam = await get(`/api/cases/${s.caseId}/family`);
  const inputs: any = {}; for (const m of INPUT_MODULES) inputs[m] = await get(`/api/cases/${s.caseId}/inputs/${m}`);
  const web = caseFromRows(row, land.fields, fam.members, inputs);
  const topics: CalcTopic[] = ['shares', 'money', 'value', 'pmay'];
  const { figures: _f, ...expected } = calculationReport(web, topics);
  assert.deepEqual(sent.requestedTopics.sort(), [...topics].sort());
  assert.deepEqual(JSON.parse(JSON.stringify(sent.results)), JSON.parse(JSON.stringify(expected)));
  assert.equal(sent.results.pmay.status, 'likely'); assert.equal(sent.results.pmay.assistanceInr, 120000);
  await s.ctx.app.close();
});

test('missing inputs are reported as unavailable (the model is never left to fill the gap) and non-calculation questions get no results', async () => {
  const { p, calls } = spy('ok'); const ctx = await makeApp({ aiProvider: p } as any); const a = await signup(ctx, 'calc-e@example.test');
  const caseId = ((await a.post('/api/cases', { name: 'Empty', jurisdictionState: 'UP' })).json() as any).id as string; await a.put('/api/consents/ai', { granted: true, noticeVersion: '2026-11-v1' });
  await ask(a, caseId, 'What is the funding gap, and how will the heirs share the land, and what is it worth?');
  const res = JSON.parse(calls[0].user).verifiedCalculations.results;
  assert.equal(res.money.available, false); assert.match(res.money.reason, /Money screen/); assert.equal(res.shares.available, false); assert.equal(res.value.available, false);
  await ask(a, caseId, 'Hello, which documents should I keep safe?');
  assert.equal(JSON.parse(calls[1].user).verifiedCalculations.results, undefined);
  await ctx.app.close();
});

test('another user cannot make Sahayak calculate on my case; calculations respect case ownership', async () => {
  const { p, calls } = spy('ok'); const s = await setup(p);
  const r = await ask(s.b, s.caseId, 'What is the funding gap?'); assert.equal(r.statusCode, 404); assert.equal(calls.length, 0);
  await s.ctx.app.close();
});

test('grounding: fractions and rupee figures not produced by verified code are flagged; verified ones pass', () => {
  const figs = ['1/2', '1/6', 'Rs 200000', 'Rs 252000'];
  assert.equal(checkGrounding('Each of the three gets 1/6 of the land (illustration).', 'how will heirs share', [], 'HR', figs).grounding.status, 'not_applicable');
  assert.deepEqual(checkGrounding('Each of the three gets 1/6 of the land (illustration).', 'how will heirs share', [], 'HR', figs).grounding.unverifiedFigures, []);
  const bad = checkGrounding('Each of the three gets 1/4 and the gap is Rs 3 lakh.', 'how will heirs share', [], 'HR', figs);
  assert.equal(bad.grounding.status, 'not_applicable'); assert.ok(bad.grounding.unverifiedFigures.includes('1/4') && bad.grounding.unverifiedFigures.some(x => /3 lakh/.test(x)), JSON.stringify(bad.grounding));
  assert.deepEqual(checkGrounding('The gap is Rs 2,00,000.', 'gap?', [], 'HR', figs).grounding.unverifiedFigures, []);
  assert.deepEqual(checkGrounding('Mutation was filed on 12/03/2025.', 'when', [], 'HR', figs).grounding.unverifiedFigures, [], 'dates are not fractions');
});

test('streaming path: same verified figures reach the provider, deltas still stream, an invented fraction is flagged in the sources event', async () => {
  const calls: any[] = [];
  const p: AiProvider = { name: 'fake', model: 'fake-1', chat: async () => 'x', scan: async () => '{}',
    async *chatStream(i: any) { calls.push(i); yield 'Each heir gets '; yield '1/6 and one gets 1/4.'; } } as any;
  const s = await setup(p);
  await s.ctx.app.listen({ port: 0, host: '127.0.0.1' }); const port = (s.ctx.app.server.address() as any).port;
  const cookie = [...s.a.jar].map(([k, v]) => `${k}=${v}`).join('; ');
  const res = await fetch(`http://127.0.0.1:${port}/api/cases/${s.caseId}/chat/stream`, { method: 'POST', headers: { cookie, origin: 'http://localhost:3000', 'x-csrf-token': s.a.jar.get('gs_csrf')!, 'content-type': 'application/json' }, body: JSON.stringify({ message: 'How will the heirs share the land?' }) });
  const text = await res.text(); const events = [...text.matchAll(/event: (\w+)\ndata: (.*)\n/g)].map(m => ({ event: m[1]!, data: JSON.parse(m[2]!) }));
  assert.deepEqual(events.map(e => e.event), ['meta', 'delta', 'delta', 'sources', 'done']);
  assert.equal(JSON.parse(calls[0].user).verifiedCalculations.results.shares.lines[0].ofWholeKhewat, '1/6');
  assert.deepEqual(events.find(e => e.event === 'sources')!.data.grounding.unverifiedFigures, ['1/4']);
  await s.ctx.app.close();
});
