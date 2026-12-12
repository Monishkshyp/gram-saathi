import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, signup, type Client } from './helpers.ts';
import { MemoryStorage } from '../src/storage/storage.ts';
import { runRetention } from '../src/retention.ts';
import { AppError } from '../src/errors.ts';
import type { AiProvider } from '../src/ai/provider.ts';

const PDF = Buffer.from('%PDF-1.4\nsynthetic test document\n%%EOF');
const fakeAi: AiProvider = { name: 'fake', model: 'fake-1', chat: async () => 'ok', scan: async () => '{}' };
async function upload(c: Client, caseId: string) {
  const fd = new FormData(); fd.set('kind', 'record_of_rights'); fd.set('title', 'Synthetic record'); fd.set('file', new Blob([new Uint8Array(PDF)], { type: 'application/pdf' }), 'doc.pdf');
  const res = new Response(fd); return c.req('POST', `/api/cases/${caseId}/documents`, Buffer.from(await res.arrayBuffer()), { headers: { 'content-type': res.headers.get('content-type')! } });
}
/** One synthetic user with a complete footprint: case, land field, family, document, consent, chat. */
async function populate(ctx: any, email: string) {
  const c = await signup(ctx, email);
  const caseId = ((await c.post('/api/cases', { name: `Case of ${email}`, jurisdictionState: 'HR' })).json() as any).id as string;
  await c.put(`/api/cases/${caseId}/land/village`, { value: 'Synthetic Village', source: 'self' });
  await c.post(`/api/cases/${caseId}/family`, { name: 'Synthetic Heir', relation: 'Son' });
  await c.put('/api/consents/ai', { granted: true, noticeVersion: '2026-11-v1' });
  await c.post(`/api/cases/${caseId}/chat`, { message: 'hello there' });
  const doc = await upload(c, caseId); assert.equal(doc.statusCode, 201, doc.body);
  const uid = ((await c.get('/api/me')).json() as any).id as string;
  return { c, caseId, uid, docKey: ((await ctx.db.lite.query('select storage_key from public.documents where case_id=$1', [caseId])).rows[0] as any).storage_key as string };
}
const count = async (ctx: any, sql: string, ...p: unknown[]) => Number((await ctx.db.lite.query(sql, p)).rows[0].n);
const footprint = async (ctx: any, uid: string, caseId: string) => ({
  authUser: await count(ctx, 'select count(*)::int n from auth.users where id=$1', uid),
  profile: await count(ctx, 'select count(*)::int n from public.profiles where id=$1', uid),
  cases: await count(ctx, 'select count(*)::int n from public.cases where owner_id=$1', uid),
  land: await count(ctx, 'select count(*)::int n from public.land_record_fields f join public.land_records r on r.id=f.land_record_id where r.case_id=$1', caseId),
  family: await count(ctx, 'select count(*)::int n from public.family_members where case_id=$1', caseId),
  documents: await count(ctx, 'select count(*)::int n from public.documents where case_id=$1', caseId),
  conversations: await count(ctx, 'select count(*)::int n from public.conversations where case_id=$1', caseId),
  messages: await count(ctx, 'select count(*)::int n from public.messages m join public.conversations c on c.id=m.conversation_id where c.case_id=$1', caseId),
  consents: await count(ctx, 'select count(*)::int n from public.consents where user_id=$1', uid),
});
const del = (c: Client, body: unknown, extra?: any) => c.post('/api/account/delete', body, extra);

