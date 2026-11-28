#!/usr/bin/env node
// End-to-end smoke test against a RUNNING server (default http://localhost:3000) using a REAL Supabase test account.
// Credentials come from the shell environment only (never from a file, never printed):
//   TEST_EMAIL=... TEST_PASSWORD=... [TEST2_EMAIL=... TEST2_PASSWORD=...] npm run smoke
// It creates one synthetic case, exercises the API, then deletes that case. Tokens are never printed.
const base = (process.env.SMOKE_BASE ?? 'http://localhost:3000').replace(/\/$/, '');
const need = n => { const v = process.env[n]; if (!v) { console.error(`Set ${n} in your shell first (see docs/LOCAL_DEVELOPMENT.md).`); process.exit(2); } return v; };
const email = need('TEST_EMAIL'), password = need('TEST_PASSWORD');
const email2 = process.env.TEST2_EMAIL, password2 = process.env.TEST2_PASSWORD;

class Client {
  jar = new Map(); flags = {};
  async req(method, path, { json, body, headers = {} } = {}) {
    const h = { ...headers }; if (this.jar.size) h.cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
    if (method !== 'GET') { h.origin = base; if (this.jar.has('gs_csrf') && !('x-csrf-token' in h)) h['x-csrf-token'] = this.jar.get('gs_csrf'); } // never override a header the caller set on purpose
    if (json !== undefined) h['content-type'] = 'application/json';
    const res = await fetch(base + path, { method, headers: h, body: json !== undefined ? JSON.stringify(json) : body, redirect: 'manual' });
    for (const c of res.headers.getSetCookie()) { const [kv, ...attrs] = c.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i), v = kv.slice(i + 1); this.flags[k] = attrs.join(';'); if (v === '' || /max-age=0/i.test(c)) this.jar.delete(k); else this.jar.set(k, v); }
    const buf = Buffer.from(await res.arrayBuffer()); let data = null; try { data = JSON.parse(buf.toString()); } catch {}
    return { status: res.status, data, buf, headers: res.headers };
  }
}
let failed = 0; const row = (ok, name, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`); };
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('synthetic-smoke-test')]);

const a = new Client();
let r = await a.req('GET', '/api/health'); row(r.status === 200 && r.data?.ok === true, 'health');
r = await a.req('POST', '/api/auth/login', { json: { email, password: password + 'x' } }); row(r.status === 401, 'wrong password -> 401', `got ${r.status}`);
r = await a.req('GET', '/api/me'); row(r.status === 401, 'no session -> 401');
r = await a.req('POST', '/api/auth/login', { json: { email, password } }); row(r.status === 200, 'real login', `got ${r.status} ${r.data?.error ?? ''}`);
if (r.status !== 200) { console.log('\nLogin failed, so the remaining checks cannot run. Most likely: the account is not confirmed, or the password is wrong, or SUPABASE_* values in .env are wrong.'); process.exit(1); }
row(/httponly/i.test(a.flags.gs_at ?? ''), 'access cookie is HttpOnly'); row(/httponly/i.test(a.flags.gs_rt ?? '') && /path=\/api\/auth/i.test(a.flags.gs_rt ?? ''), 'refresh cookie HttpOnly + scoped to /api/auth');
row(!/eyJ/.test(JSON.stringify(r.data)), 'login response body contains no token');
r = await a.req('GET', '/api/me'); row(r.status === 200 && !!r.data?.profile?.id, '/api/me returns a profile (DB trigger created it)', `status ${r.status}`);
r = await a.req('POST', '/api/cases', { json: { name: 'Smoke test (synthetic)', jurisdictionState: 'HR' } }); row(r.status === 201, 'create case', `got ${r.status} ${r.data?.error ?? ''}`);
const id = r.data?.id; if (!id) process.exit(1);
try {
  r = await a.req('POST', '/api/cases', { json: { name: 'x', jurisdictionState: 'HR' }, headers: { 'x-csrf-token': 'forged' } }); row(r.status === 403, 'forged CSRF token refused', `got ${r.status}`);
  r = await a.req('POST', '/api/cases', { json: { name: 'x', jurisdictionState: 'HR' }, headers: { 'x-csrf-token': a.jar.get('gs_csrf') + 'x' } }); row(r.status === 403, 'tampered CSRF token refused', `got ${r.status}`);
  { const saved = a.jar.get('gs_csrf'); a.jar.delete('gs_csrf'); r = await a.req('POST', '/api/cases', { json: { name: 'x', jurisdictionState: 'HR' } }); row(r.status === 403, 'missing CSRF token refused', `got ${r.status}`); a.jar.set('gs_csrf', saved); }
  r = await a.req('PUT', `/api/cases/${id}/land/village`, { json: { value: 'Testpur', source: 'self' } }); row(r.status === 200, 'save land field');
  r = await a.req('GET', `/api/cases/${id}/land`); row(r.data?.fields?.[0]?.value === 'Testpur', 'read land field back');
  const fd = new FormData(); fd.set('kind', 'other'); fd.set('title', 'Synthetic'); fd.set('file', new Blob([PNG], { type: 'image/png' }), 's.png');
  const up = new Response(fd); r = await a.req('POST', `/api/cases/${id}/documents`, { body: Buffer.from(await up.arrayBuffer()), headers: { 'content-type': up.headers.get('content-type') } });
  row(r.status === 201, 'upload synthetic PNG', `got ${r.status} ${r.data?.error ?? ''}`);
  if (r.data?.id) { const d = await a.req('GET', `/api/cases/${id}/documents/${r.data.id}/file`); row(d.status === 200 && d.buf.equals(PNG), 'download returns identical bytes'); }
  if (email2 && password2) {
    const b = new Client(); const l = await b.req('POST', '/api/auth/login', { json: { email: email2, password: password2 } });
    if (l.status === 200) { const x = await b.req('GET', `/api/cases/${id}`); row(x.status === 404, 'SECOND real user cannot read this case', `got ${x.status}`); const y = await b.req('GET', '/api/cases'); row((y.data?.cases ?? []).every(c => c.id !== id), 'second user case list excludes it'); await b.req('POST', '/api/auth/logout'); }
    else row(false, 'second user login', `got ${l.status}`);
  } else console.log('SKIP  cross-user check (set TEST2_EMAIL / TEST2_PASSWORD to run it)');
  r = await a.req('POST', '/api/auth/refresh'); row(r.status === 200, 'session refresh');
} finally {
  r = await a.req('DELETE', `/api/cases/${id}`); row(r.status === 204, 'cleanup: delete synthetic case');
}
r = await a.req('POST', '/api/auth/logout'); row(r.status === 200, 'logout');
r = await a.req('GET', '/api/me'); row(r.status === 401, 'after logout -> 401');
console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed'); process.exit(failed ? 1 : 0);
