import crypto from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { createRemoteJWKSet, createLocalJWKSet, jwtVerify, type JSONWebKeySet } from 'jose';
import type { Config } from '../config.ts';
import { forbidden, unauthorized } from '../errors.ts';
import type { AuthProvider, AuthSession } from './auth-provider.ts';
import { UUID_RE } from '../db/types.ts';

export const AT = 'gs_at', RT = 'gs_rt', CSRF = 'gs_csrf', EXP = 'gs_session_exp';
export interface AuthUser { id: string; email?: string }
declare module 'fastify' { interface FastifyRequest { user?: AuthUser } }

export interface SessionOptions { config: Config; provider: AuthProvider; jwks?: JSONWebKeySet }

export function createSession(opts: SessionOptions) {
  const { config } = opts;
  const issuer = config.supabaseUrl ? `${config.supabaseUrl}/auth/v1` : 'http://localhost/auth/v1';
  const keys = opts.jwks ? createLocalJWKSet(opts.jwks)
    : createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`), { cooldownDuration: 30_000, cacheMaxAge: 600_000 });

  // Accounts erased by this process: their (still unexpired) tokens are refused immediately. Memory only; the data is gone either way, so another instance at worst answers with an error until the token expires.
  const revoked = new Map<string, number>();
  const revoke = (sub: string) => { const now = Date.now(); for (const [k, t] of revoked) if (t < now) revoked.delete(k); revoked.set(sub, now + 2 * 60 * 60 * 1000); };
  async function verify(token: string): Promise<AuthUser | null> {
    try {
      const { payload } = await jwtVerify(token, keys, { issuer, audience: 'authenticated', algorithms: ['ES256', 'RS256'], clockTolerance: 5 });
      if (typeof payload.sub !== 'string' || !UUID_RE.test(payload.sub) || payload.role !== 'authenticated') return null;
      if (revoked.has(payload.sub)) return null;
      return { id: payload.sub, email: typeof payload.email === 'string' ? payload.email : undefined };
    } catch { return null; }
  }
  const csrfFor = (sub: string, nonce: string) => crypto.createHmac('sha256', config.secret).update(`csrf\0${sub}\0${nonce}`).digest('base64url');
  const refreshDigest = (rt: string) => crypto.createHash('sha256').update(rt).digest('base64url');
  const newCsrf = (sub: string, rt: string) => {
    const body = `${sub}.${crypto.randomBytes(16).toString('base64url')}.${refreshDigest(rt)}`;
    return `${body}.${csrfFor('session-v2', body)}`;
  };
  function csrfSubject(token: string | undefined): string | null {
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 4 || !UUID_RE.test(parts[0]!)) return null;
    const body = parts.slice(0, 3).join('.');
    const want = Buffer.from(csrfFor('session-v2', body)), got = Buffer.from(parts[3]!);
    return want.length === got.length && crypto.timingSafeEqual(want, got) ? parts[0]! : null;
  }
  function csrfValid(sub: string, token: string | undefined): boolean {
    if (csrfSubject(token) === sub) return true;
    // Existing sessions retain write access until renewed or signed in again.
    if (!token) return false; const [n, mac] = token.split('.'); if (!n || !mac) return false;
    const want = Buffer.from(csrfFor(sub, n)), got = Buffer.from(mac);
    return want.length === got.length && crypto.timingSafeEqual(want, got);
  }
  async function needSessionCsrf(req: FastifyRequest) {
    const rt = req.cookies[RT], h = req.headers['x-csrf-token'];
    if (rt && typeof h === 'string' && h === req.cookies[CSRF]) {
      if (csrfSubject(h) && h.split('.')[2] === refreshDigest(rt)) return;
      // Upgrade a pre-deployment CSRF proof while its access session is valid.
      if (h.split('.').length === 2 && req.cookies[AT]) {
        const user = await verify(req.cookies[AT]!);
        if (user && csrfValid(user.id, h)) return;
      }
    }
    throw forbidden('Missing or invalid CSRF token', 'csrf');
  }
  /** Logout may arrive with an expired access token or without the refresh cookie, so it accepts any validly signed v2 proof that equals the cookie (still bound to the refresh token when one is present). */
  async function needLogoutCsrf(req: FastifyRequest) {
    const rt = req.cookies[RT], h = req.headers['x-csrf-token'];
    if (typeof h === 'string' && h === req.cookies[CSRF] && csrfSubject(h) && (!rt || h.split('.')[2] === refreshDigest(rt))) return;
    return needSessionCsrf(req);
  }
  const base = { path: '/', secure: config.cookieSecure, sameSite: 'lax' as const };
  function setSession(reply: FastifyReply, s: AuthSession, sub: string) {
    reply.setCookie(AT, s.accessToken, { ...base, httpOnly: true, maxAge: 60 * 60 * 24 * 7 });
    reply.setCookie(RT, s.refreshToken, { ...base, httpOnly: true, path: '/api/auth', maxAge: 60 * 60 * 24 * 30 });
    reply.setCookie(CSRF, newCsrf(sub, s.refreshToken), { ...base, httpOnly: false, maxAge: 60 * 60 * 24 * 30 });
    reply.setCookie(EXP, String(s.expiresAt), { ...base, httpOnly: false, maxAge: 60 * 60 * 24 * 30 });
  }
  function clear(reply: FastifyReply) {
    reply.clearCookie(AT, { ...base, httpOnly: true }); reply.clearCookie(RT, { ...base, httpOnly: true, path: '/api/auth' }); reply.clearCookie(CSRF, base);
    reply.clearCookie(EXP, base);
  }
  /** Authenticate from the access cookie only. The refresh token is sent to /api/auth/* only (cookie path scoping). */
  async function authenticate(req: FastifyRequest): Promise<AuthUser | null> {
    const t = req.cookies[AT]; if (!t) return null;
    return verify(t);
  }
  const needAuth = async (req: FastifyRequest) => {
    const u = await authenticate(req); if (!u) throw unauthorized();
    req.user = u;
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const h = req.headers['x-csrf-token'];
      if (typeof h !== 'string' || h !== req.cookies[CSRF] || !csrfValid(u.id, h)) throw forbidden('Missing or invalid CSRF token', 'csrf');
    }
  };
  return { verify, authenticate, needAuth, needSessionCsrf, needLogoutCsrf, refreshDigest, setSession, clear, newCsrf, csrfValid, issuer, revoke };
}
export type SessionApi = ReturnType<typeof createSession>;