test('account deletion: guarded by re-authentication, typed confirmation, CSRF and login', async () => {
  const storage = new MemoryStorage(); const ctx = await makeApp({ storage, aiProvider: fakeAi } as any); const a = await populate(ctx, 'del-a@example.test');
  const before = await footprint(ctx, a.uid, a.caseId);
  assert.deepEqual(before, { authUser: 1, profile: 1, cases: 1, land: 1, family: 1, documents: 1, conversations: 1, messages: 2, consents: 1 });
  assert.equal((await del(a.c, { password: 'wrong-password-1', confirm: 'DELETE' })).statusCode, 403, 'wrong password');
  assert.equal(((await del(a.c, { password: 'wrong-password-1', confirm: 'DELETE' })).json() as any).error, 'reauth_failed');
  assert.equal((await del(a.c, { password: 'correct-horse-9', confirm: 'delete' })).statusCode, 400, 'confirmation word must be exactly DELETE');
  assert.equal((await del(a.c, { password: 'correct-horse-9' })).statusCode, 400);
  assert.equal((await del(a.c, { password: 'correct-horse-9', confirm: 'DELETE', extra: 1 })).statusCode, 400);
  assert.equal((await del(a.c, { password: 'correct-horse-9', confirm: 'DELETE' }, { noCsrf: true })).statusCode, 403, 'CSRF');
  assert.equal((await del(a.c, { password: 'correct-horse-9', confirm: 'DELETE' }, { noOrigin: true })).statusCode, 403, 'Origin');
  const anon = await ctx.app.inject({ method: 'POST', url: '/api/account/delete', headers: { origin: 'http://localhost:3000' }, payload: { password: 'x', confirm: 'DELETE' } });
  assert.equal(anon.statusCode, 401);
  assert.deepEqual(await footprint(ctx, a.uid, a.caseId), before, 'every refused attempt left all data in place');
  assert.ok(storage.m.has(a.docKey));
  await ctx.app.close();
});

test('account deletion erases the account, cases, land, family, documents (rows + files), conversations and consent; another user is untouched', async () => {
  const storage = new MemoryStorage(); const ctx = await makeApp({ storage, aiProvider: fakeAi } as any);
  const a = await populate(ctx, 'del-a@example.test'); const b = await populate(ctx, 'del-b@example.test');
  const bBefore = await footprint(ctx, b.uid, b.caseId); assert.ok(storage.m.has(a.docKey) && storage.m.has(b.docKey));
  const r = await del(a.c, { password: 'correct-horse-9', confirm: 'DELETE' }); assert.equal(r.statusCode, 200, r.body);
  const body = r.json() as any; assert.deepEqual(body.deleted, { cases: 1, conversations: 1, documents: 1 }); assert.equal(body.filesQueuedForRetry, 0);
  assert.deepEqual(await footprint(ctx, a.uid, a.caseId), { authUser: 0, profile: 0, cases: 0, land: 0, family: 0, documents: 0, conversations: 0, messages: 0, consents: 0 });
  assert.equal(await count(ctx, 'select count(*)::int n from public.document_extractions where case_id=$1', a.caseId), 0);
  assert.equal(storage.m.has(a.docKey), false, 'stored file removed');
  assert.deepEqual(await footprint(ctx, b.uid, b.caseId), bBefore, 'the other user is completely untouched'); assert.ok(storage.m.has(b.docKey));
  // session is gone and the old token no longer works; the credentials no longer sign in
  assert.match(String(r.headers['set-cookie']), /gs_at=;/);
  assert.equal((await a.c.get('/api/cases')).statusCode, 401);
  const old = await ctx.app.inject({ method: 'GET', url: '/api/cases', headers: { cookie: 'gs_at=' + (await (await import('./helpers.ts')).mint(ctx.key, a.uid, { email: 'del-a@example.test' })) } });
  assert.equal(old.statusCode, 401, 'a still-valid token for the erased account is refused');
  assert.equal((await ctx.app.inject({ method: 'POST', url: '/api/auth/login', headers: { origin: 'http://localhost:3000' }, payload: { email: 'del-a@example.test', password: 'correct-horse-9' } })).statusCode, 401);
  // audit record exists, holds counts and a short one-way reference, and no user id or email
  const au = (await ctx.db.lite.query("select actor_id, details from public.audit_log where action='account.delete'")).rows[0] as any;
  assert.equal(au.actor_id, null); assert.equal(au.details.documents, 1); assert.doesNotMatch(JSON.stringify(au.details), /del-a|@example/); assert.match(au.details.userRef, /^[0-9a-f]{12}$/);
  assert.equal(await count(ctx, 'select count(*)::int n from public.audit_log where actor_id=$1 or case_id=$2', a.uid, a.caseId), 0, 'earlier security-log rows no longer reference the erased user or case');
  assert.ok(await count(ctx, "select count(*)::int n from public.audit_log where action in ('auth.login','case.create')") >= 2, 'the log entries themselves remain (anonymised)');
  assert.ok(await count(ctx, 'select count(*)::int n from public.audit_log where actor_id=$1', b.uid) > 0, "the other user's log rows still reference them");
  assert.equal((await del(a.c, { password: 'correct-horse-9', confirm: 'DELETE' })).statusCode, 401, 'repeating the call changes nothing');
  await ctx.app.close();
});

