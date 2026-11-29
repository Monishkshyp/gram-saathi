import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeJwt } from 'jose';
import { makeApp, signup, mint, client } from './helpers.ts';
import { AppError } from '../src/errors.ts';

type Ctx = Awaited<ReturnType<typeof makeApp>>;
const COOKIES = ['gs_at', 'gs_rt', 'gs_csrf', 'gs_session_exp'];
const allCleared = (c: { jar: Map<string, string> }) => COOKIES.every(n => !c.jar.has(n));

/** Behaves like Supabase for the parts that matter here: global sign-out needs a VALID access token and then kills every refresh token of that user. */
function supabaseLike(ctx: Ctx) {
  const dead = new Set<string>(); const calls = { signOut: 0, refresh: 0 };
  const refresh = ctx.provider.refresh.bind(ctx.provider);
  const sub = (rt: string) => rt.replace('rt-', '');
  ctx.provider.refresh = async rt => { calls.refresh++; if (dead.has(sub(rt))) throw new AppError(400, 'refresh_token_not_found', 'Invalid Refresh Token'); return refresh(rt); };
  ctx.provider.signOut = async at => {
    calls.signOut++;
    const p = decodeJwt(at); if (!p.exp || p.exp * 1000 < Date.now()) throw new AppError(401, 'bad_jwt', 'invalid JWT');
    dead.add(String(p.sub));
  };
  return { dead, calls, isRevoked: (email: string) => dead.has(ctx.provider.users.get(email)!.id) };
}
const expire = async (ctx: Ctx, c: ReturnType<typeof client>, email: string) => c.jar.set('gs_at', await mint(ctx.key, ctx.provider.users.get(email)!.id, { exp: '-1m' }));
const run = async (fn: (ctx: Ctx) => Promise<void>, over: Parameters<typeof makeApp>[0] = {}) => { const ctx = await makeApp(over); try { await fn(ctx); } finally { await ctx.app.close(); await ctx.db.close(); } };

test('logout after the access token expired still revokes the session at the provider', () => run(async ctx => {
  const p = supabaseLike(ctx);
  const c = await signup(ctx, 'lo-expired@example.test');
  await expire(ctx, c, 'lo-expired@example.test');
  const r = await c.post('/api/auth/logout');
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.json(), { ok: true, localCleared: true, revoked: true });
  assert.equal(p.isRevoked('lo-expired@example.test'), true, 'the refresh token must be dead at the provider');
  assert.ok(allCleared(c));
}));

test('logout with a valid access token revokes and reports it', () => run(async ctx => {
  const p = supabaseLike(ctx);
  const c = await signup(ctx, 'lo-valid@example.test');
  const r = await c.post('/api/auth/logout');
  assert.deepEqual(r.json(), { ok: true, localCleared: true, revoked: true });
  assert.equal(p.isRevoked('lo-valid@example.test'), true);
}));

test('a provider outage is reported as revoked:false, cookies are still cleared, and nothing secret is logged', async () => {
  const lines: string[] = [];
  const logStream = { write: (s: string) => { lines.push(s); } };
  await run(async ctx => {
    supabaseLike(ctx);
    const c = await signup(ctx, 'lo-outage@example.test');
    const at = c.jar.get('gs_at')!, rt = c.jar.get('gs_rt')!;
    ctx.provider.signOut = async () => { throw new AppError(502, 'auth_unavailable', 'down'); };
    const r = await c.post('/api/auth/logout');
    assert.equal(r.statusCode, 200);
    assert.deepEqual(r.json(), { ok: true, localCleared: true, revoked: false });
    assert.ok(allCleared(c));
    const text = lines.join('');
    assert.match(text, /provider revocation failed/);
    assert.ok(!text.includes(at) && !text.includes(rt));
  }, { logStream, logLevel: 'warn' });
});

test('expired access token and unreachable provider: revoked:false; refresh token already rejected: nothing left to revoke', () => run(async ctx => {
  const p = supabaseLike(ctx);
  const a = await signup(ctx, 'lo-down@example.test'); await expire(ctx, a, 'lo-down@example.test');
  const refresh = ctx.provider.refresh; ctx.provider.refresh = async () => { throw new AppError(502, 'auth_unavailable', 'down'); };
  assert.equal((await a.post('/api/auth/logout')).json().revoked, false);
  assert.ok(allCleared(a));
  ctx.provider.refresh = refresh;
  const b = await signup(ctx, 'lo-dead@example.test'); await expire(ctx, b, 'lo-dead@example.test');
  p.dead.add(ctx.provider.users.get('lo-dead@example.test')!.id);
  const r = await b.post('/api/auth/logout');
  assert.equal(r.json().revoked, true);
  assert.ok(allCleared(b));
}));

