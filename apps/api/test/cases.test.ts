import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, signup } from './helpers.ts';

test('cross-user matrix: user B can neither see nor modify nor delete user A\'s case through any route', async () => {
  const ctx = await makeApp();
  const a = await signup(ctx, 'a@example.test'), b = await signup(ctx, 'b@example.test');
  const created = (await a.post('/api/cases', { name: 'A case', jurisdictionState: 'HR', applicantName: 'Synthetic Person' })).json() as any;
  const id = created.id, fam = (await a.post(`/api/cases/${id}/family`, { name: 'Synthetic Heir', relation: 'son' })).json() as any;
  assert.equal((await a.put(`/api/cases/${id}/land/village`, { value: 'Testpur', source: 'self' })).statusCode, 200);
  assert.equal((await a.put(`/api/cases/${id}/inputs/housing`, { version: 0, data: { budget: 100 } })).statusCode, 200);

  // owner sees everything
  assert.equal((await a.get(`/api/cases/${id}`)).statusCode, 200);
  assert.equal(((await a.get(`/api/cases/${id}/land`)).json() as any).fields.length, 1);

  // intruder: every read is 404 / empty, every write is 404 (indistinguishable from "does not exist")
  assert.deepEqual(((await b.get('/api/cases')).json() as any).cases, []);
  const probes: [string, string, unknown?][] = [
    ['GET', `/api/cases/${id}`], ['PATCH', `/api/cases/${id}`, { version: 1, name: 'pwned' }], ['DELETE', `/api/cases/${id}`],
    ['GET', `/api/cases/${id}/land`], ['PUT', `/api/cases/${id}/land/village`, { value: 'pwned', source: 'self' }],
    ['GET', `/api/cases/${id}/family`], ['POST', `/api/cases/${id}/family`, { name: 'Evil', relation: 'x' }], ['DELETE', `/api/cases/${id}/family/${fam.id}`], ['PUT', `/api/cases/${id}/family/${fam.id}`, { name: 'Hacked', relation: 'x' }],
    ['PUT', `/api/cases/${id}/inputs/housing`, { version: 1, data: { budget: 1 } }],
  ];
  for (const [m, u, body] of probes) {
    const r = await b.req(m, u, body);
    const leaked = r.statusCode === 200 && !/"(cases|fields|members)":\[\]/.test(r.body) && !/"data":\{\}/.test(r.body);
    assert.ok(!leaked, `${m} ${u} leaked: ${r.body}`);
    assert.ok([200, 404, 409].includes(r.statusCode), `${m} ${u} -> ${r.statusCode}`);
    assert.ok(!/Testpur|Synthetic|A case/.test(r.body), `${m} ${u} body leaked data`);
  }
  // intruder cannot attach themselves to A's case by supplying owner_id (mass assignment is rejected by schema)
  assert.equal((await b.post('/api/cases', { name: 'x', jurisdictionState: 'HR', owner_id: (created as any).owner_id })).statusCode, 400);

  // nothing of A's changed
  const after = (await a.get(`/api/cases/${id}`)).json() as any;
  assert.equal(after.name, 'A case'); assert.equal(after.version, 1);
  assert.equal(((await a.get(`/api/cases/${id}/family`)).json() as any).members.length, 1);
  assert.equal((await a.get(`/api/cases/${id}/land`)).json().fields[0].value, 'Testpur');
  await ctx.app.close(); await ctx.db.close();
});

test('optimistic concurrency: stale version -> 409, fresh version -> 200 and version increments', async () => {
  const ctx = await makeApp(); const a = await signup(ctx, 'a@example.test');
  const c = (await a.post('/api/cases', { name: 'n', jurisdictionState: 'HR' })).json() as any;
  assert.equal((await a.patch(`/api/cases/${c.id}`, { version: 1, name: 'n2' })).statusCode, 200);
  const stale = await a.patch(`/api/cases/${c.id}`, { version: 1, name: 'n3' }); assert.equal(stale.statusCode, 409);
  assert.equal(((await a.get(`/api/cases/${c.id}`)).json() as any).version, 2);
  await ctx.app.close(); await ctx.db.close();
});

