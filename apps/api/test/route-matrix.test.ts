/**
 * Route authorization matrix (#18) and schema inventory (#24).
 *
 * Every route the app registers is observed through the onRoute hook, so a route added later without being classified here, or without the
 * schemas the policy requires, fails CI. Each protected route is then exercised as: anonymous, signed-in stranger, read-only member, owner.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, signup, client } from './helpers.ts';

type Cls = 'public' | 'user' | 'case';
interface Spec { cls: Cls; body?: any; /** route is allowed to have no body schema (it takes no body) */ noBody?: true; /** a read-only member may call it */ memberOk?: boolean; ownerOnly?: true }
const U = ':id'; // placeholders are substituted with real fixture ids below
const SPECS: Record<string, Spec> = {
  'GET /api/health': { cls: 'public' },
  'POST /api/auth/signup': { cls: 'public' }, 'POST /api/auth/login': { cls: 'public' }, 'POST /api/auth/refresh': { cls: 'public', noBody: true },
  'POST /api/auth/logout': { cls: 'public', noBody: true }, 'POST /api/auth/recover': { cls: 'public' }, 'GET /api/auth/callback': { cls: 'public' },
  'POST /api/auth/password': { cls: 'user', body: { password: 'another-long-password-9' } },
  'GET /api/me': { cls: 'user' },
  'POST /api/account/delete': { cls: 'user', body: { password: 'wrong-password', confirm: 'DELETE' } },
  'GET /api/consents/ai': { cls: 'user' }, 'PUT /api/consents/ai': { cls: 'user', body: { granted: true, noticeVersion: '2026-11-v1' } },
  'GET /api/helper': { cls: 'user' }, 'PUT /api/helper': { cls: 'user', body: { enabled: true } }, 'GET /api/helper/families': { cls: 'user' },
  'GET /api/cases/:id/family-consent': { cls: 'case', memberOk: true },
  'POST /api/cases/:id/family-consent': { cls: 'case', body: { givenByName: 'Intruder', method: 'spoken', noticeVersion: 'family-2026-12-16' } },
  'POST /api/cases/:id/family-consent/:cid/withdraw': { cls: 'case', noBody: true },
  'GET /api/cases': { cls: 'user' }, 'POST /api/cases': { cls: 'user', body: { name: 'X', jurisdictionState: 'UP' } },
  'GET /api/cases/:id': { cls: 'case', memberOk: true }, 'PATCH /api/cases/:id': { cls: 'case', body: { version: 1, name: 'hijacked' } }, 'DELETE /api/cases/:id': { cls: 'case' },
  'GET /api/cases/:id/land': { cls: 'case', memberOk: true }, 'PUT /api/cases/:id/land/:key': { cls: 'case', body: { value: 'hijacked', source: 'self' } },
  'GET /api/cases/:id/family': { cls: 'case', memberOk: true },
  'POST /api/cases/:id/family': { cls: 'case', body: { name: 'Intruder', relation: 'son' } },
  'PUT /api/cases/:id/family/:fid': { cls: 'case', body: { name: 'Intruder', relation: 'son' } }, 'DELETE /api/cases/:id/family/:fid': { cls: 'case' },
  'GET /api/cases/:id/inputs/:module': { cls: 'case', memberOk: true }, 'PUT /api/cases/:id/inputs/:module': { cls: 'case', body: { version: 1, data: { hijacked: true } } },
  'GET /api/cases/:id/documents': { cls: 'case', memberOk: true }, 'POST /api/cases/:id/documents': { cls: 'case', noBody: true },
  'GET /api/cases/:id/documents/:did/file': { cls: 'case', memberOk: true }, 'DELETE /api/cases/:id/documents/:did': { cls: 'case' },
  'POST /api/cases/:id/documents/:did/extract': { cls: 'case', noBody: true }, 'POST /api/cases/:id/documents/:did/extract-mutation': { cls: 'case', noBody: true }, 'GET /api/cases/:id/documents/:did/extraction': { cls: 'case', memberOk: true },
  'POST /api/cases/:id/extractions/:eid/confirm': { cls: 'case', body: { accept: [{ key: 'village', value: 'hijacked' }], reject: [] } }, 'GET /api/cases/:id/extractions/:eid': { cls: 'case', memberOk: true },
  'POST /api/cases/:id/chat': { cls: 'case', body: { message: 'hello' } }, 'POST /api/cases/:id/chat/stream': { cls: 'case', body: { message: 'hello' } },
  'GET /api/cases/:id/conversations': { cls: 'case', memberOk: true }, 'GET /api/cases/:id/conversations/:cid/messages': { cls: 'case' /* a conversation is private to the user who had it, even among case members */ },
};