test('logout without the refresh cookie still clears the HttpOnly access cookie', () => run(async ctx => {
  const p = supabaseLike(ctx);
  const c = await signup(ctx, 'lo-nort@example.test');
  c.jar.delete('gs_rt');
  const r = await c.post('/api/auth/logout');
  assert.equal(r.statusCode, 200);
  assert.equal(r.json().revoked, true);
  assert.equal(p.isRevoked('lo-nort@example.test'), true);
  assert.ok(allCleared(c));
  const forged = client(ctx.app); forged.jar.set('gs_csrf', 'x.y.z.w'); forged.jar.set('gs_at', 'junk');
  assert.equal((await forged.post('/api/auth/logout')).statusCode, 403, 'an unsigned proof is still refused');
}));

test('logout of a signed-out browser is a harmless success', () => run(async ctx => {
  const p = supabaseLike(ctx);
  const c = await signup(ctx, 'lo-twice@example.test');
  const csrf = c.jar.get('gs_csrf')!;
  await c.post('/api/auth/logout');
  const again = await c.post('/api/auth/logout', {}, { headers: { 'x-csrf-token': csrf }, noCsrf: true });
  assert.ok([200, 403].includes(again.statusCode));
  assert.equal(p.calls.signOut, 1);
}));

test('a rate-limited logout still clears the browser and says it was not revoked; other sessions behind the same address are unaffected', () => run(async ctx => {
  const p = supabaseLike(ctx);
  const noisy = await signup(ctx, 'lo-noisy@example.test');
  const csrf = noisy.jar.get('gs_csrf')!, rt = noisy.jar.get('gs_rt')!, at = noisy.jar.get('gs_at')!;
  for (let i = 0; i < 20; i++) {
    noisy.jar.set('gs_csrf', csrf); noisy.jar.set('gs_rt', rt); noisy.jar.set('gs_at', at);
    assert.equal((await noisy.post('/api/auth/logout')).statusCode, 200);
  }
  const before = p.calls.signOut;
  noisy.jar.set('gs_csrf', csrf); noisy.jar.set('gs_rt', rt); noisy.jar.set('gs_at', at);
  const r = await noisy.post('/api/auth/logout');
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.json(), { ok: true, localCleared: true, revoked: false, limited: true });
  assert.equal(p.calls.signOut, before, 'no provider call once limited');
  assert.ok(allCleared(noisy));
  const other = await signup(ctx, 'lo-neighbour@example.test');
  assert.deepEqual((await other.post('/api/auth/logout')).json(), { ok: true, localCleared: true, revoked: true });
}));

test('renewal is not charged to the sign-in budget, and one noisy session cannot starve another behind the same address', () => run(async ctx => {
  supabaseLike(ctx);
  const c = await signup(ctx, 'lo-refresh@example.test');
  const bad = client(ctx.app);
  for (let i = 0; i < 31; i++) await bad.post('/api/auth/login', { email: 'nobody@example.test', password: 'wrong-password-1' });
  assert.equal((await bad.post('/api/auth/login', { email: 'nobody@example.test', password: 'wrong-password-1' })).statusCode, 429, 'the sign-in budget is exhausted for this address');
  assert.equal((await c.post('/api/auth/refresh')).statusCode, 200, 'renewal still works');
}));

test('logout CSRF failures never reach the provider', () => run(async ctx => {
  const p = supabaseLike(ctx);
  const a = await signup(ctx, 'lo-csrf-a@example.test'); const b = await signup(ctx, 'lo-csrf-b@example.test');
  a.jar.set('gs_csrf', b.jar.get('gs_csrf')!);
  assert.equal((await a.post('/api/auth/logout')).statusCode, 403);
  assert.equal((await a.post('/api/auth/logout', {}, { noCsrf: true })).statusCode, 403);
  assert.equal(p.calls.signOut + p.calls.refresh, 0);
}));
