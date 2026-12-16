/**
 * Migration and RLS verification (#16): idempotent re-run, tamper detection, exact privilege matrix, policy inventory, definer-function hygiene.
 * The expected values below are the reviewed design; a migration that changes them must change this file in the same commit.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sharedDb } from './helpers.ts';
import { migrate } from '../src/db/migrate.ts';

const q = async (db: any, sql: string, p?: unknown[]) => (await db.lite.query(sql, p)).rows as any[];

const TABLES = ['ai_usage', 'audit_log', 'case_inputs', 'case_members', 'cases', 'consents', 'conversations', 'document_extractions', 'documents', 'extraction_fields', 'family_consents', 'family_members',
  'land_record_fields', 'land_records', 'messages', 'pending_blob_deletions', 'profiles', 'rate_limits', 'schema_migrations', 'wa_seen_messages', 'wa_sessions'];
/** table -> role -> privileges. `anon` and PUBLIC have nothing anywhere. schema_migrations is not user-reachable. */
const GRANTS: Record<string, Record<string, string>> = {
  ai_usage: { authenticated: 'SELECT', gs_api: 'INSERT' }, audit_log: { gs_api: 'INSERT' },
  case_inputs: { authenticated: 'DELETE,INSERT,SELECT,UPDATE' }, case_members: { authenticated: 'SELECT' }, cases: { authenticated: 'DELETE,INSERT,SELECT,UPDATE' },
  consents: { authenticated: 'INSERT,SELECT' }, conversations: { authenticated: 'DELETE,INSERT,SELECT' }, document_extractions: { authenticated: 'DELETE,INSERT,SELECT,UPDATE' },
  documents: { authenticated: 'DELETE,INSERT,SELECT,UPDATE' }, extraction_fields: { authenticated: 'INSERT,SELECT,UPDATE' }, family_consents: { authenticated: 'INSERT,SELECT' }, family_members: { authenticated: 'DELETE,INSERT,SELECT,UPDATE' },
  land_record_fields: { authenticated: 'DELETE,INSERT,SELECT,UPDATE' }, land_records: { authenticated: 'SELECT' }, messages: { authenticated: 'INSERT,SELECT' },
  pending_blob_deletions: { gs_api: 'DELETE,INSERT,SELECT,UPDATE' }, profiles: { authenticated: 'SELECT,UPDATE' }, rate_limits: { gs_api: 'DELETE,INSERT,SELECT,UPDATE' },
  // WhatsApp chats (0010): only the API's service role, never a signed-in user
  wa_seen_messages: { gs_api: 'DELETE,INSERT,SELECT,UPDATE' }, wa_sessions: { gs_api: 'DELETE,INSERT,SELECT,UPDATE' },
};
const POLICIES: Record<string, string> = {
  ai_usage: 'INSERT,SELECT', audit_log: 'INSERT', case_inputs: 'DELETE,INSERT,SELECT,UPDATE', case_members: 'SELECT', cases: 'DELETE,INSERT,SELECT,UPDATE', consents: 'INSERT,SELECT',
  conversations: 'DELETE,INSERT,SELECT', document_extractions: 'DELETE,INSERT,SELECT,UPDATE', documents: 'DELETE,INSERT,SELECT,UPDATE', extraction_fields: 'INSERT,SELECT,UPDATE',
  family_consents: 'INSERT,SELECT,UPDATE', family_members: 'DELETE,INSERT,SELECT,UPDATE', land_record_fields: 'DELETE,INSERT,SELECT,UPDATE', land_records: 'SELECT', messages: 'INSERT,SELECT', pending_blob_deletions: 'ALL',
  profiles: 'SELECT,UPDATE', rate_limits: 'ALL', wa_seen_messages: 'ALL', wa_sessions: 'ALL',
};

test('migrations: a second run applies nothing and changes nothing; every file is recorded with its checksum', async () => {
  const db = await sharedDb(); const adapter = { exec: (s: string) => db.lite.exec(s).then(() => {}), query: (s: string, p?: unknown[]) => db.lite.query(s, p as any[]) as any };
  const files = fs.readdirSync(path.resolve(import.meta.dirname, '../../../database/migrations')).filter(f => /^\d{4}_.*\.sql$/.test(f)).sort();
  assert.deepEqual(files.map(f => f.slice(0, 4)), files.map((_, i) => String(i + 1).padStart(4, '0')), 'numbered without gaps');
  const snap = async () => JSON.stringify([await q(db, 'select name, checksum from public.schema_migrations order by name'), await q(db, `select count(*)::int n from pg_policies`), await q(db, `select count(*)::int n from information_schema.role_table_grants`)]);
  const before = await snap(); assert.deepEqual((await q(db, 'select name from public.schema_migrations order by name')).map(r => r.name), files);
  assert.deepEqual(await migrate(adapter, { localShim: true }), [], 'second run must be a no-op (shim included)');
  assert.deepEqual(await migrate(adapter, { localShim: true }), []);
  assert.equal(await snap(), before);
});