test('profile is created for a new user and /api/me returns only own data', async () => {
  const ctx = await makeApp(); const a = await signup(ctx, 'a@example.test'); await signup(ctx, 'b@example.test');
  const me = (await a.get('/api/me')).json() as any; assert.equal(me.email, 'a@example.test'); assert.ok(me.profile?.id);
  await ctx.app.close(); await ctx.db.close();
});

test('deleting own case removes children (cascade) and only the owner can delete', async () => {
  const ctx = await makeApp(); const a = await signup(ctx, 'a@example.test');
  const c = (await a.post('/api/cases', { name: 'n', jurisdictionState: 'HR' })).json() as any;
  await a.post(`/api/cases/${c.id}/family`, { name: 'x', relation: 'y' });
  assert.equal((await a.del(`/api/cases/${c.id}`)).statusCode, 204);
  const left = await ctx.db.lite.query<{ n: number }>('select (select count(*) from public.family_members)::int + (select count(*) from public.land_records)::int as n');
  assert.equal(left.rows[0]!.n, 0);
  await ctx.app.close(); await ctx.db.close();
});

test('family: client-chosen id, update (PUT) works for the owner only, jurisdiction can be changed with the version check', async () => {
  const ctx = await makeApp(); const a = await signup(ctx, 'fa@example.test'); const b = await signup(ctx, 'fb@example.test');
  const c = (await a.post('/api/cases', { name: 'n', jurisdictionState: 'HR' })).json() as any;
  const fid = '33333333-3333-4333-8333-333333333333';
  const m = await a.post(`/api/cases/${c.id}/family`, { id: fid, name: 'Synthetic Heir', relation: 'Son', claimant: true }); assert.equal(m.statusCode, 201); assert.equal((m.json() as any).id, fid);
  assert.equal((await a.post(`/api/cases/${c.id}/family`, { id: fid, name: 'dup', relation: 'Son' })).statusCode >= 400, true);
  const u = await a.put(`/api/cases/${c.id}/family/${fid}`, { name: 'Renamed', relation: 'Daughter', alive: false, docStatus: 'have' }); assert.equal(u.statusCode, 200); assert.equal((u.json() as any).name, 'Renamed'); assert.equal((u.json() as any).alive, false);
  assert.equal((await b.put(`/api/cases/${c.id}/family/${fid}`, { name: 'Evil', relation: 'x' })).statusCode, 404);
  assert.equal(((await a.get(`/api/cases/${c.id}/family`)).json() as any).members[0].name, 'Renamed');
  const p = await a.patch(`/api/cases/${c.id}`, { version: c.version, jurisdictionState: 'UP' }); assert.equal(p.statusCode, 200); assert.equal((p.json() as any).jurisdiction_state, 'UP');
  assert.equal((await a.patch(`/api/cases/${c.id}`, { version: c.version, jurisdictionState: 'XX1' })).statusCode, 400);
  await ctx.app.close(); await ctx.db.close();
});

test('record check inputs (proof module) save, reload, and stay private to the owner', async () => {
  const ctx = await makeApp();
  const a = await signup(ctx, 'pa@example.test'), b = await signup(ctx, 'pb@example.test');
  const id = ((await a.post('/api/cases', { name: 'P case', jurisdictionState: 'HR', applicantName: 'Synthetic Person' })).json() as any).id;
  const data = { deceasedSex: 'male', religion: 'hindu', will: 'no', mutations: [{ id: 'm1', kind: 'inheritance', mutationNo: 'M-1', eventDate: '2025-01-04', entryDate: '2025-02-20', shares: { x: '1/2' }, fromId: '', toName: '', share: '', checked: true }] };
  assert.equal((await a.put(`/api/cases/${id}/inputs/proof`, { version: 0, data })).statusCode, 200);
  const back = (await a.get(`/api/cases/${id}/inputs/proof`)).json() as any;
  assert.deepEqual(back.data, data); assert.equal(back.version, 1);
  assert.equal((await b.get(`/api/cases/${id}/inputs/proof`)).json().data?.mutations, undefined);
  assert.equal((await b.put(`/api/cases/${id}/inputs/proof`, { version: 1, data: {} })).statusCode, 404);
});
