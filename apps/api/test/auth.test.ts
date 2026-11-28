import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT, generateKeyPair } from 'jose';
import { makeApp, client, signup, mint, SUPA, ORIGIN } from './helpers.ts';

const cookieFlags = (res: any, name: string) => String([].concat(res.headers['set-cookie'])).split(/,(?=\s*gs_)/).find(c => c.trim().startsWith(name + '='))!;

test('login sets HttpOnly cookies, tokens never appear in the body', async () => {
  const ctx = await makeApp({ cookieSecure: true }); const email = 'a@example.test';
  await ctx.provider.signUp(email, 'correct-horse-9', undefined, '');
  const c = client(ctx.app); const r = await c.post('/api/auth/login', { email, password: 'correct-horse-9' });
  assert.equal(r.statusCode, 200);
  assert.doesNotMatch(r.body, /eyJ|rt-/);
  assert.match(cookieFlags(r, 'gs_at'), /HttpOnly/i); assert.match(cookieFlags(r, 'gs_at'), /Secure/i); assert.match(cookieFlags(r, 'gs_at'), /SameSite=Lax/i);
  assert.match(cookieFlags(r, 'gs_rt'), /Path=\/api\/auth/); assert.match(cookieFlags(r, 'gs_rt'), /HttpOnly/i);
  assert.doesNotMatch(cookieFlags(r, 'gs_csrf'), /HttpOnly/i);
  assert.equal(r.headers['cache-control'], 'no-store');
  assert.equal((await c.get('/api/me')).statusCode, 200);
  await ctx.app.close(); await ctx.db.close();
});

test('wrong password and unknown user give identical generic errors', async () => {
  const ctx = await makeApp(); await ctx.provider.signUp('a@example.test', 'correct-horse-9', undefined, '');
  const c = client(ctx.app);
  const a = await c.post('/api/auth/login', { email: 'a@example.test', password: 'wrong-password-1' });
  const b = await c.post('/api/auth/login', { email: 'nobody@example.test', password: 'wrong-password-1' });
  assert.equal(a.statusCode, 401); assert.equal(b.statusCode, 401);
  assert.deepEqual({ ...(a.json() as object), requestId: 0 }, { ...(b.json() as object), requestId: 0 });
  await ctx.app.close(); await ctx.db.close();
});

test('signup response is identical for new and existing addresses', async () => {
  const ctx = await makeApp(); const c = client(ctx.app);
  const body = { email: 'dup@example.test', password: 'correct-horse-9' };
  const r1 = await c.post('/api/auth/signup', body), r2 = await c.post('/api/auth/signup', body);
  assert.equal(r1.statusCode, 202); assert.equal(r2.statusCode, 202); assert.equal(r1.body, r2.body);
  await ctx.app.close(); await ctx.db.close();
});

test('unauthenticated, tampered, expired, wrong-issuer, wrong-audience, wrong-role and alg=none tokens are all 401', async () => {
  const ctx = await makeApp(); const sub = crypto.randomUUID();
  const other = await generateKeyPair('ES256');
  const bad: Record<string, string> = {
    none: '',
    garbage: 'not.a.jwt',
    expired: await mint(ctx.key, sub, { exp: '-1m' }),
    wrongIssuer: await mint(ctx.key, sub, { iss: 'https://evil.example/auth/v1' }),
    wrongAud: await mint(ctx.key, sub, { aud: 'anon' }),
    wrongRole: await mint(ctx.key, sub, { role: 'service_role' }),
    foreignKey: await new SignJWT({ role: 'authenticated' }).setProtectedHeader({ alg: 'ES256', kid: 'k1' }).setSubject(sub).setIssuer(`${SUPA}/auth/v1`).setAudience('authenticated').setExpirationTime('1h').sign(other.privateKey),
    algNone: Buffer.from('{"alg":"none"}').toString('base64url') + '.' + Buffer.from(JSON.stringify({ sub, role: 'authenticated', aud: 'authenticated', iss: `${SUPA}/auth/v1`, exp: 9999999999 })).toString('base64url') + '.',
    badSub: await mint(ctx.key, "x'; drop table cases;--"),
  };
  const good = await mint(ctx.key, sub); bad.tampered = good.slice(0, -4) + (good.endsWith('AAAA') ? 'BBBB' : 'AAAA');
  for (const [name, t] of Object.entries(bad)) {
    const r = await ctx.app.inject({ method: 'GET', url: '/api/me', headers: t ? { cookie: `gs_at=${t}` } : {} });
    assert.equal(r.statusCode, 401, name);
  }
  await ctx.app.close(); await ctx.db.close();
});

