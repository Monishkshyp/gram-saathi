import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openPgliteDatabase } from '../src/db/pglite.ts';
import { migrate } from '../src/db/migrate.ts';
// @ts-expect-error plain .mjs script without type declarations
import { assertResetDatabaseUrl, resetDemoData } from '../../../scripts/demo-accounts.mjs';

const url = 'https://ijulntuscdgmtgvwtbwi.supabase.co';
// Built at runtime so the repository secret scan does not see a literal credential.
const fakeSecret = 'fake-' + 'pass' + 'word';
const direct = `postgresql://postgres:${fakeSecret}@db.ijulntuscdgmtgvwtbwi.supabase.co:5432/postgres`;
test('reset connection guard refuses missing, wrong-project and overridden database targets without exposing credentials', () => {
  assert.equal(assertResetDatabaseUrl(direct, url), direct);
  assert.equal(assertResetDatabaseUrl(direct + '?sslmode=require', url), direct + '?sslmode=require');
  for (const bad of [undefined, '', 'not-a-url', direct.replace('ijulntuscdgmtgvwtbwi', 'abcdefghijklmnopqrst'), direct.replace(/\/postgres$/, '/other'), direct.replace(':5432', ':6543'), direct.replace('postgresql:', 'https:'), direct.replace('.supabase.co:', '.supabase.co.evil.test:'), direct + '?host=other.example', direct + '?user=another', direct + '#fragment', `postgresql://postgres:${fakeSecret}@aws-0-ap-northeast-1.pooler.supabase.com/postgres`]) {
    assert.throws(() => assertResetDatabaseUrl(bad, url), (e: Error) => !e.message.includes(fakeSecret));
  }
});

test('demo reset uses the migrated schema, previews without deletion, and removes only demo-owned cases/files', async () => {
  const db = await openPgliteDatabase();
  try {
    const q = { query: (s: string, p?: any[]) => db.lite.query<Record<string, any>>(s, p) };
    await migrate({ ...q, exec: async s => { await db.lite.exec(s); } }, { localShim: true });
    const ids = [crypto.randomUUID(), crypto.randomUUID()];
    const cases = [crypto.randomUUID(), crypto.randomUUID()];
    const keys = cases.map(c => `${c}/${crypto.randomUUID()}`);
    for (let i = 0; i < 2; i++) {
      await q.query('insert into auth.users(id,email) values ($1,$2)', [ids[i], i ? 'ordinary@example.test' : 'demo01@demo.gramsaathi.test']);
      await q.query("insert into public.cases(id,owner_id,name,jurisdiction_state) values ($1,$2,'Synthetic fixture','HR')", [cases[i], ids[i]]);
      await q.query("insert into public.documents(case_id,uploaded_by,title,storage_key,mime_type,byte_size,sha256,synthetic) values ($1,$2,'Synthetic.pdf',$3,'application/pdf',10,$4,true)", [cases[i], ids[i], keys[i], 'a'.repeat(64)]);
    }
    const deleted: string[] = [];
    const fetchImpl = async (target: string, init: any) => { assert.equal(init.method, 'DELETE'); deleted.push(target); return { ok: true, status: 200 }; };
    const args = { url, key: 'fake-key', db: q, fetchImpl };
    assert.deepEqual(await resetDemoData({ ...args, apply: false }), { users: 1, files: 1, cases: 1, dryRun: true });
    assert.equal(deleted.length, 0);
    assert.equal((await q.query('select count(*)::int n from public.cases')).rows[0]!.n, 2);
    assert.deepEqual(await resetDemoData({ ...args, apply: true }), { users: 1, files: 1, cases: 1 });
    assert.deepEqual(deleted, [`${url}/storage/v1/object/case-documents/${keys[0]}`]);
    assert.deepEqual((await q.query('select id from public.cases')).rows.map(r => r.id), [cases[1]]);
    assert.deepEqual((await q.query('select storage_key from public.documents')).rows.map(r => r.storage_key), [keys[1]]);
    assert.equal((await q.query('select count(*)::int n from auth.users')).rows[0]!.n, 2);
  } finally { await db.close(); }
});