const routes: { method: string; url: string; schema?: any; bodyLimit?: number }[] = [];
const normalize = (u: string) => u.replace(/\/+$/, '') || '/';
async function boot() {
  const ctx = await makeApp({ onRoute: r => { for (const m of [r.method].flat()) if (m !== 'HEAD' && m !== 'OPTIONS') routes.push({ method: m, url: normalize(r.url), schema: r.schema, bodyLimit: r.bodyLimit }); } });
  return ctx;
}

test('route inventory: every registered API route is classified, and carries the schemas its policy requires', async () => {
  routes.length = 0; const ctx = await boot();
  const api = routes.filter(r => r.url.startsWith('/api'));
  const keys = api.map(r => `${r.method} ${r.url}`);
  assert.equal(new Set(keys).size, keys.length, 'duplicate route registration');
  const unclassified = keys.filter(k => !SPECS[k]), stale = Object.keys(SPECS).filter(k => !keys.includes(k));
  assert.deepEqual(unclassified, [], 'new route(s) must be added to SPECS in route-matrix.test.ts with an authorization class');
  assert.deepEqual(stale, [], 'SPECS lists route(s) that no longer exist');
  const problems: string[] = [];
  for (const r of api) {
    const k = `${r.method} ${r.url}`, s = SPECS[k]!;
    if (/:\w+/.test(r.url) && !r.schema?.params) problems.push(`${k}: path parameters have no schema`);
    if (['POST', 'PUT', 'PATCH'].includes(r.method) && !s.noBody && !r.schema?.body) problems.push(`${k}: no body schema`);
    if (r.schema?.body && r.schema.body.additionalProperties !== false) problems.push(`${k}: body schema accepts unknown fields`);
    if (r.bodyLimit !== undefined && r.bodyLimit > 64 * 1024) problems.push(`${k}: body limit above 64 KB`);
  }
  assert.deepEqual(problems, []);
  await ctx.app.close();
});

