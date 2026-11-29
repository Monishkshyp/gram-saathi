import { test } from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error plain .mjs script without type declarations
import { assertAllowed, demoEmail, isDemoEmail, parseArgs, provision, resetDemoData } from '../../../scripts/demo-accounts.mjs';

const NEW = 'https://ijulntuscdgmtgvwtbwi.supabase.co';
test('demo script refuses any project not on the allow-list (incl. look-alikes and the old project)', () => {
  assert.equal(assertAllowed(NEW), 'ijulntuscdgmtgvwtbwi');
  for (const bad of ['https://abcdefghijklmnopqrst.supabase.co', 'https://ijulntuscdgmtgvwtbwi.supabase.co.evil.com', 'http://ijulntuscdgmtgvwtbwi.supabase.co', '', undefined, 'https://evil.com/ijulntuscdgmtgvwtbwi.supabase.co']) assert.throws(() => assertAllowed(bad as any));
});
test('args and demo-email recognition are strict', () => {
  assert.deepEqual(parseArgs(['--count', '5', '--apply']), { count: 5, apply: true, reset: false });
  assert.throws(() => parseArgs(['--count', '0'])); assert.throws(() => parseArgs(['--count', '99'])); assert.throws(() => parseArgs(['--delete-everything']));
  assert.equal(demoEmail(3), 'demo03@demo.gramsaathi.test'); assert.ok(isDemoEmail('demo03@demo.gramsaathi.test'));
  for (const e of ['mk@gmail.com', 'demo3@demo.gramsaathi.test', 'demo03@demo.gramsaathi.test.evil.com', 'xdemo03@demo.gramsaathi.test']) assert.equal(isDemoEmail(e), false, e);
});
test('provision: dry run creates nothing; apply creates only missing demo users, is idempotent, never prints/returns passwords', async () => {
  const calls: any[] = []; const users = [{ email: 'demo01@demo.gramsaathi.test' }, { email: 'someone.real@gmail.com' }];
  const f: any = async (u: string, init: any = {}) => { calls.push({ u, m: init.method ?? 'GET', b: init.body }); if (u.includes('/admin/users?')) return { ok: true, json: async () => ({ users }) }; users.push({ email: JSON.parse(init.body).email }); return { ok: true, json: async () => ({}) }; };
  let saved: any = {}; const store = { read: () => saved, write: (o: any) => { saved = o; } };
  const dry = await provision({ url: NEW, key: 'k', count: 3, apply: false, fetchImpl: f, store }); assert.deepEqual(dry.map((r: any) => r.action), ['exists', 'would-create', 'would-create']); assert.equal(calls.filter(c => c.m === 'POST').length, 0);
  const real = await provision({ url: NEW, key: 'k', count: 3, apply: true, fetchImpl: f, store }); assert.deepEqual(real.map((r: any) => r.action), ['exists', 'created', 'created']);
  assert.ok(JSON.stringify(real).indexOf(saved['demo02@demo.gramsaathi.test']) === -1, 'passwords not in return value'); assert.ok(saved['demo02@demo.gramsaathi.test'].length >= 20);
  const body = JSON.parse(calls.find(c => c.m === 'POST').b); assert.equal(body.email_confirm, true); assert.equal(body.user_metadata.synthetic, true);
  assert.deepEqual((await provision({ url: NEW, key: 'k', count: 3, apply: true, fetchImpl: f, store })).map((r: any) => r.action), ['exists', 'exists', 'exists']);
  await assert.rejects(provision({ url: 'https://abcdefghijklmnopqrst.supabase.co', key: 'k', count: 1, apply: true, fetchImpl: f, store }));
});
test('reset: dry run reports only; apply deletes files + cases of DEMO users only (never other users)', async () => {
  const log: string[] = []; const dels: string[] = [];
  const db = { query: async (sql: string, p: any[]) => { log.push(sql.slice(0, 30));
    if (sql.includes('from auth.users')) return { rows: [{ id: 'u1', email: 'demo01@demo.gramsaathi.test' }, { id: 'u9', email: 'demo09@demo.gramsaathi.test.evil.com' }] };
    if (sql.includes('storage_key')) { assert.deepEqual(p[0], ['u1']); return { rows: [{ storage_key: 'u1/case a/doc.pdf' }] }; }
    if (sql.includes('count(*)')) return { rows: [{ n: 2 }] }; if (sql.startsWith('delete')) { assert.deepEqual(p[0], ['u1']); return { rows: [] }; } return { rows: [] }; } };
  const f: any = async (u: string, i: any) => { dels.push(`${i.method} ${u}`); return { ok: true, status: 200 }; };
  const dry = await resetDemoData({ url: NEW, key: 'k', db, apply: false, fetchImpl: f }); assert.deepEqual(dry, { users: 1, files: 1, cases: 2, dryRun: true }); assert.equal(dels.length, 0); assert.ok(!log.some(l => l.startsWith('delete')));
  const real = await resetDemoData({ url: NEW, key: 'k', db, apply: true, fetchImpl: f }); assert.deepEqual(real, { users: 1, files: 1, cases: 2 });
  assert.deepEqual(dels, [`DELETE ${NEW}/storage/v1/object/case-documents/u1/case%20a/doc.pdf`]); assert.ok(log.some(l => l.startsWith('delete')));
});
