// Runs against a REAL Postgres (set TEST_DATABASE_URL to a superuser URL of a scratch server; CI provides one). Skipped otherwise.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { openPgDatabase, assertRestrictedRole } from '../src/db/pg.ts';
import { migrate } from '../src/db/migrate.ts';

const URL_ = process.env.TEST_DATABASE_URL;
const skip = !URL_ && 'TEST_DATABASE_URL not set';
const dbName = 'gs_test_' + crypto.randomUUID().slice(0, 8);
let admin: pg.Client, apiUrl = '';
const withDb = (u: string, name: string) => { const x = new URL(u); x.pathname = '/' + name; return x.toString(); };

before(async () => {
  if (skip) return;
  admin = new pg.Client({ connectionString: URL_ }); await admin.connect();
  await admin.query(`create database ${dbName}`);
  const o = new pg.Client({ connectionString: withDb(URL_!, dbName) }); await o.connect();
  await migrate({ exec: async s => { await o.query(s); }, query: (s, p) => o.query(s, p as any[]) }, { localShim: true });
  await o.query("alter role gs_api password 'test-only-pw'"); await o.end();
  const x = new URL(withDb(URL_!, dbName)); x.username = 'gs_api'; x.password = 'test-only-pw'; apiUrl = x.toString();
});
after(async () => { if (skip) return; await admin.query(`drop database ${dbName} with (force)`); await admin.end(); });

async function mkUser(email: string) { const id = crypto.randomUUID(); const o = new pg.Client({ connectionString: withDb(URL_!, dbName) }); await o.connect(); await o.query('insert into auth.users(id,email) values ($1,$2)', [id, email]); await o.end(); return id; }

test('request role is restricted: not superuser, no BYPASSRLS, startup guard accepts it', { skip }, async () => {
  const db = openPgDatabase(apiUrl, 2);
  assert.deepEqual(await assertRestrictedRole(db, false), []);
  await db.close();
  const su = openPgDatabase(withDb(URL_!, dbName), 1);
  await assert.rejects(assertRestrictedRole(su, false), /bypass RLS/); // superuser URL is refused in production mode
  await su.close();
});

test('pool of ONE connection shared by interleaved users never leaks identity (commit, rollback, error, concurrency)', { skip }, async () => {
  const [A, B] = [await mkUser('a@x.test'), await mkUser('b@x.test')];
  const db = openPgDatabase(apiUrl, 1);
  const caseA = await db.asUser({ sub: A }, async q => (await q.query("insert into public.cases(owner_id,name,jurisdiction_state) values ($1,'secret-A','HR') returning id", [A])).rows[0]!.id);
  const names = (sub: string) => db.asUser({ sub }, async q => (await q.query('select name from public.cases')).rows.map(r => r.name));
  // fire many interleaved requests through the single connection
  const results = await Promise.all(Array.from({ length: 60 }, (_, i) => (i % 2 ? names(B) : names(A)).then(r => [i % 2 ? 'B' : 'A', r] as const)));
  for (const [who, r] of results) assert.deepEqual(r, who === 'A' ? ['secret-A'] : [], `user ${who}`);
  // rollback path and error path, then the same connection serves the other user
  await assert.rejects(db.asUser({ sub: A }, async q => { await q.query('select 1'); throw new Error('boom'); }));
  await assert.rejects(db.asUser({ sub: A }, q => q.query('select * from nonexistent_table')));
  assert.deepEqual(await names(B), []);
  // no identity or role left on the connection after the work
  const r = await db.asService(async q => (await q.query("select current_user u, nullif(current_setting('request.jwt.claim.sub', true),'') s, nullif(current_setting('request.jwt.claims', true),'') c")).rows[0]!);
  assert.deepEqual(r, { u: 'gs_api', s: null, c: null });
  await assert.rejects(db.asUser({ sub: B }, q => q.query("update public.cases set name='pwned' where id=$1 returning id", [caseA]).then(x => { if (!x.rowCount) throw new Error('no rows'); })), /no rows/);
  await db.close();
});

test('gs_api itself cannot read user data or escalate; it cannot SET ROLE to a bypassing role', { skip }, async () => {
  const db = openPgDatabase(apiUrl, 1);
  await assert.rejects(db.asService(q => q.query('select * from public.cases')));
  await assert.rejects(db.asService(q => q.query('set local role service_role')));
  await assert.rejects(db.asService(q => q.query('set local role postgres')));
  await assert.rejects(db.asService(q => q.query('truncate public.cases')));
  await db.close();
});