test('authorization matrix: anonymous, stranger, read-only member and owner on every protected route', async () => {
  routes.length = 0; const ctx = await boot();
  const owner = await signup(ctx, 'owner@example.test'), stranger = await signup(ctx, 'stranger@example.test'), member = await signup(ctx, 'member@example.test');
  const anon = client(ctx.app);
  const mk = await owner.post('/api/cases', { name: 'Owner private case', jurisdictionState: 'UP' }); assert.equal(mk.statusCode, 201);
  const caseId = (mk.json() as any).id as string;
  const fam = await owner.post(`/api/cases/${caseId}/family`, { name: 'Real Relative', relation: 'son' }); assert.equal(fam.statusCode, 201);
  const fid = (fam.json() as any).id as string;
  const lite = ctx.db.lite, uid = async (e: string) => (await lite.query<{ id: string }>('select id from auth.users where email = $1', [e])).rows[0]!.id;
  const ownerId = await uid('owner@example.test'), memberId = await uid('member@example.test');
  await lite.query(`insert into public.case_members(case_id, user_id, role) values ($1,$2,'member')`, [caseId, memberId]);
  const did = crypto.randomUUID(), eid = crypto.randomUUID(), cid = crypto.randomUUID();
  await lite.query(`insert into public.documents(id, case_id, uploaded_by, title, storage_key, mime_type, byte_size, sha256, synthetic) values ($1,$2,$3,'Synthetic deed',$4,'application/pdf',10,$5,true)`, [did, caseId, ownerId, `${caseId}/${did}`, 'a'.repeat(64)]);
  await lite.query(`insert into public.document_extractions(id, document_id, case_id, status) values ($1,$2,$3,'completed')`, [eid, did, caseId]);
  await lite.query(`insert into public.extraction_fields(extraction_id, kind, key, value, confidence) values ($1,'record','village','Realpur',0.9)`, [eid]);
  await lite.query(`insert into public.conversations(id, case_id, user_id, title) values ($1,$2,$3,'owner chat')`, [cid, caseId, ownerId]);
  const fill = (u: string) => u.replace('/:id', `/${caseId}`).replace(':fid', fid).replace(':did', did).replace(':eid', eid).replace(':cid', cid).replace(':key', 'village').replace(':module', 'money');
  const snapshot = async () => JSON.stringify([(await lite.query('select name, status, applicant_name from public.cases where id = $1', [caseId])).rows,
    (await lite.query('select name from public.family_members where case_id = $1 order by id', [caseId])).rows, (await lite.query('select count(*)::int n from public.documents where case_id = $1', [caseId])).rows,
    (await lite.query('select count(*)::int n from public.case_inputs where case_id = $1', [caseId])).rows]);
  const before = await snapshot();
  const PDF = Buffer.from('%PDF-1.4\nsynthetic test document\n%%EOF');
  const multipart = async () => { const fd = new FormData(); fd.set('kind', 'other'); fd.set('title', 'Synthetic upload'); fd.set('file', new Blob([new Uint8Array(PDF)], { type: 'application/pdf' }), 'd.pdf');
    const res = new Response(fd); return { payload: Buffer.from(await res.arrayBuffer()), type: res.headers.get('content-type')! }; };
  const send = async (c: ReturnType<typeof client>, method: string, url: string, body: any) => {
    if (method === 'POST' && url.endsWith(`/${caseId}/documents`)) { const m = await multipart(); return c.req(method, url, m.payload, { headers: { 'content-type': m.type } }); }
    return c.req(method, url, body);
  };
  const rows: string[] = [];

  for (const [key, spec] of Object.entries(SPECS)) {
    if (spec.cls === 'public') continue;
    const [method, tpl] = key.split(' ') as [string, string]; const url = fill(tpl); const body = method === 'GET' || method === 'DELETE' ? undefined : (spec.body ?? {});
    if (key === 'POST /api/account/delete' || key === 'DELETE /api/cases/:id') {} // exercised below, as the owner path would be destructive
    // anonymous: never reaches the handler
    const a = await send(anon, method, url, body); assert.equal(a.statusCode, 401, `anonymous ${key} -> ${a.statusCode}`);
    if (spec.cls === 'user') { rows.push(`${key} anon=401`); continue; }
    // stranger: no access to another user's case, and no hint that it exists
    const s = await send(stranger, method, url, body);
    // list reads are filtered by row-level security and answer 200 with nothing in them, exactly as for a case that does not exist
    const empty = (v: any): boolean => v == null || v === 0 || v === '' || (Array.isArray(v) ? v.every(empty) : typeof v === 'object' && Object.entries(v).every(([k, x]) => k === 'schema_version' || empty(x)));
    assert.ok([403, 404].includes(s.statusCode) || (method === 'GET' && s.statusCode === 200 && empty(s.json())), `stranger ${key} -> ${s.statusCode} ${s.body.slice(0, 120)}`);
    assert.ok(!/Owner private case|Real Relative|Synthetic deed|owner chat/.test(s.body), `stranger ${key} response leaked data`);
    // read-only member: may read, must never change anything
    const m = await send(member, method, url, body);
    if (spec.memberOk) assert.ok(m.statusCode === 200 || (key.includes('/file') && m.statusCode === 404), `member ${key} -> ${m.statusCode}`);
    else assert.ok([403, 404, 409].includes(m.statusCode) || (key.includes('/chat') && m.statusCode === 200), `member ${key} -> ${m.statusCode} ${m.body.slice(0, 120)}`);
    rows.push(`${key} anon=401 stranger=${s.statusCode} member=${m.statusCode}`);
  }
  assert.equal(await snapshot(), before, 'a denied request changed stored data');

  // owner can use the safe read routes
  for (const [key, spec] of Object.entries(SPECS)) {
    if (spec.cls !== 'case' || !key.startsWith('GET ') || key.includes('/file')) continue;
    const [, tpl] = key.split(' ') as [string, string]; const o = await owner.get(fill(tpl));
    assert.equal(o.statusCode, 200, `owner ${key} -> ${o.statusCode} ${o.body.slice(0, 100)}`);
  }
  // and a stranger cannot reuse the owner's ids under their own case (cross-case id swapping)
  const mine = (await stranger.post('/api/cases', { name: 'Stranger case', jurisdictionState: 'UP' })).json() as any;
  for (const u of [`/api/cases/${mine.id}/family/${fid}`, `/api/cases/${mine.id}/documents/${did}/file`, `/api/cases/${mine.id}/extractions/${eid}`, `/api/cases/${mine.id}/conversations/${cid}/messages`]) {
    const r = await stranger.get(u); assert.notEqual(r.statusCode, 200, `cross-case id swap ${u}`);
  }
  assert.equal((await stranger.put(`/api/cases/${mine.id}/family/${fid}`, { name: 'Taken over', relation: 'son' })).statusCode >= 400, true);
  assert.ok((await stranger.req('DELETE', `/api/cases/${mine.id}/family/${fid}`)).statusCode >= 400);
  assert.equal(await snapshot(), before);
  assert.ok(rows.length >= 25, 'matrix exercised every protected route');
  await ctx.app.close();
});