test('if the auth provider fails, NOTHING is deleted and the request can be repeated; failed file deletions are queued and retried', async () => {
  const storage = new MemoryStorage(); const ctx = await makeApp({ storage, aiProvider: fakeAi } as any); const a = await populate(ctx, 'del-c@example.test');
  const before = await footprint(ctx, a.uid, a.caseId); const real = ctx.provider.deleteUser;
  ctx.provider.deleteUser = async () => { throw new AppError(502, 'auth_unavailable', 'down'); };
  assert.equal((await del(a.c, { password: 'correct-horse-9', confirm: 'DELETE' })).statusCode, 502);
  assert.deepEqual(await footprint(ctx, a.uid, a.caseId), before); assert.ok(storage.m.has(a.docKey));
  ctx.provider.deleteUser = real;
  // now the storage backend is down while the account is erased
  const realDelete = storage.delete.bind(storage); storage.delete = async () => { throw new Error('storage unreachable'); };
  const r = await del(a.c, { password: 'correct-horse-9', confirm: 'DELETE' }); assert.equal(r.statusCode, 200); assert.equal((r.json() as any).filesQueuedForRetry, 1);
  assert.equal(await count(ctx, 'select count(*)::int n from public.cases where owner_id=$1', a.uid), 0, 'database rows are gone regardless');
  assert.equal(await count(ctx, 'select count(*)::int n from public.pending_blob_deletions where storage_key=$1', a.docKey), 1);
  const cfg = { retentionAuditDays: 400, retentionAiUsageDays: 180, retentionIntervalHours: 6 };
  const dry = await runRetention(ctx.db, storage, cfg, false); assert.equal(dry.blobsRemoved, 0); assert.ok(storage.m.has(a.docKey));
  const still = await runRetention(ctx.db, storage, cfg, true); assert.equal(still.blobsRemoved, 0); assert.equal(still.blobsStillPending, 1);
  assert.equal(Number(((await ctx.db.lite.query('select attempts n from public.pending_blob_deletions')).rows[0] as any).n), 1, 'failed retry is counted');
  storage.delete = realDelete;
  const ok = await runRetention(ctx.db, storage, cfg, true); assert.equal(ok.blobsRemoved, 1); assert.equal(ok.blobsStillPending, 0); assert.equal(storage.m.has(a.docKey), false);
  await ctx.app.close();
});

