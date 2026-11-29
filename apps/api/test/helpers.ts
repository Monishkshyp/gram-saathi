import crypto from 'node:crypto';
import { generateKeyPair, exportJWK, SignJWT, decodeJwt, type JSONWebKeySet, type CryptoKey } from 'jose';
import { loadConfig, type Config } from '../src/config.ts';
import { buildApp } from '../src/app.ts';
import { openPgliteDatabase, type PgliteDatabase } from '../src/db/pglite.ts';
import { MemoryStorage } from '../src/storage/storage.ts';
import { migrate } from '../src/db/migrate.ts';
import type { AuthProvider, AuthSession } from '../src/plugins/auth-provider.ts';

export const SUPA = 'https://testproj.supabase.co';
export const ORIGIN = 'http://localhost:3000';

export async function testKeys() {
  const { publicKey, privateKey } = await generateKeyPair('ES256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256', use: 'sig' };
  return { privateKey, jwks: { keys: [jwk] } as JSONWebKeySet };
}
export async function mint(key: CryptoKey, sub: string, o: { iss?: string; aud?: string; role?: string; exp?: string; email?: string } = {}) {
  return new SignJWT({ role: o.role ?? 'authenticated', email: o.email ?? `${sub.slice(0, 8)}@example.test` })
    .setProtectedHeader({ alg: 'ES256', kid: 'k1' }).setSubject(sub).setIssuer(o.iss ?? `${SUPA}/auth/v1`)
    .setAudience(o.aud ?? 'authenticated').setIssuedAt().setExpirationTime(o.exp ?? '1h').sign(key);
}

/** In-memory stand-in for Supabase Auth: users live in auth.users so the profile trigger fires, tokens are signed with a test key. */
export function fakeProvider(db: PgliteDatabase, key: CryptoKey): AuthProvider & { users: Map<string, { id: string; pw: string }>; tokens: Map<string, { email: string; type: string }> } {
  const users = new Map<string, { id: string; pw: string }>();
  /** one-time email links: token_hash -> who/what (like the token_hash in Supabase's email templates) */
  const tokens = new Map<string, { email: string; type: string }>();
  const link = (email: string, type: string) => { const t = 'th' + crypto.randomBytes(12).toString('hex'); tokens.set(t, { email, type }); return t; };
  const issue = async (id: string, email: string): Promise<AuthSession> => ({ accessToken: await mint(key, id, { email }), refreshToken: 'rt-' + id, expiresAt: Math.floor(Date.now() / 1000) + 3600 });
  return {
    users, tokens,
    async signUp(email, pw) {
      if (users.has(email)) return { session: null };
      const id = crypto.randomUUID(); users.set(email, { id, pw });
      await db.lite.query('insert into auth.users(id, email) values ($1,$2)', [id, email]);
      link(email, 'signup');
      return { session: null };
    },
    async signIn(email, pw) { const u = users.get(email); if (!u || u.pw !== pw) throw new Error('bad'); return issue(u.id, email); },
    async refresh(rt) { const id = rt.replace('rt-', ''); const e = [...users].find(([, v]) => v.id === id); if (!e) throw new Error('bad'); return issue(id, e[0]); },
    async signOut() {},
    async recover(email) { if (users.has(email)) link(email, 'recovery'); },
    async exchange(tokenHash, type) { const t = tokens.get(tokenHash); if (!t || t.type !== type) throw new Error('bad'); tokens.delete(tokenHash); return issue(users.get(t.email)!.id, t.email); }, // single use
    async deleteUser(id) { for (const [e, v] of users) if (v.id === id) users.delete(e); await db.lite.query('delete from auth.users where id = $1', [id]); },
    async updatePassword(accessToken, pw) { const sub = decodeJwt(accessToken).sub; const e = [...users].find(([, v]) => v.id === sub); if (!e) throw new Error('bad'); e[1].pw = pw; },
  };
}