test('state-changing requests need Origin and CSRF token', async () => {
  const ctx = await makeApp(); const c = await signup(ctx, 'a@example.test');
  const body = { name: 'My case', jurisdictionState: 'HR' };
  assert.equal((await c.post('/api/cases', body, { noCsrf: true })).statusCode, 403);
  assert.equal((await c.post('/api/cases', body, { headers: { 'x-csrf-token': 'forged.value' } })).statusCode, 403);
  assert.equal((await c.post('/api/cases', body, { noOrigin: true })).statusCode, 403);
  assert.equal((await c.post('/api/cases', body, { headers: { origin: 'https://evil.example' } })).statusCode, 403);
  // a valid CSRF token minted for another user must not work
  const c2 = await signup(ctx, 'b@example.test');
  assert.equal((await c.post('/api/cases', body, { headers: { 'x-csrf-token': c2.jar.get('gs_csrf')! } })).statusCode, 403);
  assert.equal((await c.post('/api/cases', body)).statusCode, 201);
  await ctx.app.close(); await ctx.db.close();
});

test('logout clears cookies; refresh works from refresh cookie only', async () => {
  const ctx = await makeApp(); const c = await signup(ctx, 'a@example.test');
  assert.equal((await c.post('/api/auth/refresh')).statusCode, 200);
  assert.equal((await c.post('/api/auth/logout')).statusCode, 200);
  assert.equal(c.jar.has('gs_at'), false);
  assert.equal((await c.get('/api/me')).statusCode, 401);
  await ctx.app.close(); await ctx.db.close();
});

test('auth endpoints are rate limited (429 + Retry-After)', async () => {
  const ctx = await makeApp(); const c = client(ctx.app); let last = 0;
  for (let i = 0; i < 12; i++) last = (await c.post('/api/auth/login', { email: 'a@example.test', password: 'x' + i })).statusCode;
  assert.equal(last, 429);
  const r = await c.post('/api/auth/login', { email: 'a@example.test', password: 'x' });
  assert.ok(r.headers['retry-after']);
  await ctx.app.close(); await ctx.db.close();
});

test('X-Forwarded-For is ignored with 0 trusted hops and honoured (one hop only) with 1', async () => {
  for (const [hops, xff, want] of [[0, '6.6.6.6', '10.0.0.5'], [1, '6.6.6.6', '6.6.6.6'], [1, '1.1.1.1, 6.6.6.6', '6.6.6.6']] as const) {
    const ctx = await makeApp({ trustProxyHops: hops, extend: (a: any) => a.get('/__ip', async (r: any) => ({ ip: r.ip })) });
    const r = await ctx.app.inject({ method: 'GET', url: '/__ip', headers: { 'x-forwarded-for': xff }, remoteAddress: '10.0.0.5' });
    assert.equal(r.json().ip, want, `hops=${hops} xff=${xff}`);
    await ctx.app.close(); await ctx.db.close();
  }
});

test('validation: unknown fields, wrong types and oversize bodies are rejected without leaking internals', async () => {
  const ctx = await makeApp(); const c = await signup(ctx, 'a@example.test');
  for (const b of [{ name: 'x', jurisdictionState: 'HR', isAdmin: true }, { name: '', jurisdictionState: 'HR' }, { name: 'x', jurisdictionState: 'hr' }, { name: 5, jurisdictionState: 'HR' }]) {
    const r = await c.post('/api/cases', b); assert.equal(r.statusCode, 400); assert.doesNotMatch(r.body, /schema|ajv|must have/i);
  }
  const big = await c.post('/api/cases', { name: 'x'.repeat(2_000_000), jurisdictionState: 'HR' }); assert.equal(big.statusCode, 413);
  assert.equal((await c.get('/api/cases/not-a-uuid')).statusCode, 400);
  await ctx.app.close(); await ctx.db.close();
});

test('security headers present; unknown API route is JSON 404', async () => {
  const ctx = await makeApp(); const r = await ctx.app.inject({ method: 'GET', url: '/api/health' });
  assert.match(String(r.headers['content-security-policy']), /default-src 'self'/); assert.equal(r.headers['x-content-type-options'], 'nosniff');
  assert.equal(r.headers['x-powered-by'], undefined);
  const n = await ctx.app.inject({ method: 'GET', url: '/api/nope' }); assert.equal(n.statusCode, 404); assert.equal(n.json().error, 'not_found');
  void ORIGIN; await ctx.app.close(); await ctx.db.close();
});