test('migrations: editing an applied migration is detected, not silently skipped', async () => {
  const db = await sharedDb(); const adapter = { exec: (s: string) => db.lite.exec(s).then(() => {}), query: (s: string, p?: unknown[]) => db.lite.query(s, p as any[]) as any };
  await db.lite.query(`update public.schema_migrations set checksum = 'tampered' where name = '0001_core.sql'`);
  try { await assert.rejects(migrate(adapter, { localShim: false }), /0001_core\.sql was modified after it was applied/); }
  finally { const sum = (await import('node:crypto')).createHash('sha256').update(fs.readFileSync(path.resolve(import.meta.dirname, '../../../database/migrations/0001_core.sql'), 'utf8')).digest('hex'); await db.lite.query(`update public.schema_migrations set checksum = $1 where name = '0001_core.sql'`, [sum]); }
});

test('schema inventory: exactly the expected tables, each with RLS enabled and forced to apply to non-owners', async () => {
  const db = await sharedDb();
  assert.deepEqual((await q(db, `select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where nspname='public' and relkind='r' order by 1`)).map(r => r.relname), TABLES);
  const noRls = (await q(db, `select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where nspname='public' and relkind='r' and not relrowsecurity`)).map(r => r.relname);
  assert.deepEqual(noRls, ['schema_migrations'].filter(t => noRls.includes(t)), 'only the migrations ledger may lack RLS, and only because no API role can touch it');
  assert.deepEqual(await q(db, `select table_name, grantee from information_schema.role_table_grants where table_name='schema_migrations' and grantee in ('anon','authenticated','gs_api','PUBLIC')`), [], 'ledger unreachable by API roles');
});

test('privileges: the full table grant matrix equals the reviewed design (no excess privilege for anon, authenticated, gs_api or PUBLIC)', async () => {
  const db = await sharedDb();
  const rows = await q(db, `select table_name, grantee, string_agg(privilege_type, ',' order by privilege_type) p from information_schema.role_table_grants
    where table_schema='public' and grantee in ('anon','authenticated','gs_api','public','PUBLIC') group by 1,2`);
  const got: Record<string, Record<string, string>> = {}; for (const r of rows) (got[r.table_name] ??= {})[r.grantee] = r.p;
  assert.deepEqual(got, GRANTS);
  // column-level and sequence-level grants would bypass the table view above
  assert.deepEqual(await q(db, `select table_name, column_name, grantee from information_schema.column_privileges where table_schema='public' and grantee in ('anon','PUBLIC','public') limit 5`), []);
  const seq = await q(db, `select object_name, grantee from information_schema.usage_privileges where object_schema='public' and grantee in ('anon','authenticated','gs_api') order by 1,2`);
  assert.deepEqual(seq, [{ object_name: 'ai_usage_id_seq', grantee: 'gs_api' }, { object_name: 'audit_log_id_seq', grantee: 'gs_api' }], 'only the API role may use the identity sequences (migration 0006)');
  assert.deepEqual((await q(db, `select has_schema_privilege('anon','public','CREATE') a, has_schema_privilege('authenticated','public','CREATE') b, has_schema_privilege('gs_api','public','CREATE') c`))[0], { a: false, b: false, c: false }, 'nobody can create objects in public');
  assert.deepEqual((await q(db, `select has_schema_privilege('anon','private','USAGE') a`))[0], { a: false });
});