/** One migrated PGlite per test process, emptied between tests. Creating/destroying many WebAssembly instances crashes V8 (Node 24.22.3) intermittently. */
let shared: Promise<PgliteDatabase> | undefined;
export async function sharedDb(): Promise<PgliteDatabase> {
  shared ??= (async () => {
    const db = await openPgliteDatabase();
    await migrate({ exec: s => db.lite.exec(s).then(() => {}), query: (s, p) => db.lite.query(s, p as any[]) }, { localShim: true });
    return db;
  })();
  const db = await shared;
  await db.lite.exec('truncate auth.users, public.rate_limits, public.audit_log, public.ai_usage restart identity cascade');
  return { ...db, close: async () => {} };
}

export async function makeApp(over: Partial<Config> & { logStream?: any; logLevel?: string; onRoute?: (r: any) => void; extend?: (app: any) => void; aiProvider?: any; storage?: any } = {}) {
  const { logStream: _ls, logLevel: _ll, onRoute: _o, extend: _e, aiProvider: _p, storage: _s, ...cfgOver } = over;
  const config = loadConfig({ env: 'test', supabaseUrl: SUPA, supabasePublishableKey: 'sb_publishable_test', publicOrigin: ORIGIN, secret: 'x'.repeat(40), trustProxyHops: 0, ...cfgOver });
  const db = await sharedDb();
  const { privateKey, jwks } = await testKeys();
  const provider = fakeProvider(db, privateKey);
  const app = await buildApp({ config, db, provider, jwks, logger: over.logStream ? undefined : false, logStream: over.logStream, logLevel: over.logLevel, onRoute: over.onRoute, extend: over.extend as any, storage: over.storage ?? new MemoryStorage(), aiProvider: over.aiProvider });
  await app.ready();
  return { app, db, provider, key: privateKey, config };
}

export type Client = ReturnType<typeof client>;
/** Cookie-jar client that mimics the browser: replays cookies, sends Origin and the CSRF header on writes. */
export function client(app: Awaited<ReturnType<typeof makeApp>>['app']) {
  const jar = new Map<string, string>();
  const absorb = (res: any) => { for (const c of [].concat(res.headers['set-cookie'] ?? [])) { const [kv] = String(c).split(';'); const i = kv!.indexOf('='); const k = kv!.slice(0, i), v = kv!.slice(i + 1); if (/Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(String(c)) || v === '') jar.delete(k); else jar.set(k, v); } };
  async function req(method: string, url: string, body?: unknown, extra: { headers?: Record<string, string>; noCsrf?: boolean; noOrigin?: boolean } = {}) {
    const headers: Record<string, string> = { ...(extra.headers ?? {}) };
    if (jar.size) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    if (!extra.noOrigin && method !== 'GET' && !headers.origin) headers.origin = ORIGIN;
    if (!extra.noCsrf && method !== 'GET' && jar.has('gs_csrf') && !headers['x-csrf-token']) headers['x-csrf-token'] = jar.get('gs_csrf')!;
    const res = await app.inject({ method: method as any, url, headers, payload: body as any });
    absorb(res); return res;
  }
  return { req, jar, get: (u: string) => req('GET', u), post: (u: string, b?: unknown, e?: any) => req('POST', u, b ?? {}, e), put: (u: string, b?: unknown, e?: any) => req('PUT', u, b, e), patch: (u: string, b?: unknown, e?: any) => req('PATCH', u, b, e), del: (u: string, e?: any) => req('DELETE', u, undefined, e) };
}
export async function signup(ctx: Awaited<ReturnType<typeof makeApp>>, email: string, password = 'correct-horse-9') {
  await ctx.provider.signUp(email, password, undefined, ''); const c = client(ctx.app);
  const r = await c.post('/api/auth/login', { email, password }); if (r.statusCode !== 200) throw new Error('login failed ' + r.body); return c;
}