test('regression: forged/tampered/missing CSRF header is refused even though a valid csrf COOKIE and session are present, and the helper really sends what it is told', async () => {
  const seen: Array<string | undefined> = [];
  const ctx = await makeApp({ extend: (a: any) => a.addHook('onRequest', async (r: any) => { if (r.method === 'POST' && r.url === '/api/cases') seen.push(r.headers['x-csrf-token']); }) });
  const c = await signup(ctx, 'a@example.test'); const good = c.jar.get('gs_csrf')!; const body = { name: 'n', jurisdictionState: 'HR' };
  const forged = await c.post('/api/cases', body, { headers: { 'x-csrf-token': 'forged' } });
  const tampered = await c.post('/api/cases', body, { headers: { 'x-csrf-token': good + 'x' } });
  const missing = await c.post('/api/cases', body, { noCsrf: true });
  assert.deepEqual(seen, ['forged', good + 'x', undefined], 'helper must transmit the deliberate header unchanged (guards against the helper masking this test)');
  assert.deepEqual([forged.statusCode, tampered.statusCode, missing.statusCode], [403, 403, 403]);
  assert.equal(((await c.get('/api/cases')).json() as any).cases.length, 0, 'no case was created by the refused requests');
  assert.equal((await c.post('/api/cases', body)).statusCode, 201);
  await ctx.app.close(); await ctx.db.close();
});

test('with a web build present the server boots (single not-found handler), serves the SPA for page paths and JSON 404 for /api', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-web-')); fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>spa</title>');
  const ctx = await makeApp({ webDist: dir } as any);
  const home = await ctx.app.inject({ method: 'GET', url: '/' }); assert.equal(home.statusCode, 200); assert.match(home.body, /spa/);
  const deep = await ctx.app.inject({ method: 'GET', url: '/some/page' }); assert.equal(deep.statusCode, 200); assert.match(deep.body, /spa/);
  const api = await ctx.app.inject({ method: 'GET', url: '/api/nope' }); assert.equal(api.statusCode, 404); assert.equal(api.json().error, 'not_found');
  assert.match(String(home.headers['content-security-policy']), /object-src blob:/); assert.match(String(home.headers['content-security-policy']), /frame-src 'self' blob:/);
  await ctx.app.close(); await ctx.db.close(); fs.rmSync(dir, { recursive: true });
});

test('recovery journey: email link -> /auth/reset with a session -> new password works, old does not, link is single use', async () => {
  const ctx = await makeApp(); const email = 'rec@example.test';
  await ctx.provider.signUp(email, 'old-password-123', undefined, '');
  const c = client(ctx.app);
  assert.equal((await c.post('/api/auth/recover', { email })).statusCode, 202);
  const [th] = [...ctx.provider.tokens].find(([, v]) => v.type === 'recovery')!;
  const cb = await c.get(`/api/auth/callback?token_hash=${th}&type=recovery`);
  assert.equal(cb.statusCode, 303); assert.equal(cb.headers.location, '/auth/reset');
  assert.equal((await c.post('/api/auth/password', { password: 'brand-new-pass-1' })).statusCode, 200);
  assert.equal((await client(ctx.app).post('/api/auth/login', { email, password: 'old-password-123' })).statusCode, 401);
  assert.equal((await client(ctx.app).post('/api/auth/login', { email, password: 'brand-new-pass-1' })).statusCode, 200);
  const again = await client(ctx.app).get(`/api/auth/callback?token_hash=${th}&type=recovery`);
  assert.equal(again.headers.location, '/auth/invalid');
});

test('verification link lands on /auth/verified; bad link on /auth/invalid; unknown email recover is still 202', async () => {
  const ctx = await makeApp(); const email = 'ver@example.test';
  await ctx.provider.signUp(email, 'some-password-12', undefined, '');
  const [th] = [...ctx.provider.tokens].find(([, v]) => v.type === 'signup')!;
  const c = client(ctx.app);
  assert.equal((await c.get(`/api/auth/callback?token_hash=${th}&type=signup`)).headers.location, '/auth/verified');
  assert.equal((await client(ctx.app).get('/api/auth/callback?token_hash=doesnotexist1&type=signup')).headers.location, '/auth/invalid');
  assert.equal((await client(ctx.app).post('/api/auth/recover', { email: 'nobody@example.test' })).statusCode, 202);
});
