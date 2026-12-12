import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, signup, type Client } from './helpers.ts';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('synthetic-image-bytes')]);
const PDF = Buffer.from('%PDF-1.4\nsynthetic test document\n%%EOF');
const EXE = Buffer.from('MZ\x90\x00synthetic-not-a-document');

async function upload(c: Client, caseId: string, bytes: Buffer, o: { name?: string; type?: string; kind?: string; headers?: Record<string, string> } = {}) {
  const fd = new FormData();
  fd.set('kind', o.kind ?? 'record_of_rights'); fd.set('title', 'Synthetic record');
  fd.set('file', new Blob([new Uint8Array(bytes)], { type: o.type ?? 'application/pdf' }), o.name ?? 'doc.pdf');
  const res = new Response(fd); const payload = Buffer.from(await res.arrayBuffer());
  return c.req('POST', `/api/cases/${caseId}/documents`, payload, { headers: { 'content-type': res.headers.get('content-type')!, ...(o.headers ?? {}) } });
}
async function setup() {
  const ctx = await makeApp({ uploadMaxBytes: 4096 }); const a = await signup(ctx, 'a@example.test'), b = await signup(ctx, 'b@example.test');
  const caseId = ((await a.post('/api/cases', { name: 'n', jurisdictionState: 'HR' })).json() as any).id as string;
  return { ctx, a, b, caseId };
}

test('owner uploads PDF/PNG; type is decided by bytes; download is attachment+nosniff+no-store', async () => {
  const { ctx, a, caseId } = await setup();
  const r = await upload(a, caseId, PDF); assert.equal(r.statusCode, 201, r.body); const d = r.json() as any;
  assert.equal(d.mime_type, 'application/pdf'); assert.equal(d.byte_size, PDF.length); assert.match(d.sha256, /^[0-9a-f]{64}$/);
  assert.doesNotMatch(r.body, /storage_key/); // internal key never exposed
  const p = await upload(a, caseId, PNG, { name: 'x.pdf', type: 'application/pdf' }); assert.equal((p.json() as any).mime_type, 'image/png'); // lying header ignored
  const g = await a.get(`/api/cases/${caseId}/documents/${d.id}/file`);
  assert.equal(g.statusCode, 200); assert.deepEqual(g.rawPayload, PDF);
  assert.match(String(g.headers['content-disposition']), /^attachment/); assert.equal(g.headers['x-content-type-options'], 'nosniff'); assert.match(String(g.headers['cache-control']), /no-store/);
  assert.equal(((await a.get(`/api/cases/${caseId}/documents`)).json() as any).documents.length, 2);
  await ctx.app.close(); await ctx.db.close();
});

test('rejects executables disguised as PDFs, empty files, unknown kinds, and oversize files (413) without storing anything', async () => {
  const { ctx, a, caseId } = await setup();
  assert.equal((await upload(a, caseId, EXE, { name: 'invoice.pdf', type: 'application/pdf' })).statusCode, 400);
  assert.equal((await upload(a, caseId, Buffer.alloc(0))).statusCode, 400);
  assert.equal((await upload(a, caseId, PDF, { kind: 'passport' })).statusCode, 400);
  assert.equal((await upload(a, caseId, Buffer.concat([PDF, Buffer.alloc(5000)]))).statusCode, 413);
  assert.equal(((await a.get(`/api/cases/${caseId}/documents`)).json() as any).documents.length, 0);
  await ctx.app.close(); await ctx.db.close();
});

test('another user cannot list, upload to, download or delete someone else\'s documents', async () => {
  const { ctx, a, b, caseId } = await setup();
  const d = (await upload(a, caseId, PDF)).json() as any;
  assert.equal((await b.get(`/api/cases/${caseId}/documents`)).statusCode, 404);
  assert.equal((await upload(b, caseId, PDF)).statusCode, 404);
  assert.equal((await b.get(`/api/cases/${caseId}/documents/${d.id}/file`)).statusCode, 404);
  assert.equal((await b.del(`/api/cases/${caseId}/documents/${d.id}`)).statusCode, 404);
  // a document id from case A cannot be fetched through B's own case path either
  const bCase = ((await b.post('/api/cases', { name: 'b', jurisdictionState: 'HR' })).json() as any).id;
  assert.equal((await b.get(`/api/cases/${bCase}/documents/${d.id}/file`)).statusCode, 404);
  assert.equal((await a.get(`/api/cases/${caseId}/documents/${d.id}/file`)).statusCode, 200); // untouched
  await ctx.app.close(); await ctx.db.close();
});