test('retention: purges only old operational records, dry run changes nothing, windows under 30 days are refused, user content is never touched', async () => {
  const storage = new MemoryStorage(); const ctx = await makeApp({ storage, aiProvider: fakeAi } as any); const a = await populate(ctx, 'ret-a@example.test');
  const L = ctx.db.lite;
  await L.query("insert into public.audit_log(action, details, at) values ('old.event','{}', now() - interval '500 days'), ('recent.event','{}', now() - interval '10 days')");
  await L.query("insert into public.ai_usage(kind, status, created_at) values ('chat','ok', now() - interval '200 days'), ('chat','ok', now() - interval '5 days')");
  await L.query("insert into public.rate_limits(bucket, key, window_start, hits) values ('t','old', now() - interval '3 days', 1)");
  const content = async () => ({ cases: await count(ctx, 'select count(*)::int n from public.cases'), docs: await count(ctx, 'select count(*)::int n from public.documents'), msgs: await count(ctx, 'select count(*)::int n from public.messages'), users: await count(ctx, 'select count(*)::int n from auth.users') });
  const content0 = await content(); const cfg = { retentionAuditDays: 400, retentionAiUsageDays: 180, retentionIntervalHours: 6 };
  const oldAudit = () => count(ctx, "select count(*)::int n from public.audit_log where action='old.event'"), oldUsage = () => count(ctx, "select count(*)::int n from public.ai_usage where created_at < now() - interval '180 days'");
  const dry = await runRetention(ctx.db, storage, cfg, false);
  assert.deepEqual([dry.applied, dry.auditRows, dry.usageRows, dry.rateLimitRows], [false, 1, 1, 1]); assert.equal(await oldAudit(), 1); assert.equal(await oldUsage(), 1);
  const real = await runRetention(ctx.db, storage, cfg, true);
  assert.deepEqual([real.applied, real.auditRows, real.usageRows, real.rateLimitRows], [true, 1, 1, 1]); assert.equal(await oldAudit(), 0); assert.equal(await oldUsage(), 0);
  assert.equal(await count(ctx, "select count(*)::int n from public.audit_log where action='recent.event'"), 1, 'recent audit kept');
  assert.equal(await count(ctx, 'select count(*)::int n from public.ai_usage where created_at > now() - interval \'10 days\''), 2, 'recent usage kept (including the real chat above)');
  assert.deepEqual(await content(), content0, 'cases, documents, messages and accounts are never touched');
  await assert.rejects(runRetention(ctx.db, storage, { ...cfg, retentionAuditDays: 7 }, true), /at least 30 days/);
  // the API role has no direct delete on the audit trail; only the bounded function
  await assert.rejects(ctx.db.asService((q: any) => q.query('delete from public.audit_log')), /permission denied/);
  await ctx.app.close();
});

// --- Durability of file cleanup (the keys are recorded BEFORE the irreversible deletion) ---
const cfg = { retentionAuditDays: 400, retentionAiUsageDays: 180, retentionIntervalHours: 6 };
const age = (ctx: any, minutes: number) => ctx.db.lite.query("update public.pending_blob_deletions set created_at = now() - make_interval(mins => $1), last_attempt_at = null", [minutes]);

test('file keys are queued before the account is deleted, and a crash right after the deletion is finished by retention', async () => {
  const storage = new MemoryStorage(); const ctx = await makeApp({ storage, aiProvider: fakeAi } as any);
  const a = await populate(ctx, 'dur-a@example.test'); const b = await populate(ctx, 'dur-b@example.test');
  const seen: { queued: number; accountExists: number }[] = []; const real = ctx.provider.deleteUser.bind(ctx.provider);
  ctx.provider.deleteUser = async (id: string) => {
    seen.push({ queued: await count(ctx, "select count(*)::int n from public.pending_blob_deletions where storage_key=$1 and reason='account_deletion_pending'", a.docKey), accountExists: await count(ctx, 'select count(*)::int n from auth.users where id=$1', id) });
    await real(id);
    throw new Error('process died right after the account was erased'); // nothing after this line runs: no file deletion, no audit record
  };
  const r = await del(a.c, { password: 'correct-horse-9', confirm: 'DELETE' }); assert.equal(r.statusCode, 500);
  assert.deepEqual(seen, [{ queued: 1, accountExists: 1 }], 'the key was already durable while the account still existed');
  assert.equal(await count(ctx, 'select count(*)::int n from auth.users where id=$1', a.uid), 0, 'account is gone');
  assert.ok(storage.m.has(a.docKey), 'the orphaned file is still there');
  assert.equal(await count(ctx, 'select count(*)::int n from public.pending_blob_deletions where storage_key=$1', a.docKey), 1, 'and it is remembered');
  // while the request could still be running, retention leaves it alone; later it finishes the job
  assert.equal((await runRetention(ctx.db, storage, cfg, true)).blobsRemoved, 0); assert.ok(storage.m.has(a.docKey));
  await age(ctx, 30);
  const done = await runRetention(ctx.db, storage, cfg, true);
  assert.equal(done.blobsRemoved, 1); assert.equal(done.blobsStillPending, 0); assert.equal(storage.m.has(a.docKey), false);
  assert.ok(storage.m.has(b.docKey), 'another user\'s file is untouched'); assert.equal(await count(ctx, 'select count(*)::int n from public.documents where case_id=$1', b.caseId), 1);
  await ctx.app.close();
});

