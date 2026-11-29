// Live check of COMPLETE account deletion on STAGING with ONE disposable synthetic account. Dry-run by default.
//   node --env-file=.env scripts/staging-deletion-check.mjs https://gram-saathi-staging.onrender.com            # prints the plan only
//   node --env-file=.env scripts/staging-deletion-check.mjs https://gram-saathi-staging.onrender.com --apply    # runs it
// Needs SUPABASE_URL + SUPABASE_SECRET_KEY in .env (never printed). Only the allow-listed new project is accepted; it creates and then deletes
// exactly one account (deltest<timestamp>@demo.gramsaathi.test) and never lists, reads or changes any other account, case or file.
// Prints the ids so the database side can be confirmed with the SQL in docs/runbooks/STAGING_RELEASE.md (section 5a).
// STATUS: written but NOT yet run against real services (needs migration 0005 on staging first, and the owner's go-ahead).
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { assertAllowed } from './demo-accounts.mjs';

const args = process.argv.slice(2), base = (args.find(a => /^https:\/\//.test(a)) ?? '').replace(/\/+$/, ''), apply = args.includes('--apply');
const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
if (!base || !url || !key) { console.error('usage: node --env-file=.env scripts/staging-deletion-check.mjs <https://staging-url> [--apply]  (needs SUPABASE_URL, SUPABASE_SECRET_KEY)'); process.exit(2); }
assertAllowed(url);
const email = `deltest${Date.now()}@demo.gramsaathi.test`, pw = crypto.randomBytes(18).toString('base64url') + 'aA1';
const admin = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
const results = []; const check = (ok, name, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  - ' + extra : ''}`); };
if (!apply) { console.log(`DRY RUN. Would create ${email} on ${url}, sign in at ${base}, add a case + family member + one synthetic PDF, try a wrong-password delete (expect nothing deleted), delete the account, then confirm sign-in, auth user and stored file are gone. Re-run with --apply.`); process.exit(0); }

const jar = new Map();
const absorb = r => { for (const c of r.headers.getSetCookie?.() ?? []) { const [kv] = c.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i), v = kv.slice(i + 1); if (/max-age=0|expires=thu, 01 jan 1970/i.test(c) || v === '') jar.delete(k); else jar.set(k, v); } };
const call = async (method, p, body, extra = {}) => {
  const headers = { origin: base, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...extra };
  if (method !== 'GET' && jar.has('gs_csrf')) headers['x-csrf-token'] = decodeURIComponent(jar.get('gs_csrf'));
  let payload = body; if (body && !(body instanceof FormData)) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(base + p, { method, headers, body: payload, signal: AbortSignal.timeout(90_000) }); absorb(r);
  const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch { /* not JSON */ } return { status: r.status, json: j };
};

let userId = null;
try {
  const created = await fetch(`${url}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password: pw, email_confirm: true, user_metadata: { synthetic: true } }) });
  if (!created.ok) throw new Error(`create user failed: HTTP ${created.status}`); userId = (await created.json()).id;
  check((await call('POST', '/api/auth/login', { email, password: pw })).status === 200, 'synthetic account signs in on staging');
  const c = (await call('POST', '/api/cases', { name: 'Deletion check case', jurisdictionState: 'UP' })).json; const caseId = c?.id; check(!!caseId, 'case created', caseId);
  check((await call('POST', `/api/cases/${caseId}/family`, { name: 'Synthetic Person', relation: 'son' })).status === 201, 'family member created');
  check((await call('PUT', `/api/cases/${caseId}/inputs/money`, { version: 0, data: { stages: [] } })).status === 200, 'module input saved');
  const fd = new FormData(); fd.set('kind', 'record_of_rights'); fd.set('title', 'Synthetic record');
  fd.set('file', new Blob([fs.readFileSync(path.resolve('test-fixtures/synthetic/01_jamabandi_clean.pdf'))], { type: 'application/pdf' }), 'synthetic.pdf');
  const up = await call('POST', `/api/cases/${caseId}/documents`, fd); const docId = up.json?.id; check(up.status === 201 && !!docId, 'synthetic document uploaded', docId);
  const objUrl = `${url}/storage/v1/object/authenticated/case-documents/${caseId}/${docId}`;
  check((await fetch(objUrl, { headers: { apikey: key } })).status === 200, 'stored file exists in the private bucket before deletion');
  console.log(`IDS userId=${userId} caseId=${caseId} documentId=${docId}`);
  const wrong = await call('POST', '/api/account/delete', { password: ['wrong', 'attempt', Date.now()].join('-'), confirm: 'DELETE' });
  check(wrong.status === 403 && (await call('GET', '/api/me')).status === 200, 'wrong password: refused, nothing deleted, still signed in');
  const del = await call('POST', '/api/account/delete', { password: pw, confirm: 'DELETE' });
  check(del.status === 200 && del.json?.deleted?.documents === 1, 'deletion succeeds and reports what was removed', JSON.stringify(del.json?.deleted) + ' queued=' + del.json?.filesQueuedForRetry);
  check((await call('GET', '/api/me')).status === 401, 'session no longer works');
  check((await call('POST', '/api/auth/login', { email, password: pw })).status === 401, 'signing in again fails');
  check((await fetch(`${url}/auth/v1/admin/users/${userId}`, { headers: admin })).status === 404, 'auth user no longer exists (admin API)');
  const gone = (await fetch(objUrl, { headers: { apikey: key } })).status; check(gone === 404 || gone === 400, 'stored file is gone from the bucket', 'HTTP ' + gone);
} catch (e) { check(false, 'unexpected error', String(e.message)); }
finally { if (userId && results.includes(false)) { const still = await fetch(`${url}/auth/v1/admin/users/${userId}`, { headers: admin }).then(r => r.status).catch(() => 0); if (still === 200) { await fetch(`${url}/auth/v1/admin/users/${userId}`, { method: 'DELETE', headers: admin }); console.log('cleanup: removed the synthetic auth user after a failed run (its cases/files may need the SQL clean-up in the runbook)'); } } }
console.log(results.every(Boolean) ? '\nALL CHECKS PASSED. Now run the SQL in docs/runbooks/STAGING_RELEASE.md section 5a with the printed ids.' : '\nSOME CHECKS FAILED.'); process.exit(results.every(Boolean) ? 0 : 1);