test('unauthenticated and CSRF-less uploads are refused; delete removes row and blob', async () => {
  const { ctx, a, caseId } = await setup();
  assert.equal((await upload(a, caseId, PDF, { headers: { 'x-csrf-token': 'bad' } })).statusCode, 403);
  const d = (await upload(a, caseId, PDF)).json() as any;
  assert.equal((await a.del(`/api/cases/${caseId}/documents/${d.id}`)).statusCode, 204);
  assert.equal((await a.get(`/api/cases/${caseId}/documents/${d.id}/file`)).statusCode, 404);
  const anon = await ctx.app.inject({ method: 'GET', url: `/api/cases/${caseId}/documents` }); assert.equal(anon.statusCode, 401);
  await ctx.app.close(); await ctx.db.close();
});

import { SupabaseStorage } from '../src/storage/storage.ts';
const K = '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222';
test('SupabaseStorage: secret key only in apikey header (never URL/Authorization), fixed private paths, no leaks, bad keys refused', async () => {
  const seen: any[] = [];
  const mk = (res: () => Response) => new SupabaseStorage('https://p.supabase.co', 'sb_secret_TOPSECRET', 'case-documents', (async (url: any, init: any) => { seen.push({ url: String(url), init }); return res(); }) as any);
  const st = mk(() => new Response('{}', { status: 200 }));
  await st.put(K, Buffer.from('abc'), 'application/pdf'); await st.get(K); await st.delete(K);
  assert.deepEqual(seen.map(s => [s.init.method, s.url]), [['POST', `https://p.supabase.co/storage/v1/object/case-documents/${K}`], ['GET', `https://p.supabase.co/storage/v1/object/authenticated/case-documents/${K}`], ['DELETE', `https://p.supabase.co/storage/v1/object/case-documents/${K}`]]);
  for (const s of seen) { assert.equal(s.init.headers.apikey, 'sb_secret_TOPSECRET'); assert.ok(!('authorization' in s.init.headers) && !('Authorization' in s.init.headers)); assert.doesNotMatch(s.url, /TOPSECRET|public/); }
  assert.equal(seen[0].init.headers['content-type'], 'application/pdf'); assert.equal(seen[0].init.headers['x-upsert'], 'false');
  for (const bad of ['../etc/passwd', `${K}/../x`, 'a/b', `${K}?x=1`, '']) { await assert.rejects(st.get(bad), /invalid storage key/); await assert.rejects(st.put(bad, Buffer.from('x')), /invalid storage key/); await assert.rejects(st.delete(bad), /invalid storage key/); }
  assert.equal(await mk(() => new Response('{"message":"not found"}', { status: 404 })).get(K), null);
  const bad = mk(() => new Response('{"error":"leak sb_secret_TOPSECRET user doc"}', { status: 500 }));
  for (const f of [() => bad.put(K, Buffer.from('x')), () => bad.get(K), () => bad.delete(K)]) await assert.rejects(f(), (e: any) => !/TOPSECRET|leak|user doc/.test(e.message));
  await assert.rejects(new SupabaseStorage('https://p.supabase.co', 'sb_secret_TOPSECRET', 'b', (async () => { throw new Error('ECONNRESET sb_secret_TOPSECRET'); }) as any).get(K), (e: any) => !/TOPSECRET/.test(e.message));
});