test('if the key cannot be recorded, nothing is deleted at all', async () => {
  const storage = new MemoryStorage(); const ctx = await makeApp({ storage, aiProvider: fakeAi } as any); const a = await populate(ctx, 'dur-c@example.test');
  await ctx.db.lite.exec('alter table public.pending_blob_deletions rename to pending_blob_deletions_off');
  try {
    const before = await footprint(ctx, a.uid, a.caseId); let deleteCalled = false; const real = ctx.provider.deleteUser.bind(ctx.provider);
    ctx.provider.deleteUser = async (id: string) => { deleteCalled = true; await real(id); };
    const r = await del(a.c, { password: 'correct-horse-9', confirm: 'DELETE' });
    assert.equal(r.statusCode, 503); assert.equal((r.json() as any).error, 'deletion_not_started');
    assert.equal(deleteCalled, false); assert.deepEqual(await footprint(ctx, a.uid, a.caseId), before); assert.ok(storage.m.has(a.docKey));
    assert.equal((await a.c.get('/api/cases')).statusCode, 200, 'the person is still signed in');
  } finally { await ctx.db.lite.exec('alter table public.pending_blob_deletions_off rename to pending_blob_deletions'); }
  await ctx.app.close();
});

test('a failed provider deletion keeps the queued keys, and retention never removes a live account\'s file', async () => {
  const storage = new MemoryStorage(); const ctx = await makeApp({ storage, aiProvider: fakeAi } as any); const a = await populate(ctx, 'dur-d@example.test');
  const real = ctx.provider.deleteUser.bind(ctx.provider);
  ctx.provider.deleteUser = async () => { throw new AppError(502, 'auth_unavailable', 'down'); };
  assert.equal((await del(a.c, { password: 'correct-horse-9', confirm: 'DELETE' })).statusCode, 502);
  assert.equal(await count(ctx, "select count(*)::int n from public.pending_blob_deletions where reason='account_deletion_pending'"), 1, 'we cannot know the account survived, so the key stays queued');
  assert.equal((await runRetention(ctx.db, storage, cfg, true)).blobsKeptInUse, 0, 'too young to judge');
  await age(ctx, 60);
  const r = await runRetention(ctx.db, storage, cfg, true);
  assert.equal(r.blobsRemoved, 0); assert.equal(r.blobsKeptInUse, 1); assert.equal(r.blobsStillPending, 0);
  assert.ok(storage.m.has(a.docKey), 'the live account\'s file is still stored'); assert.equal(await count(ctx, 'select count(*)::int n from public.documents where case_id=$1', a.caseId), 1);
  ctx.provider.deleteUser = real;
  const ok = await del(a.c, { password: 'correct-horse-9', confirm: 'DELETE' }); assert.equal(ok.statusCode, 200); assert.equal(storage.m.has(a.docKey), false);
  assert.equal(await count(ctx, 'select count(*)::int n from public.pending_blob_deletions'), 0, 'successful file deletion leaves no queue row behind');
  await ctx.app.close();
});

test('files that keep failing are retried daily instead of being forgotten, and are reported', async () => {
  const storage = new MemoryStorage(); const ctx = await makeApp({ storage, aiProvider: fakeAi } as any); const a = await populate(ctx, 'dur-e@example.test');
  const realDelete = storage.delete.bind(storage); storage.delete = async () => { throw new Error('storage unreachable'); };
  assert.equal(((await del(a.c, { password: 'correct-horse-9', confirm: 'DELETE' })).json() as any).filesQueuedForRetry, 1);
  await ctx.db.lite.query("update public.pending_blob_deletions set attempts = 10, last_attempt_at = now()");
  let r = await runRetention(ctx.db, storage, cfg, true);
  assert.equal(r.blobsRetried, 0, 'given up for now'); assert.equal(r.blobsStuck, 1, 'but reported');
  await ctx.db.lite.query("update public.pending_blob_deletions set last_attempt_at = now() - interval '2 days'");
  storage.delete = realDelete;
  r = await runRetention(ctx.db, storage, cfg, true);
  assert.equal(r.blobsRemoved, 1); assert.equal(r.blobsStuck, 0); assert.equal(storage.m.has(a.docKey), false);
  await ctx.app.close();
});

