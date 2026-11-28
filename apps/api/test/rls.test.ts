import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openPgliteDatabase } from '../src/db/pglite.ts';
import { migrate } from '../src/db/migrate.ts';

async function fresh() {
  const db = await openPgliteDatabase();
  await migrate({ exec: s => db.lite.exec(s).then(() => {}), query: (s, p) => db.lite.query(s, p as any[]) }, { localShim: true });
  const A = crypto.randomUUID(), B = crypto.randomUUID();
  for (const [id, e] of [[A, 'a@x.test'], [B, 'b@x.test']]) await db.lite.query('insert into auth.users(id,email) values ($1,$2)', [id, e]);
  return { db, A, B };
}
const mkCase = (db: any, sub: string) => db.asUser({ sub }, async (q: any) => (await q.query("insert into public.cases(owner_id,name,jurisdiction_state) values ($1,'c','HR') returning id", [sub])).rows[0].id as string);

test('RLS: a user sees only their own rows in every table, directly in SQL', async () => {
  const { db, A, B } = await fresh(); const caseA = await mkCase(db, A);
  await db.asUser({ sub: A }, async (q: any) => { await q.query("insert into public.family_members(case_id,name,relation) values ($1,'f','r')", [caseA]); await q.query("insert into public.case_inputs(case_id,module,data) values ($1,'housing','{}')", [caseA]); });
  for (const t of ['cases', 'case_members', 'land_records', 'family_members', 'case_inputs', 'documents', 'conversations', 'messages', 'consents']) {
    const a = await db.asUser({ sub: A }, async (q: any) => (await q.query(`select count(*)::int n from public.${t}`)).rows[0].n);
    const b = await db.asUser({ sub: B }, async (q: any) => (await q.query(`select count(*)::int n from public.${t}`)).rows[0].n);
    assert.equal(b, 0, `B sees rows in ${t}`); if (['cases', 'case_members', 'land_records', 'family_members', 'case_inputs'].includes(t)) assert.ok(a >= 1, `A sees own ${t}`);
  }
  await assert.rejects(db.asUser({ sub: B }, (q: any) => q.query("insert into public.family_members(case_id,name,relation) values ($1,'evil','r')", [caseA])));
  assert.equal(await db.asUser({ sub: B }, async (q: any) => (await q.query("update public.cases set name='pwned' where id=$1", [caseA])).rowCount), 0);
  assert.equal(await db.asUser({ sub: B }, async (q: any) => (await q.query('delete from public.cases where id=$1', [caseA])).rowCount), 0);
  // B cannot create a case owned by A
  await assert.rejects(db.asUser({ sub: B }, (q: any) => q.query("insert into public.cases(owner_id,name,jurisdiction_state) values ($1,'x','HR')", [A])));
  await db.close();
});

test('RLS: audit_log and rate_limits are invisible to authenticated users; API role cannot read user data', async () => {
  const { db, A } = await fresh();
  await db.asService((q: any) => q.query("insert into public.audit_log(action) values ('t')"));
  await assert.rejects(db.asUser({ sub: A }, (q: any) => q.query('select * from public.audit_log')));
  await assert.rejects(db.asUser({ sub: A }, (q: any) => q.query('select * from public.rate_limits')));
  await assert.rejects(db.asService((q: any) => q.query('select * from public.cases'))); // service path has no access to user tables
  await db.close();
});

test('identity is transaction-local: nothing survives COMMIT or ROLLBACK on a reused connection', async () => {
  const { db, A } = await fresh();
  await db.asUser({ sub: A }, async () => {});
  await assert.rejects(db.asUser({ sub: A }, async () => { throw new Error('boom'); }), /boom/);
  // a plain service transaction right after must have no identity and no elevated role
  const r = await db.asService(async (q: any) => (await q.query("select current_user u, nullif(current_setting('request.jwt.claim.sub', true),'') s")).rows[0]);
  assert.equal(r.s, null); assert.equal(r.u, 'gs_api');
  await db.close();
});

test('privileges: authenticated/gs_api have no TRUNCATE/TRIGGER/REFERENCES; gs_api is not superuser/bypassrls', async () => {
  const { db } = await fresh();
  const bad = (await db.lite.query<any>(`select grantee, table_name, privilege_type from information_schema.role_table_grants
    where table_schema='public' and grantee in ('authenticated','gs_api','anon') and privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')`)).rows;
  assert.deepEqual(bad, []);
  const anon = (await db.lite.query<any>(`select table_name from information_schema.role_table_grants where table_schema='public' and grantee='anon'`)).rows;
  assert.deepEqual(anon, [], 'anon must have no table access');
  const role = (await db.lite.query<any>("select rolsuper, rolbypassrls, rolcanlogin from pg_roles where rolname='gs_api'")).rows[0];
  assert.equal(role.rolsuper, false); assert.equal(role.rolbypassrls, false);
  const noRls = (await db.lite.query<any>("select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity")).rows;
  assert.deepEqual(noRls, [], 'every public table must have RLS enabled');
  await db.close();
});

test('default privileges: a table created after migrations is NOT auto-granted to anon/authenticated (Supabase default must be neutralised)', async () => {
  const { db } = await fresh();
  await db.lite.exec('create table public.created_later (id int)');
  const g = (await db.lite.query<any>("select grantee, privilege_type from information_schema.role_table_grants where table_name='created_later' and grantee in ('anon','authenticated','gs_api','public')")).rows;
  assert.deepEqual(g, []);
  await db.close();
});
