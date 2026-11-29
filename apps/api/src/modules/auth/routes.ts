import crypto from 'node:crypto';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import type { AuthProvider } from '../../plugins/auth-provider.ts';
import { limitBy, type RateLimiter } from '../../plugins/rate-limit.ts';
import { AT, RT, type SessionApi } from '../../plugins/session.ts';
import type { Config } from '../../config.ts';
import type { Database } from '../../db/types.ts';
import { AppError, forbidden, unauthorized } from '../../errors.ts';
import { audit } from '../../audit.ts';

export const Email = Type.String({ format: 'email', maxLength: 254 });
export const Password = Type.String({ minLength: 10, maxLength: 128 });
const hash = (s: string) => crypto.createHash('sha256').update(s.trim().toLowerCase()).digest('hex').slice(0, 32);

export interface AuthDeps { config: Config; db: Database; provider: AuthProvider; session: SessionApi; limiter: RateLimiter }

export const authRoutes = (d: AuthDeps): FastifyPluginAsyncTypebox => async (app) => {
  const ipLimit = limitBy(d.limiter, { bucket: 'auth_ip', max: 30, windowSec: 600 }, r => r.ip);
  // Renewal and logout are keyed by the session (digest of the refresh cookie) so people behind one shared address do not use each other's budget; the per-address ceiling is only a flood guard.
  const sessionKey = (r: { cookies: Record<string, string | undefined>; ip: string }) => r.cookies[RT] ? `rt:${d.session.refreshDigest(r.cookies[RT]!)}` : `ip:${r.ip}`;
  const refreshSessionLimit = limitBy(d.limiter, { bucket: 'refresh_session', max: 60, windowSec: 600 }, sessionKey);
  const refreshIpCeiling = limitBy(d.limiter, { bucket: 'refresh_ip', max: 300, windowSec: 600 }, r => r.ip);
  const emailLimit = (bucket: string, max: number, windowSec: number) =>
    limitBy(d.limiter, { bucket, max, windowSec }, r => { const e = (r.body as any)?.email; return typeof e === 'string' ? hash(e) : undefined; });
  const generic = { ok: true, message: 'If the details are valid, the next step has been sent or completed.' };

  app.post('/signup', { schema: { body: Type.Object({ email: Email, password: Password, fullName: Type.Optional(Type.String({ minLength: 1, maxLength: 200 })) }, { additionalProperties: false }) },
    preHandler: [ipLimit, emailLimit('signup_email', 5, 3600)] }, async (req, reply) => {
    const { email, password, fullName } = req.body;
    const r = await d.provider.signUp(email, password, fullName, `${d.config.publicOrigin}/api/auth/callback`).catch(e => { if ((e as any).upstream) return null; throw e; });
    if (r?.session) {
      const u = await d.session.verify(r.session.accessToken);
      if (u) { d.session.setSession(reply, r.session, u.id); await audit(d.db, { actor: u.id }, 'auth.signup'); return reply.code(201).send({ ok: true, verified: true }); }
    }
    return reply.code(202).send({ ...generic, verified: false }); // identical whether the address is new or existing
  });

  app.post('/login', { schema: { body: Type.Object({ email: Email, password: Type.String({ minLength: 1, maxLength: 128 }) }, { additionalProperties: false }) },
    preHandler: [ipLimit, emailLimit('login_email', 8, 600)] }, async (req, reply) => {
    const s = await d.provider.signIn(req.body.email, req.body.password).catch(() => { throw unauthorized('Email or password is incorrect.', 'invalid_credentials'); });
    const u = await d.session.verify(s.accessToken); if (!u) throw unauthorized('Email or password is incorrect.', 'invalid_credentials');
    d.session.setSession(reply, s, u.id);
    await audit(d.db, { actor: u.id }, 'auth.login');
    return { ok: true };
  });

  app.post('/refresh', { preHandler: [d.session.needSessionCsrf, refreshIpCeiling, refreshSessionLimit] }, async (req, reply) => {
    const rt = req.cookies[RT]; if (!rt) throw unauthorized();
    const s = await d.provider.refresh(rt).catch(() => { d.session.clear(reply); throw unauthorized('Session expired', 'session_expired'); });
    const u = await d.session.verify(s.accessToken); if (!u) { d.session.clear(reply); throw unauthorized(); }
    d.session.setSession(reply, s, u.id);
    return { ok: true };
  });

  /** True when the provider no longer honours this refresh token (so there is nothing left to revoke). */
  const definitelyInvalid = (e: unknown) => e instanceof AppError && (e.status === 400 || e.status === 401);
  async function revokeAtProvider(req: { log: { warn: (o: object, m: string) => void } }, at: string | undefined, rt: string | undefined): Promise<boolean> {
    const warn = (e: unknown, step: string) => req.log.warn({ step, code: (e as AppError)?.code ?? (e as Error)?.name }, 'logout: provider revocation failed');
    let token = at && (await d.session.verify(at)) ? at : null; let renewed = false;
    for (;;) {
      if (!token) {
        if (!rt || renewed) return false;
        renewed = true;
        try { token = (await d.provider.refresh(rt)).accessToken; }
        catch (e) { if (definitelyInvalid(e)) return true; warn(e, 'refresh'); return false; }
      }
      try { await d.provider.signOut(token); return true; }
      catch (e) { warn(e, 'signOut'); if (renewed || !rt) return false; token = null; } // the access token may have just lapsed: renew once and retry
    }
  }

  // Always clears this browser's cookies. `revoked` tells the truth about the provider: false means the server-side session may still be live.
  app.post('/logout', { preHandler: [d.session.needLogoutCsrf] }, async (req, reply) => {
    const at = req.cookies[AT], rt = req.cookies[RT];
    let revoked = true, limited = false;
    if (at || rt) {
      try {
        const a = await d.limiter.hit({ bucket: 'logout_session', max: 20, windowSec: 600 }, sessionKey(req));
        const b = await d.limiter.hit({ bucket: 'logout_ip', max: 300, windowSec: 600 }, req.ip);
        limited = !a.allowed || !b.allowed;
      } catch { /* a limiter failure must never stop someone signing out */ }
      revoked = limited ? false : await revokeAtProvider(req, at, rt);
    }
    d.session.clear(reply);
    return { ok: true, localCleared: true, revoked, ...(limited ? { limited: true } : {}) };
  });

  app.post('/recover', { schema: { body: Type.Object({ email: Email }, { additionalProperties: false }) },
    preHandler: [ipLimit, emailLimit('recover_email', 3, 3600)] }, async (req, reply) => {
    await d.provider.recover(req.body.email, `${d.config.publicOrigin}/api/auth/callback`).catch(() => {});
    return reply.code(202).send(generic); // never reveals whether the account exists
  });

  app.get('/callback', { schema: { querystring: Type.Object({ token_hash: Type.String({ pattern: '^[A-Za-z0-9_-]{8,256}$' }), type: Type.Union([Type.Literal('signup'), Type.Literal('recovery'), Type.Literal('email')]) }) },
    preHandler: [ipLimit] }, async (req, reply) => {
    const s = await d.provider.exchange(req.query.token_hash, req.query.type).catch(() => null);
    const u = s ? await d.session.verify(s.accessToken) : null;
    if (!s || !u) return reply.redirect('/auth/invalid', 303);
    d.session.setSession(reply, s, u.id);
    await audit(d.db, { actor: u.id }, `auth.callback.${req.query.type}`);
    return reply.redirect(req.query.type === 'recovery' ? '/auth/reset' : '/auth/verified', 303); // fixed targets (client routes with their own screens): no open redirect
  });

  app.post('/password', { schema: { body: Type.Object({ password: Password }, { additionalProperties: false }) },
    preHandler: [d.session.needAuth, limitBy(d.limiter, { bucket: 'password_user', max: 5, windowSec: 3600 }, r => r.user?.id)] }, async (req) => {
    const t = req.cookies.gs_at; if (!t) throw forbidden();
    await d.provider.updatePassword(t, req.body.password);
    await audit(d.db, { actor: req.user!.id }, 'auth.password_changed');
    return { ok: true };
  });
};