test('account deletion also removes file fingerprints and readings; the same file is a fresh upload afterwards; another user\'s copy is untouched', async () => {
  const GOODSCAN = JSON.stringify({ kind: 'record_of_rights', language: 'Hindi', summary: 'Synthetic.', synthetic: true, quality: { readable: true, note: '' }, fields: { village: { value: 'Testpur', confidence: 0.95 } }, facts: { note: 'x' } });
  const storage = new MemoryStorage(); const ai: AiProvider = { ...fakeAi, scan: async () => GOODSCAN };
  const ctx = await makeApp({ storage, aiProvider: ai } as any);
  const read = async (who: { c: Client; caseId: string }) => {
    const doc = ((await who.c.get(`/api/cases/${who.caseId}/documents`)).json() as any).documents[0].id as string;
    const ex = (await who.c.post(`/api/cases/${who.caseId}/documents/${doc}/extract`)).json() as any;
    await who.c.post(`/api/cases/${who.caseId}/extractions/${ex.id}/confirm`, { accept: [{ key: 'village', value: 'Testpur' }], reject: [] });
    return doc;
  };
  const a = await populate(ctx, 'fp-a@example.test'); const b = await populate(ctx, 'fp-b@example.test'); // both uploaded the same synthetic PDF
  const aDoc = await read(a); const bDoc = await read(b);
  const sha = ((await ctx.db.lite.query('select sha256 from public.documents where id=$1', [aDoc])).rows[0] as any).sha256;
  assert.equal(await count(ctx, 'select count(*)::int n from public.documents where sha256=$1', sha), 2);
  const bReadings = await count(ctx, 'select count(*)::int n from public.extraction_fields f join public.document_extractions x on x.id=f.extraction_id where x.document_id=$1', bDoc);
  assert.ok(bReadings > 0);
  assert.equal((await del(a.c, { password: 'correct-horse-9', confirm: 'DELETE' })).statusCode, 200);
  // A: fingerprint, readings and fields gone; B: untouched
  assert.equal(await count(ctx, 'select count(*)::int n from public.documents where sha256=$1 and uploaded_by=$2', sha, a.uid), 0);
  assert.equal(await count(ctx, 'select count(*)::int n from public.documents where id=$1', aDoc), 0);
  assert.equal(await count(ctx, 'select count(*)::int n from public.document_extractions where document_id=$1', aDoc), 0);
  assert.equal(await count(ctx, 'select count(*)::int n from public.extraction_fields f where not exists (select 1 from public.document_extractions x where x.id=f.extraction_id)'), 0, 'no orphaned reading fields');
  assert.equal(storage.m.has(a.docKey), false);
  assert.equal(await count(ctx, 'select count(*)::int n from public.documents where id=$1 and sha256=$2', bDoc, sha), 1);
  assert.equal(await count(ctx, 'select count(*)::int n from public.extraction_fields f join public.document_extractions x on x.id=f.extraction_id where x.document_id=$1', bDoc), bReadings);
  // A signs up again with the same email: the same file is a fresh upload (no "duplicate", no earlier reading)
  const a2 = await signup(ctx, 'fp-a@example.test');
  const c2 = ((await a2.post('/api/cases', { name: 'again', jurisdictionState: 'HR' })).json() as any).id as string;
  const up = await upload(a2, c2); assert.equal(up.statusCode, 201); assert.equal((up.json() as any).duplicate, undefined);
  assert.equal((await a2.get(`/api/cases/${c2}/documents/${(up.json() as any).id}/extraction?completed=1`)).statusCode, 404);
  await ctx.app.close();
});