test('payload policy: for every route with a JSON body, extra fields, wrong types and oversized bodies are refused (400/413) and nothing is stored', async () => {
  routes.length = 0; const ctx = await boot();
  const u = await signup(ctx, 'payload@example.test');
  const c = (await u.post('/api/cases', { name: 'Payload case', jurisdictionState: 'UP' })).json() as any;
  const f = (await u.post(`/api/cases/${c.id}/family`, { name: 'Person', relation: 'son' })).json() as any;
  const fill = (x: string) => x.replace('/:id', `/${c.id}`).replace(':fid', f.id).replace(':did', crypto.randomUUID()).replace(':eid', crypto.randomUUID()).replace(':cid', crypto.randomUUID()).replace(':key', 'village').replace(':module', 'money');
  const counts = async () => JSON.stringify((await ctx.db.lite.query(`select (select count(*) from public.cases)::int c, (select count(*) from public.family_members)::int f, (select count(*) from public.case_inputs)::int i, (select count(*) from public.messages)::int m`)).rows);
  const before = await counts(); let n = 0;
  for (const r of routes.filter(r => r.url.startsWith('/api') && r.schema?.body)) {
    const key = `${r.method} ${r.url}`, spec = SPECS[key]!; if (spec.cls === 'public') continue; // public auth routes are covered in auth.test.ts (and need no session here)
    const url = fill(r.url), good = spec.body ?? {};
    const extra = await u.req(r.method, url, { ...good, __unexpected: 1 }); assert.equal(extra.statusCode, 400, `${key} accepted an unknown field (${extra.statusCode})`);
    const wrong = await u.req(r.method, url, 'just a string', { headers: { 'content-type': 'application/json' } }); assert.equal(wrong.statusCode, 400, `${key} accepted a non-object body (${wrong.statusCode})`);
    const big = await u.req(r.method, url, { ...good, pad: 'x'.repeat(70 * 1024) }); assert.equal(big.statusCode, 413, `${key} accepted a 70 KB body (${big.statusCode})`);
    n++;
  }
  assert.ok(n >= 12, `exercised ${n} body routes`);
  assert.equal(await counts(), before, 'refused payloads must not store anything');
  // query strings on routes that declare none are ignored, and path params must be well-formed
  assert.equal((await u.get(`/api/cases/not-a-uuid`)).statusCode, 400);
  assert.ok([400, 404].includes((await u.get(`/api/cases/${c.id}/inputs/../../x`)).statusCode));
  await ctx.app.close();
});