test('policy inventory: the policy count and the commands covered per table equal the reviewed design', async () => {
  const db = await sharedDb();
  const rows = await q(db, `select tablename, count(*)::int n, string_agg(cmd, ',' order by cmd) c from pg_policies where schemaname='public' group by 1 order by 1`);
  assert.deepEqual(Object.fromEntries(rows.map(r => [r.tablename, r.c])), POLICIES);
  assert.equal(rows.reduce((a, r) => a + r.n, 0), 48, 'total policy count (46, plus one each for the two WhatsApp tables in 0010)');
  // every grant a user-facing role holds is matched by a policy for that command: no privilege without a policy (which would be deny-all, or worse after a refactor)
  const uncovered: string[] = [];
  for (const [t, g] of Object.entries(GRANTS)) for (const [role, privs] of Object.entries(g)) for (const p of privs.split(',')) {
    const has = await q(db, `select 1 from pg_policies where schemaname='public' and tablename=$1 and (cmd=$2 or cmd='ALL') and ($3 = any(roles) or 'public' = any(roles))`, [t, p, role]);
    if (!has.length) uncovered.push(`${role}:${p}:${t}`);
  }
  assert.deepEqual(uncovered, [], 'grants without a matching policy are dead privileges that become live if a policy is ever added carelessly');
  assert.deepEqual(await q(db, `select tablename, policyname from pg_policies where schemaname='public' and 'anon' = any(roles)`), [], 'no policy for anon');
});

test('definer functions: every SECURITY DEFINER function pins search_path; only the documented ones are callable by API roles; trigger functions cannot be invoked directly', async () => {
  const db = await sharedDb();
  const fns = await q(db, `select n.nspname||'.'||proname f, prosecdef d, proconfig c from pg_proc p join pg_namespace n on n.oid=pronamespace where nspname in ('private','public') order by 1`);
  for (const f of fns) assert.ok((f.c ?? []).some((x: string) => /^search_path=/.test(x)), `${f.f} does not pin search_path`);
  assert.deepEqual(fns.filter(f => !f.d).map(f => f.f), ['private.set_updated_at'], 'only the updated_at trigger is SECURITY INVOKER');
  const exec = await q(db, `select routine_schema||'.'||routine_name f, grantee from information_schema.routine_privileges where routine_schema in ('private','public') and grantee in ('anon','authenticated','gs_api','PUBLIC') order by 1,2`);
  assert.ok(!exec.some(e => e.grantee === 'anon' || e.grantee === 'PUBLIC'), 'anon/PUBLIC may not execute anything');
  assert.deepEqual(exec.filter(e => e.grantee === 'gs_api').map(e => e.f), ['private.erase_audit_references', 'private.purge_operational', 'private.storage_key_in_use']);
  // the two trigger functions authenticated can nominally execute fail when called directly
  for (const f of ['private.handle_new_user', 'private.add_case_owner_member']) await assert.rejects(db.lite.query(`select ${f}()`), /trigger/i, f);
  // helper functions return false/empty for a stranger and cannot be used to probe existence
  const stranger = crypto.randomUUID(); await db.lite.query('insert into auth.users(id,email) values ($1,$2)', [stranger, 'probe@x.test']);
  const r = await db.asUser({ sub: stranger }, async (c: any) => (await c.query(`select private.is_case_member($1) m, private.is_case_owner($1) o`, [crypto.randomUUID()])).rows[0]);
  assert.deepEqual(r, { m: false, o: false });
});

test('constraints: every case-scoped table cascades from cases, and updated_at triggers exist where the column is maintained', async () => {
  const db = await sharedDb();
  for (const t of ['case_members', 'land_records', 'family_members', 'documents', 'document_extractions', 'case_inputs', 'conversations']) {
    const fk = await q(db, `select confdeltype from pg_constraint where conrelid=('public.'||$1)::regclass and contype='f' and confrelid='public.cases'::regclass`, [t]);
    assert.ok(fk.length && fk.every(r => r.confdeltype === 'c'), `${t} must cascade on case delete`);
  }
  const trig = (await q(db, `select event_object_table t from information_schema.triggers where trigger_schema='public' and trigger_name like '%set_updated_at'`)).map(r => r.t).sort();
  assert.deepEqual(trig, ['cases', 'conversations', 'documents', 'family_members', 'land_records', 'profiles']);
});

test('scripts/verify-schema.sql (the read-only staging verification) passes on the fully migrated schema', async () => {
  const db = await sharedDb();
  const sql = fs.readFileSync(path.resolve(import.meta.dirname, '../../../scripts/verify-schema.sql'), 'utf8');
  const rows = await q(db, sql);
  assert.ok(rows.length >= 12, 'all checks ran');
  assert.deepEqual(rows.filter(r => r.ok !== true).map(r => `${r.name}: ${r.detail}`), []);
});
