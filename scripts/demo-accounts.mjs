// Provision / reset SYNTHETIC demo accounts on the NEW Supabase project (never the old one). Dry-run by default.
//   node --env-file=.env scripts/demo-accounts.mjs --count 3                 # dry run: prints what it WOULD do
//   node --env-file=.env scripts/demo-accounts.mjs --count 3 --apply         # creates pre-verified demo accounts (idempotent)
//   node --env-file=.env scripts/demo-accounts.mjs --reset --apply           # wipes ONLY demo accounts' cases + files, keeps the accounts
// Needs SUPABASE_URL + SUPABASE_SECRET_KEY (server key, from your .env; never printed). --reset also needs MIGRATION_DATABASE_URL.
// Passwords are random, written to .local/demo-accounts.json (git-ignored), never printed or committed.
import fs from 'node:fs'; import crypto from 'node:crypto'; import path from 'node:path';

export const ALLOWED_PROJECT_REFS = ['ijulntuscdgmtgvwtbwi']; // gram-saathi-v2 only. The old production project is deliberately absent.
export const DEMO_DOMAIN = 'demo.gramsaathi.test'; // reserved-style test domain: no real mailbox exists
export const demoEmail = (n) => `demo${String(n).padStart(2, '0')}@${DEMO_DOMAIN}`;
export const isDemoEmail = (e) => new RegExp(`^demo\\d{2}@${DEMO_DOMAIN.replace(/\./g, '\\.')}$`).test(String(e));
export function projectRef(url) { const m = /^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/.exec(String(url ?? '')); return m ? m[1] : null; }
export function assertAllowed(url) { const ref = projectRef(url); if (!ref) throw new Error('SUPABASE_URL must look like https://<20-char-ref>.supabase.co'); if (!ALLOWED_PROJECT_REFS.includes(ref)) throw new Error(`Refusing: project ${ref} is not in the allow-list (only the new gram-saathi-v2 project is allowed).`); return ref; }
// Deliberately require the direct project host, not an ambiguous proxy/pooler.
export function assertResetDatabaseUrl(connectionString, supabaseUrl) {
  const ref = assertAllowed(supabaseUrl);
  const fail = () => { throw new Error('Reset requires MIGRATION_DATABASE_URL for the direct V2 database host and postgres database; poolers and connection overrides are not supported.'); };
  if (typeof connectionString !== 'string' || !connectionString) return fail();
  let dbUrl; try { dbUrl = new URL(connectionString); } catch { return fail(); }
  if (!['postgres:', 'postgresql:'].includes(dbUrl.protocol) || dbUrl.hostname !== `db.${ref}.supabase.co` || dbUrl.pathname !== '/postgres' || (dbUrl.port && dbUrl.port !== '5432') || dbUrl.hash || [...dbUrl.searchParams.keys()].some(k => k !== 'sslmode')) return fail();
  return connectionString;
}
export function parseArgs(argv) { const a = { count: 3, apply: false, reset: false }; for (let i = 0; i < argv.length; i++) { if (argv[i] === '--apply') a.apply = true; else if (argv[i] === '--reset') a.reset = true; else if (argv[i] === '--count') a.count = Number(argv[++i]); else throw new Error(`Unknown argument ${argv[i]}`); } if (!Number.isInteger(a.count) || a.count < 1 || a.count > 20) throw new Error('--count must be an integer 1..20'); return a; }
const newPassword = () => crypto.randomBytes(18).toString('base64url') + 'aA1';

export async function provision({ url, key, count, apply, fetchImpl = fetch, store }) {
  assertAllowed(url); const out = []; const saved = store.read();
  const headers = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
  const existing = new Set();
  for (let page = 1; page <= 5; page++) { const r = await fetchImpl(`${url}/auth/v1/admin/users?page=${page}&per_page=200`, { headers }); if (!r.ok) throw new Error(`list users failed: HTTP ${r.status}`); const j = await r.json(); const us = j.users ?? []; us.forEach(u => existing.add(u.email)); if (us.length < 200) break; }
  for (let n = 1; n <= count; n++) {
    const email = demoEmail(n);
    if (existing.has(email)) { out.push({ email, action: 'exists' }); continue; }
    if (!apply) { out.push({ email, action: 'would-create' }); continue; }
    const password = newPassword();
    const r = await fetchImpl(`${url}/auth/v1/admin/users`, { method: 'POST', headers, body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { full_name: `Demo Person ${n}`, synthetic: true } }) });
    if (!r.ok) throw new Error(`create ${email} failed: HTTP ${r.status}`);
    saved[email] = password; store.write(saved); out.push({ email, action: 'created' });
  }
  return out;
}

export async function resetDemoData({ url, key, db, apply, fetchImpl = fetch }) {
  assertAllowed(url);
  const users = (await db.query("select id, email from auth.users where email ~ $1", [`^demo[0-9]{2}@${DEMO_DOMAIN.replace(/\./g, '\\.')}$`])).rows.filter(u => isDemoEmail(u.email));
  const ids = users.map(u => u.id); if (!ids.length) return { users: 0, files: 0, cases: 0 };
  const files = (await db.query('select d.storage_key from public.documents d join public.cases c on c.id=d.case_id where c.owner_id = any($1)', [ids])).rows.map(r => r.storage_key).filter(Boolean);
  const cases = (await db.query('select count(*)::int n from public.cases where owner_id = any($1)', [ids])).rows[0].n;
  if (!apply) return { users: ids.length, files: files.length, cases, dryRun: true };
  for (const k of files) { const r = await fetchImpl(`${url}/storage/v1/object/case-documents/${k.split('/').map(encodeURIComponent).join('/')}`, { method: 'DELETE', headers: { apikey: key, authorization: `Bearer ${key}` } }); if (!r.ok && r.status !== 404) throw new Error(`file delete failed: HTTP ${r.status}`); }
  await db.query('delete from public.cases where owner_id = any($1)', [ids]); // cascades to the case's rows
  return { users: ids.length, files: files.length, cases };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const a = parseArgs(process.argv.slice(2)); const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) { console.error('Set SUPABASE_URL and SUPABASE_SECRET_KEY in .env'); process.exit(2); }
  const file = path.resolve('.local/demo-accounts.json'); fs.mkdirSync(path.dirname(file), { recursive: true });
  const store = { read: () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}), write: (o) => fs.writeFileSync(file, JSON.stringify(o, null, 2), { mode: 0o600 }) };
  if (a.reset) {
    const connectionString = assertResetDatabaseUrl(process.env.MIGRATION_DATABASE_URL, url);
    const { default: pg } = await import('pg'); const c = new pg.Client({ connectionString }); await c.connect();
    try { console.log(await resetDemoData({ url, key, db: c, apply: a.apply })); } finally { await c.end(); }
  } else {
    const rows = await provision({ url, key, count: a.count, apply: a.apply, store }); console.table(rows);
    if (a.apply) console.log(`Passwords are in ${file} (git-ignored). Not printed.`); else console.log('Dry run. Add --apply to create.');
  }
}
