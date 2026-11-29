import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { makeApp, signup, mint } from './helpers.ts';

test('refresh/logout reject absent, forged and other-session CSRF before calling the provider', async () => {
  const ctx = await makeApp();
  try {
    const a = await signup(ctx, 'csrf-a@example.test');
    const b = await signup(ctx, 'csrf-b@example.test');
    const originalRefresh = ctx.provider.refresh.bind(ctx.provider);
    let calls = 0;
    ctx.provider.refresh = async rt => { calls++; return originalRefresh(rt); };
    ctx.provider.signOut = async () => { calls++; };
    for (const path of ['/api/auth/refresh', '/api/auth/logout']) {
      assert.equal((await a.post(path, {}, { noCsrf: true })).statusCode, 403);
      assert.equal((await a.post(path, {}, { headers: { 'x-csrf-token': 'forged' } })).statusCode, 403);
      const saved = a.jar.get('gs_csrf')!;
      a.jar.set('gs_csrf', b.jar.get('gs_csrf')!);
      assert.equal((await a.post(path)).statusCode, 403, 'signed proof from another refresh session');
      a.jar.set('gs_csrf', saved);
      assert.equal((await a.post(path, {}, { headers: { origin: 'https://evil.example' } })).statusCode, 403);
    }
    assert.equal(calls, 0);
    assert.equal((await a.get('/api/me')).statusCode, 200);
  } finally { await ctx.app.close(); await ctx.db.close(); }
});

test('refresh works without a valid access JWT, publishes only expiry metadata, and clears it on logout', async () => {
  const ctx = await makeApp();
  try {
    const c = await signup(ctx, 'expired-session@example.test');
    const user = ctx.provider.users.get('expired-session@example.test')!;
    c.jar.set('gs_at', await mint(ctx.key, user.id, { exp: '-1m' }));
    assert.equal((await c.get('/api/me')).statusCode, 401);
    const renewed = await c.post('/api/auth/refresh');
    assert.equal(renewed.statusCode, 200);
    assert.ok(Number(c.jar.get('gs_session_exp')) > Date.now() / 1000);
    assert.doesNotMatch(renewed.body, /access_token|refresh_token|eyJ/);
    assert.equal((await c.get('/api/me')).statusCode, 200);
    c.jar.delete('gs_at');
    assert.equal((await c.post('/api/auth/refresh')).statusCode, 200, 'refresh cookie alone plus valid CSRF proof is sufficient');
    assert.equal((await c.post('/api/auth/logout')).statusCode, 200);
    for (const name of ['gs_at', 'gs_rt', 'gs_csrf', 'gs_session_exp']) assert.equal(c.jar.has(name), false, name);
  } finally { await ctx.app.close(); await ctx.db.close(); }
});

test('an existing valid session can upgrade its legacy CSRF cookie through refresh', async () => {
  const ctx = await makeApp();
  try {
    const c = await signup(ctx, 'legacy-session@example.test');
    const user = ctx.provider.users.get('legacy-session@example.test')!;
    const nonce = 'legacy-nonce';
    const mac = crypto.createHmac('sha256', ctx.config.secret).update(`csrf\0${user.id}\0${nonce}`).digest('base64url');
    c.jar.set('gs_csrf', `${nonce}.${mac}`);
    assert.equal((await c.post('/api/auth/refresh')).statusCode, 200);
    assert.equal(c.jar.get('gs_csrf')!.split('.').length, 4);
    assert.equal((await c.post('/api/auth/logout')).statusCode, 200);
  } finally { await ctx.app.close(); await ctx.db.close(); }
});

test('logout traffic is rate limited independently and does not exhaust the signup/login budget', async () => {
  const ctx = await makeApp();
  try {
    const c = await signup(ctx, 'logout-budget@example.test');
    const headers = { origin: ctx.config.publicOrigin, cookie: [...c.jar].map(([k, v]) => `${k}=${v}`).join('; '), 'x-csrf-token': c.jar.get('gs_csrf')! };
    // The mock provider does not revoke sessions: repeat the same signed fixture to exercise the limiter.
    for (let n = 0; n < 20; n++) assert.equal((await ctx.app.inject({ method: 'POST', url: '/api/auth/logout', headers, payload: {} })).statusCode, 200);
    const limited = await ctx.app.inject({ method: 'POST', url: '/api/auth/logout', headers, payload: {} });
    assert.equal(limited.statusCode, 200, 'a limited logout still signs this browser out locally');
    assert.deepEqual(limited.json(), { ok: true, localCleared: true, revoked: false, limited: true });
    assert.match(String(limited.headers['set-cookie']), /gs_at=;/);
    const fresh = await ctx.app.inject({ method: 'POST', url: '/api/auth/signup', headers: { origin: ctx.config.publicOrigin }, payload: { email: 'fresh-budget@example.test', password: 'synthetic-password-123' } });
    assert.equal(fresh.statusCode, 202);
  } finally { await ctx.app.close(); await ctx.db.close(); }
});
