// Same-file uploads and readings under REAL concurrency: a real Postgres with a pool of several connections, so simultaneous
// requests run on separate connections (PGlite in the other tests has one connection and serialises everything).
// Set TEST_DATABASE_URL to a superuser URL of a scratch server (CI provides one); skipped otherwise. Uses a fresh scratch
// database with synthetic users and bytes only, and a mocked AI provider.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { openPgDatabase } from '../src/db/pg.ts';
import { migrate } from '../src/db/migrate.ts';
import { loadConfig } from '../src/config.ts';
import { buildApp } from '../src/app.ts';
import { MemoryStorage } from '../src/storage/storage.ts';
import type { AiProvider } from '../src/ai/provider.ts';
import { fakeProvider, signup, testKeys, SUPA, ORIGIN, type Client } from './helpers.ts';

const URL_ = process.env.TEST_DATABASE_URL;
const skip = !URL_ && 'TEST_DATABASE_URL not set';
const dbName = 'gs_samefile_' + crypto.randomUUID().slice(0, 8);
const withDb = (u: string, name: string) => { const x = new URL(u); x.pathname = '/' + name; return x.toString(); };
let admin: pg.Client, superPool: pg.Pool, apiUrl = '';

before(async () => {
  if (skip) return;
  admin = new pg.Client({ connectionString: URL_ }); await admin.connect();
  await admin.query(`create database ${dbName}`);
  const o = new pg.Client({ connectionString: withDb(URL_!, dbName) }); await o.connect();
  await migrate({ exec: async s => { await o.query(s); }, query: (s, p) => o.query(s, p as any[]) }, { localShim: true });
  await o.query("alter role gs_api password 'test-only-pw'"); await o.end();
  const x = new URL(withDb(URL_!, dbName)); x.username = 'gs_api'; x.password = 'test-only-pw'; apiUrl = x.toString();
  superPool = new pg.Pool({ connectionString: withDb(URL_!, dbName), max: 2 });
});
after(async () => {
  if (skip) return;
  await superPool.end();
  // let late background writes (audit, usage) finish and their connections close before the scratch database is dropped
  for (let i = 0; i < 50 && Number((await admin.query('select count(*)::int n from pg_stat_activity where datname=$1', [dbName])).rows[0].n) > 0; i++) await new Promise(r => setTimeout(r, 100));
  await admin.query(`drop database ${dbName} with (force)`); await admin.end();
});

const PNG = (tag: string) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from(`synthetic-${tag}`)]);
const GOOD = JSON.stringify({ kind: 'record_of_rights', language: 'Hindi', summary: 'Synthetic.', synthetic: true, quality: { readable: true, note: '' }, fields: { village: { value: 'Testpur', confidence: 0.95 } }, facts: {} });

/** Storage whose put() can be held open, to keep an upload inside its (case, fingerprint) lock. */
class HeldStorage extends MemoryStorage {
  hold: Promise<void> | null = null;
  override async put(k: string, b: Buffer) { const h = this.hold; if (h) { this.hold = null; await h; } return super.put(k, b); }
}
/** AI provider that counts calls and how many run at once; scan() can be held open. */
function ai() {
  const st = { calls: 0, active: 0, maxActive: 0, gate: null as Promise<void> | null };
  const p: AiProvider = { name: 'fake', model: 'fake-1', chat: async () => 'ok',
    scan: async () => { st.calls++; st.active++; st.maxActive = Math.max(st.maxActive, st.active); try { if (st.gate) await st.gate; return GOOD; } finally { st.active--; } } };
  return { p, st };
}
async function app(prov: AiProvider, storage = new HeldStorage()) {
  const config = loadConfig({ env: 'test', supabaseUrl: SUPA, supabasePublishableKey: 'sb_publishable_test', publicOrigin: ORIGIN, secret: 'x'.repeat(40), trustProxyHops: 0, uploadMaxBytes: 4096 });
  const db = openPgDatabase(apiUrl, 8); // eight real connections
  const { privateKey, jwks } = await testKeys();
  const provider = fakeProvider({ lite: { query: (s: string, p?: unknown[]) => superPool.query(s, p as any[]) } } as any, privateKey);
  const a = await buildApp({ config, db, provider, jwks, logger: false, storage, aiProvider: prov });
  await a.ready();
  return { app: a, db, provider, storage };
}
async function upload(c: Client, caseId: string, bytes: Buffer, name = 'a.png') {
  const fd = new FormData(); fd.set('kind', 'record_of_rights'); fd.set('title', 'Synthetic'); fd.set('file', new Blob([new Uint8Array(bytes)], { type: 'image/png' }), name);
  const res = new Response(fd); return c.req('POST', `/api/cases/${caseId}/documents`, Buffer.from(await res.arrayBuffer()), { headers: { 'content-type': res.headers.get('content-type')! } });
}
const newCase = async (c: Client, name: string) => ((await c.post('/api/cases', { name, jurisdictionState: 'HR' })).json() as any).id as string;
const settled = <T>(p: Promise<T>) => { const s = { done: false, value: undefined as T | undefined }; p.then(v => { s.done = true; s.value = v; }); return s; };
const tick = (ms = 300) => new Promise(r => setTimeout(r, ms));
const rows = async (sql: string, ...p: unknown[]) => (await superPool.query(sql, p)).rows;

