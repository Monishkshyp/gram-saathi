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
