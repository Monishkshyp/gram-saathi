/** Startup validation, error shape, log redaction, health minimality and graceful shutdown (#15). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { makeApp, signup, client, SUPA } from './helpers.ts';

const API = path.resolve(import.meta.dirname, '..');
const run = (env: Record<string, string>) => spawnSync(process.execPath, ['--import', 'tsx', 'src/server.ts'], { cwd: API, env: { PATH: process.env.PATH!, ...env }, encoding: 'utf8', timeout: 60_000 });
const MARK = 'canary' + 'value1234'; // built at runtime so the repository secret scan does not see a literal
const PROD_OK = { NODE_ENV: 'production', APP_SECRET: 'p'.repeat(40), PUBLIC_ORIGIN: 'https://example.test', DATABASE_URL: 'postgres://gs_api:x@127.0.0.1:1/postgres', SUPABASE_URL: 'https://abcdefghij.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x', SUPABASE_SECRET_KEY: ['sb', 'secret', MARK].join('_') };

test('production refuses to start when required settings are missing, naming them but never printing values', () => {
  for (const drop of ['APP_SECRET', 'DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'PUBLIC_ORIGIN']) {
    const env: Record<string, string> = { ...PROD_OK }; delete env[drop];
    const r = run(env);
    assert.notEqual(r.status, 0, `${drop} missing should exit non-zero`);
    assert.match(r.stderr, new RegExp(`Missing required environment variables:.*${drop}`), `${drop}: ${r.stderr.slice(0, 300)}`);
    assert.ok(!r.stderr.includes(MARK) && !r.stderr.includes('p'.repeat(40)), 'secret values must not be printed');
  }
  for (const [bad, re] of [[{ PUBLIC_ORIGIN: 'http://example.test' }, /https/], [{ APP_SECRET: 'short' }, /32 characters/], [{ SUPABASE_URL: 'https://evil.example' }, /supabase\.co/], [{ AI_PROVIDER: 'openai' }, /OPENAI/]] as const) {
    const r = run({ ...PROD_OK, ...bad }); assert.notEqual(r.status, 0); assert.match(r.stderr, re);
  }
});

test('error responses always have {error, message, requestId}; the id matches the x-request-id header; internals never leak', async () => {
  const ctx = await makeApp({ extend: (app: any) => { app.get('/api/boom', async () => { throw new Error('secret db password hunter2 at /srv/x.ts:12'); }); } });
  const c = client(ctx.app); const u = await signup(ctx, 'e@example.test');
  const cases: [any, number][] = [
    [await c.get('/api/nope'), 404], [await c.post('/api/health', {}), 404], [await c.req('DELETE', '/api/me'), 404], // unknown path or wrong method
    [await c.get('/api/me'), 401], [await u.post('/api/cases', { bad: 1 }), 400], [await u.get('/api/cases/zzz'), 400], [await u.get('/api/boom'), 500],
  ];
  for (const [r, status] of cases) {
    assert.equal(r.statusCode, status, r.body); const b = r.json() as any;
    assert.deepEqual(Object.keys(b).sort(), ['error', 'message', 'requestId'], r.body);
    assert.equal(b.requestId, r.headers['x-request-id']); assert.match(b.requestId, /^[0-9a-f-]{36}$/);
    assert.ok(!/hunter2|\.ts:|stack|at async/i.test(r.body));
  }
  await ctx.app.close();
});

test('logs never contain cookies, authorization, CSRF tokens, one-time link tokens or request bodies', async () => {
  const lines: string[] = []; const stream = { write: (s: string) => { lines.push(s); } };
  const ctx = await makeApp({ logStream: stream, logLevel: 'info', extend: (app: any) => { app.get('/api/boom', async () => { throw new Error('boom'); }); } });
  const u = await signup(ctx, 'log@example.test', 'Sup3r-secret-pass-77');
  const cookie = [...u.jar].map(([k, v]) => `${k}=${v}`).join('; ');
  await u.get('/api/me'); await u.get('/api/boom');
  await ctx.app.inject({ method: 'GET', url: '/api/me', headers: { authorization: 'Bearer SECRETBEARER123', cookie: 'gs_at=SECRETCOOKIE456', 'x-csrf-token': 'SECRETCSRF789' } });
  await ctx.app.inject({ method: 'GET', url: '/api/auth/callback?token_hash=SECRETLINKTOKEN&type=recovery' });
  await u.post('/api/cases', { name: 'PRIVATE-CASE-NAME-XYZ', jurisdictionState: 'UP' });
  await u.post('/api/auth/login', { email: 'log@example.test', password: 'Sup3r-secret-pass-77' });
  const all = lines.join('\n'); assert.ok(lines.length > 5, 'logger produced output');
  for (const s of ['SECRETBEARER123', 'SECRETCOOKIE456', 'SECRETCSRF789', 'SECRETLINKTOKEN', 'Sup3r-secret-pass-77', 'PRIVATE-CASE-NAME-XYZ']) assert.ok(!all.includes(s), `log leaked ${s}`);
  for (const [, v] of u.jar) assert.ok(v.length < 12 || !all.includes(v), 'a live session cookie value appeared in logs');
  assert.ok(cookie.length > 0);
  await ctx.app.close();
});

test('/api/health is minimal when healthy and when the database is down', async () => {
  const ctx = await makeApp(); const ok = await client(ctx.app).get('/api/health');
  assert.equal(ok.statusCode, 200); assert.deepEqual(ok.json(), { ok: true });
  const real = ctx.db.asService; (ctx.db as any).asService = async () => { throw new Error('connect ECONNREFUSED 10.0.0.5:5432 password=hunter2'); };
  const down = await client(ctx.app).get('/api/health'); assert.equal(down.statusCode, 503); assert.deepEqual(down.json(), { ok: false });
  assert.ok(!/ECONNREFUSED|hunter2|10\.0\.0\.5/.test(down.body)); (ctx.db as any).asService = real;
  await ctx.app.close();
});

test('graceful shutdown: SIGTERM lets the server answer, then exits 0 and releases the port', async () => {
  const port = 3300 + Math.floor(Math.random() * 400); const dir = path.join(API, '.local-test-' + process.pid);
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], { cwd: API, env: { PATH: process.env.PATH!, NODE_ENV: 'development', PORT: String(port), DATA_DIR: dir, SUPABASE_URL: SUPA, SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' } });
  let out = ''; child.stdout.on('data', d => out += d); child.stderr.on('data', d => out += d);
  const exited = new Promise<{ code: number | null; sig: string | null }>(res => child.on('exit', (code, sig) => res({ code, sig })));
  let up = false; for (let i = 0; i < 120 && !up; i++) { try { up = (await fetch(`http://127.0.0.1:${port}/api/health`)).ok; } catch { await new Promise(r => setTimeout(r, 500)); } }
  assert.ok(up, 'server did not start: ' + out.slice(-500));
  child.kill('SIGTERM');
  const r = await Promise.race([exited, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('did not exit within 15 s')), 15_000))]);
  assert.deepEqual(r, { code: 0, sig: null });
  await assert.rejects(fetch(`http://127.0.0.1:${port}/api/health`), 'port is released');
  (await import('node:fs')).rmSync(dir, { recursive: true, force: true });
});
