import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, signup, client, ORIGIN } from './helpers.ts';

const mk = async () => { const ctx = await makeApp(); const a = await signup(ctx, 'a@example.test'); const id = ((await a.post('/api/cases', { name: 'A private case', jurisdictionState: 'HR' })).json() as any).id as string; return { ctx, a, id }; };
const done = async (x: { ctx: any }) => { await x.ctx.app.close(); };

test('stale writes: two tabs on the same version -> second gets 409 and cannot overwrite; first-write race on version 0 too', async () => {
  const { ctx, a, id } = await mk();
  assert.equal((await a.put(`/api/cases/${id}/inputs/money`, { version: 0, data: { savings: 100 } })).statusCode, 200);
  assert.equal((await a.put(`/api/cases/${id}/inputs/money`, { version: 1, data: { savings: 200 } })).statusCode, 200); // tab 1
  const stale = await a.put(`/api/cases/${id}/inputs/money`, { version: 1, data: { savings: 999 } }); // tab 2, saw version 1 earlier
  assert.equal(stale.statusCode, 409); assert.equal((stale.json() as any).error ?? (stale.json() as any).code, 'version_conflict');
  const cur = (await a.get(`/api/cases/${id}/inputs/money`)).json() as any; assert.equal(cur.version, 2); assert.equal(cur.data.savings, 200);
  const race = await Promise.all([a.put(`/api/cases/${id}/inputs/value`, { version: 0, data: { x: 1 } }), a.put(`/api/cases/${id}/inputs/value`, { version: 0, data: { x: 2 } })]);
  assert.deepEqual(race.map(r => r.statusCode).sort(), [200, 409]);
  const cc = await Promise.all([1, 2, 3, 4, 5].map(n => a.put(`/api/cases/${id}/inputs/checks`, { version: 0, data: { n } })));
  assert.equal(cc.filter(r => r.statusCode === 200).length, 1, 'exactly one concurrent first write wins');
  await done({ ctx });
});

test('module input validation: unknown module, bad version, non-object data, extra fields, oversize and over-long keys are rejected; nested data is accepted', async () => {
  const { ctx, a, id } = await mk(); const p = (m: string, body: any) => a.put(`/api/cases/${id}/inputs/${m}`, body);
  assert.equal((await p('nonsense', { version: 0, data: {} })).statusCode, 400);
  assert.equal((await p('money', { version: -1, data: {} })).statusCode, 400);
  assert.equal((await p('money', { version: 1.5, data: {} })).statusCode, 400);
  assert.equal((await p('money', { version: '0', data: {} })).statusCode, 400);
  assert.equal((await p('money', { version: 0, data: [1, 2] })).statusCode, 400);
  assert.equal((await p('money', { version: 0, data: 'x' })).statusCode, 400);
  assert.equal((await p('money', { version: 0, data: {}, role: 'admin' })).statusCode, 400);
  assert.equal((await p('money', { version: 0, data: { ['k'.repeat(101)]: 1 } })).statusCode, 400);
  assert.equal((await p('money', { version: 0, data: { big: 'x'.repeat(70 * 1024) } })).statusCode, 413);
  assert.equal((await p('money', { version: 0, data: { stages: [{ label: 'a', spend: 1 }], nested: { deep: { ok: true } } } })).statusCode, 200);
  assert.equal(((await a.get(`/api/cases/${id}/inputs/money`)).json() as any).data.nested.deep.ok, true);
  assert.equal((await a.get(`/api/cases/${id}/inputs/nonsense`)).statusCode, 400);
  await done({ ctx });
});

test('shared device: after A signs out and B signs in on the same browser, B sees none of A\'s data and A\'s CSRF token is useless', async () => {
  const ctx = await makeApp(); const A = await signup(ctx, 'a@example.test'); await signup(ctx, 'b@example.test');
  const id = ((await A.post('/api/cases', { name: 'A private case', jurisdictionState: 'HR' })).json() as any).id as string;
  await A.put(`/api/cases/${id}/inputs/money`, { version: 0, data: { savings: 777 } });
  const aCsrf = A.jar.get('gs_csrf')!;
  assert.equal((await A.post('/api/auth/logout')).statusCode, 200);
  assert.equal([...A.jar.keys()].filter(k => k === 'gs_at' || k === 'gs_rt').length, 0, 'logout clears the session cookies');
  assert.equal((await A.get('/api/cases')).statusCode, 401); assert.equal((await A.get(`/api/cases/${id}`)).statusCode, 401);
  // the same browser profile (same jar) now signs in as B
  assert.equal((await A.post('/api/auth/login', { email: 'b@example.test', password: 'correct-horse-9' })).statusCode, 200);
  const list = (await A.get('/api/cases')).json() as any; assert.ok(!JSON.stringify(list).includes('A private case'), 'B must not see A\'s case');
  for (const u of [`/api/cases/${id}`, `/api/cases/${id}/documents`]) assert.equal((await A.get(u)).statusCode, 404, u);
  // reads of per-case collections return the same EMPTY shape as for a case that does not exist: nothing of A's, and no way to tell the case exists
  const noInputs = (await A.get(`/api/cases/${id}/inputs/money`)).json() as any; assert.deepEqual([noInputs.data, noInputs.version], [{}, 0]);
  assert.deepEqual(((await A.get(`/api/cases/${id}/conversations`)).json() as any).conversations, []);
  const ghost = (await A.get(`/api/cases/00000000-0000-4000-8000-000000000000/inputs/money`)).json() as any; assert.deepEqual([ghost.data, ghost.version], [noInputs.data, noInputs.version]);
  assert.equal((await A.put(`/api/cases/${id}/inputs/money`, { version: 1, data: { savings: 0 } })).statusCode, 404);
  assert.equal((await A.req('DELETE', `/api/cases/${id}`)).statusCode, 404);
  // a stolen/stale CSRF token from A's session does not work for B's session
  const r = await ctx.app.inject({ method: 'POST', url: '/api/cases', headers: { cookie: [...A.jar].map(([k, v]) => `${k}=${v}`).join('; '), origin: ORIGIN, 'x-csrf-token': aCsrf }, payload: { name: 'x', jurisdictionState: 'HR' } });
  assert.equal(r.statusCode, 403);
  // and A's data is intact when A returns
  const A2 = client(ctx.app); assert.equal((await A2.post('/api/auth/login', { email: 'a@example.test', password: 'correct-horse-9' })).statusCode, 200);
  assert.equal(((await A2.get(`/api/cases/${id}/inputs/money`)).json() as any).data.savings, 777);
  await done({ ctx });
});
