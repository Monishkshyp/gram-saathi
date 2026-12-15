import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, signup, type Client } from './helpers.ts';

const PDF = Buffer.from('%PDF-1.4\nsynthetic test document\n%%EOF');
const NOTICE = 'family-2026-12-16';

async function upload(c: Client, caseId: string) {
  const fd = new FormData();
  fd.set('kind', 'record_of_rights'); fd.set('title', 'Synthetic record');
  fd.set('file', new Blob([new Uint8Array(PDF)], { type: 'application/pdf' }), 'doc.pdf');
  const res = new Response(fd); const payload = Buffer.from(await res.arrayBuffer());
  return c.req('POST', `/api/cases/${caseId}/documents`, payload, { headers: { 'content-type': res.headers.get('content-type')! } });
}

test('helper mode is off by default and can be switched on with an organisation name', async () => {
  const ctx = await makeApp(); const h = await signup(ctx, 'helper@example.test');
  assert.deepEqual((await h.get('/api/helper')).json(), { enabled: false, org: '', noticeVersion: NOTICE });
  const r = await h.put('/api/helper', { enabled: true, org: '  Demo Nagar CSC  ' });
  assert.equal(r.statusCode, 200); assert.deepEqual(r.json(), { enabled: true, org: 'Demo Nagar CSC', noticeVersion: NOTICE });
  assert.equal((await h.put('/api/helper', { enabled: true, role: 'admin' })).statusCode, 400, 'unknown fields refused');
  await ctx.app.close(); await ctx.db.close();
});

test("in helper mode, a family's papers cannot be added until that family's consent is recorded; withdrawing blocks again", async () => {
  const ctx = await makeApp(); const h = await signup(ctx, 'helper2@example.test');
  await h.put('/api/helper', { enabled: true });
  const id = ((await h.post('/api/cases', { name: 'Kumar family', jurisdictionState: 'HR' })).json() as any).id as string;

  const blocked = await upload(h, id);
  assert.equal(blocked.statusCode, 409); assert.equal((blocked.json() as any).error, 'family_consent_required');

  assert.equal((await h.post(`/api/cases/${id}/family-consent`, { givenByName: 'Meera Kumar', method: 'spoken', noticeVersion: 'old' })).statusCode, 400, 'stale notice version refused');
  const c = await h.post(`/api/cases/${id}/family-consent`, { givenByName: 'Meera Kumar', relation: 'wife of owner', method: 'spoken', language: 'hi', noticeVersion: NOTICE });
  assert.equal(c.statusCode, 201, c.body);
  const consent = c.json() as any;
  assert.equal(consent.given_by_name, 'Meera Kumar'); assert.equal(consent.withdrawn_at, null);
  assert.equal((await upload(h, id)).statusCode, 201);

  assert.equal((await h.post(`/api/cases/${id}/family-consent/${consent.id}/withdraw`)).statusCode, 200);
  assert.equal((await upload(h, id)).statusCode, 409);
  assert.equal((await h.post(`/api/cases/${id}/family-consent/${consent.id}/withdraw`)).statusCode, 404, 'cannot withdraw twice');
  const list = (await h.get(`/api/cases/${id}/family-consent`)).json() as any;
  assert.equal(list.consents.length, 1); assert.ok(list.consents[0].withdrawn_at, 'history kept, not deleted');
  await ctx.app.close(); await ctx.db.close();
});

test('consent records cannot be rewritten: only the withdrawal time is updatable at the database level', async () => {
  const ctx = await makeApp(); const h = await signup(ctx, 'helper3@example.test');
  const id = ((await h.post('/api/cases', { name: 'Fam', jurisdictionState: 'HR' })).json() as any).id as string;
  await h.post(`/api/cases/${id}/family-consent`, { givenByName: 'Original Name', method: 'thumbprint', noticeVersion: NOTICE });
  const cols = (await ctx.db.lite.query<{ column_name: string }>(`select column_name from information_schema.column_privileges where table_name='family_consents' and grantee='authenticated' and privilege_type='UPDATE' order by 1`)).rows.map(r => r.column_name);
  assert.deepEqual(cols, ['withdrawn_at']);
  await ctx.app.close(); await ctx.db.close();
});

test('families overview lists only my cases, with the same next step the family screens compute, and groups office trips', async () => {
  const ctx = await makeApp(); const h = await signup(ctx, 'helper4@example.test'), other = await signup(ctx, 'other@example.test');
  await h.put('/api/helper', { enabled: true });
  const a = ((await h.post('/api/cases', { name: 'Kumar family', jurisdictionState: 'HR', ownerDeceased: true })).json() as any).id as string;
  await h.post('/api/cases', { name: 'Devi family', jurisdictionState: 'HR' });
  await other.post('/api/cases', { name: 'Not mine', jurisdictionState: 'HR' });
  await h.put(`/api/cases/${a}/land/village`, { value: 'Demo Nagar', source: 'self' });
  await h.post(`/api/cases/${a}/family`, { name: 'Sia', relation: 'daughter', away: true, docStatus: 'missing' });
  await h.post(`/api/cases/${a}/family-consent`, { givenByName: 'Meera', method: 'signed', noticeVersion: NOTICE });

  const r = await h.get('/api/helper/families'); assert.equal(r.statusCode, 200);
  const body = r.json() as any;
  assert.deepEqual(body.families.map((f: any) => f.name).sort(), ['Devi family', 'Kumar family']);
  assert.doesNotMatch(r.body, /Not mine/);
  const kumar = body.families.find((f: any) => f.name === 'Kumar family');
  assert.equal(kumar.village, 'Demo Nagar');
  assert.ok(kumar.status.next, 'has a next step'); assert.ok(kumar.consent, 'consent shown');
  const devi = body.families.find((f: any) => f.name === 'Devi family'); assert.equal(devi.consent, null);
  assert.ok(Array.isArray(body.trips) && body.trips.length >= 1);
  assert.equal(body.trips.reduce((n: number, t: any) => n + t.families.length, 0), 2);
  await ctx.app.close(); await ctx.db.close();
});