test('real Postgres: ten simultaneous uploads of the same file give ONE document and ONE stored copy', { skip }, async (t) => {
  const { p } = ai(); const ctx = await app(p); t.after(async () => { await ctx.app.close(); await ctx.db.close(); });
  const u = await signup(ctx as any, `up-${crypto.randomUUID().slice(0, 6)}@example.test`); const cid = await newCase(u, 'concurrent uploads');
  const res = await Promise.all(Array.from({ length: 10 }, (_, i) => upload(u, cid, PNG('same'), `copy-${i}.png`)));
  const codes = res.map(r => r.statusCode).sort();
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 200, 200, 200, 200, 201], codes.join(','));
  assert.equal(new Set(res.map(r => (r.json() as any).id)).size, 1, 'every response names the same document');
  assert.equal((await rows('select count(*)::int n from public.documents where case_id=$1', cid))[0].n, 1);
  assert.equal(ctx.storage.m.size, 1, 'one stored file');
});

test('real Postgres: four simultaneous reads of one document (the per-minute limit) start ONE AI call; the others are refused at once, not queued', { skip }, async (t) => {
  const { p, st } = ai(); let release!: () => void; st.gate = new Promise(r => { release = r; });
  const ctx = await app(p); t.after(async () => { release?.(); await ctx.app.close(); await ctx.db.close(); });
  const u = await signup(ctx as any, `rd-${crypto.randomUUID().slice(0, 6)}@example.test`); await u.put('/api/consents/ai', { granted: true, noticeVersion: '2026-11-v1' });
  const cid = await newCase(u, 'concurrent reads'); const doc = ((await upload(u, cid, PNG('read'))).json() as any).id;
  const all = Array.from({ length: 4 }, () => u.post(`/api/cases/${cid}/documents/${doc}/extract`));
  const tracked = all.map(settled);
  for (let i = 0; i < 50 && tracked.filter(x => x.done).length < 3; i++) await tick(100);
  const refused = tracked.filter(x => x.done).map(x => (x.value as any).statusCode);
  assert.deepEqual(refused, [409, 409, 409], 'three refused while the first is still reading: ' + refused.join(','));
  assert.equal(st.calls, 1); assert.equal(st.maxActive, 1);
  release(); const out = await Promise.all(all);
  assert.equal(out.filter(r => r.statusCode === 201).length, 1);
  assert.equal(st.calls, 1, 'still one AI call');
  assert.equal((await rows('select count(*)::int n from public.document_extractions where document_id=$1', doc))[0].n, 1, 'one reading row');
});

test('real Postgres: an upload held inside its lock blocks ONLY the same file in the same case; other users, files, cases and readings go ahead', { skip }, async (t) => {
  let release: (() => void) | undefined; const { p, st } = ai(); const storage = new HeldStorage(); const ctx = await app(p, storage); t.after(async () => { release?.(); await ctx.app.close(); await ctx.db.close(); });
  const a = await signup(ctx as any, `ba-${crypto.randomUUID().slice(0, 6)}@example.test`); const b = await signup(ctx as any, `bb-${crypto.randomUUID().slice(0, 6)}@example.test`);
  for (const c of [a, b]) await c.put('/api/consents/ai', { granted: true, noticeVersion: '2026-11-v1' });
  const [ca, ca2, cb] = [await newCase(a, 'A1'), await newCase(a, 'A2'), await newCase(b, 'B1')];
  // two documents ready for the parallel-reading check
  const d1 = ((await upload(a, ca, PNG('r1'))).json() as any).id, d2 = ((await upload(b, cb, PNG('r2'))).json() as any).id;
  storage.hold = new Promise(r => { release = r; });
  const held = settled(upload(a, ca, PNG('held')));             // takes the (A1, file) lock, then waits inside put()
  await tick(500); assert.equal(held.done, false);
  const sameAgain = settled(upload(a, ca, PNG('held')));         // same file, same case: must wait for the first
  const t0 = Date.now();
  const others = await Promise.all([
    upload(b, cb, PNG('held')),                                  // same file, other user
    upload(a, ca2, PNG('held')),                                 // same file, other case of the same user
    upload(a, ca, PNG('different')),                             // other file, same case
  ]);
  assert.deepEqual(others.map(r => r.statusCode), [201, 201, 201]);
  assert.ok(Date.now() - t0 < 3000, 'not held up by the other upload');
  st.gate = null;
  const reads = await Promise.all([a.post(`/api/cases/${ca}/documents/${d1}/extract`), b.post(`/api/cases/${cb}/documents/${d2}/extract`)]);
  assert.deepEqual(reads.map(r => r.statusCode), [201, 201], 'readings of different documents are not blocked either');
  assert.equal(sameAgain.done, false, 'the same file in the same case is still waiting');
  release!(); for (let i = 0; i < 50 && !(held.done && sameAgain.done); i++) await tick(100);
  assert.equal((held.value as any).statusCode, 201); assert.equal((sameAgain.value as any).statusCode, 200);
  assert.equal((sameAgain.value as any).json().id, (held.value as any).json().id);
  // and two different documents CAN be read at the same time
  const { p: p2, st: st2 } = ai(); let r2: (() => void) | undefined; st2.gate = new Promise(r => { r2 = r; });
  const ctx2 = await app(p2); t.after(async () => { r2?.(); await ctx2.app.close(); await ctx2.db.close(); }); const c = await signup(ctx2 as any, `par-${crypto.randomUUID().slice(0, 6)}@example.test`); await c.put('/api/consents/ai', { granted: true, noticeVersion: '2026-11-v1' });
  const cc = await newCase(c, 'parallel'); const e1 = ((await upload(c, cc, PNG('p1'))).json() as any).id, e2 = ((await upload(c, cc, PNG('p2'))).json() as any).id;
  const both = [c.post(`/api/cases/${cc}/documents/${e1}/extract`), c.post(`/api/cases/${cc}/documents/${e2}/extract`)];
  for (let i = 0; i < 50 && st2.active < 2; i++) await tick(100);
  assert.equal(st2.maxActive, 2, 'two different documents are read at the same time');
  r2!(); assert.deepEqual((await Promise.all(both)).map(r => r.statusCode), [201, 201]);
});