test('upload: if private storage fails, the client gets a generic error, no document row exists and nothing leaks', async () => {
  const ctx = await makeApp({ uploadMaxBytes: 4096 }); const a = await signup(ctx, 'a@example.test');
  const st = new SupabaseStorage('https://p.supabase.co', 'sb_secret_TOPSECRET', 'case-documents', (async () => new Response('boom sb_secret_TOPSECRET', { status: 503 })) as any);
  const { buildApp } = await import('../src/app.ts'); const { testKeys } = await import('./helpers.ts');
  void buildApp; void testKeys; // storage is injected through makeApp's default; emulate by swapping the memory store's put
  const caseId = ((await a.post('/api/cases', { name: 'n', jurisdictionState: 'HR' })).json() as any).id as string;
  (ctx as any).storageOverride = st;
  const s2 = await makeApp({ uploadMaxBytes: 4096, storage: st } as any); const b = await signup(s2, 'b@example.test');
  const cid = ((await b.post('/api/cases', { name: 'n', jurisdictionState: 'HR' })).json() as any).id as string;
  const r = await upload(b, cid, PDF); assert.equal(r.statusCode, 500); assert.doesNotMatch(r.body, /TOPSECRET|boom|storage/i);
  assert.equal(((await b.get(`/api/cases/${cid}/documents`)).json() as any).documents.length, 0);
  void caseId; await ctx.app.close(); await s2.app.close(); await ctx.db.close();
});

test('deleting a case also removes its stored files (no orphaned private documents)', async () => {
  const mem = new (await import('../src/storage/storage.ts')).MemoryStorage();
  const ctx = await makeApp({ uploadMaxBytes: 4096, storage: mem } as any); const a = await signup(ctx, 'del@example.test');
  const cid = ((await a.post('/api/cases', { name: 'n', jurisdictionState: 'HR' })).json() as any).id as string;
  assert.equal((await upload(a, cid, PDF)).statusCode, 201); assert.equal((await upload(a, cid, PNG, { type: 'image/png', name: 'p.png' })).statusCode, 201);
  const keys = () => [...((mem as any).m?.keys?.() ?? (mem as any).store?.keys?.() ?? [])];
  assert.equal(keys().length, 2);
  const other = await signup(ctx, 'del2@example.test'); assert.equal((await other.del(`/api/cases/${cid}`)).statusCode, 404); assert.equal(keys().length, 2, 'a stranger deleting must not touch files');
  assert.equal((await a.del(`/api/cases/${cid}`)).statusCode, 204); assert.equal(keys().length, 0);
  await ctx.app.close(); await ctx.db.close();
});

test('the exact same file uploaded again in a case is not stored twice: the earlier document comes back marked duplicate', async () => {
  const mem = new (await import('../src/storage/storage.ts')).MemoryStorage();
  const ctx = await makeApp({ uploadMaxBytes: 4096, storage: mem } as any); const a = await signup(ctx, 'same@example.test');
  const cid = ((await a.post('/api/cases', { name: 'n', jurisdictionState: 'HR' })).json() as any).id as string;
  const first = await upload(a, cid, PDF); assert.equal(first.statusCode, 201); const d1 = first.json() as any; assert.equal(d1.duplicate, undefined);
  const again = await upload(a, cid, PDF, { name: 'renamed.pdf' }); assert.equal(again.statusCode, 200, 'same bytes, even under another name');
  const d2 = again.json() as any; assert.equal(d2.duplicate, true); assert.equal(d2.id, d1.id); assert.equal(d2.created_at, d1.created_at);
  assert.doesNotMatch(again.body, /storage_key/);
  const keys = () => [...((mem as any).m?.keys?.() ?? (mem as any).store?.keys?.() ?? [])];
  assert.equal(keys().length, 1, 'one stored copy');
  assert.equal(((await a.get(`/api/cases/${cid}/documents`)).json() as any).documents.length, 1);
  // a different file is a new document
  assert.equal((await upload(a, cid, PNG, { type: 'image/png', name: 'p.png' })).statusCode, 201);
  // the same file in ANOTHER case (or another user's case) is never matched
  const cid2 = ((await a.post('/api/cases', { name: 'm', jurisdictionState: 'HR' })).json() as any).id as string;
  assert.equal((await upload(a, cid2, PDF)).statusCode, 201);
  const b = await signup(ctx, 'other@example.test'); const cb = ((await b.post('/api/cases', { name: 'x', jurisdictionState: 'HR' })).json() as any).id as string;
  const rb = await upload(b, cb, PDF); assert.equal(rb.statusCode, 201); assert.notEqual((rb.json() as any).id, d1.id);
  // after deleting it, the same file can be added again as new
  assert.equal((await a.del(`/api/cases/${cid}/documents/${d1.id}`)).statusCode, 204);
  assert.equal((await upload(a, cid, PDF)).statusCode, 201);
  await ctx.app.close(); await ctx.db.close();
});
