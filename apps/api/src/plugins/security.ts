import type { FastifyInstance } from 'fastify';
import helmet from '@fastify/helmet';
import { AppError, forbidden } from '../errors.ts';
import type { Config } from '../config.ts';

export async function security(app: FastifyInstance, config: Config) {
  await app.register(helmet, {
    contentSecurityPolicy: { directives: {
      defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'], imgSrc: ["'self'", 'data:', 'blob:'], connectSrc: ["'self'"],
      objectSrc: ['blob:'], frameSrc: ["'self'", 'blob:'], // Chrome's built-in PDF viewer renders a blob: PDF in an internal frame; without frame-src it shows 'content blocked'
      frameAncestors: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"],
    } },
    hsts: config.env === 'production' ? { maxAge: 15552000, includeSubDomains: true } : false,
    referrerPolicy: { policy: 'no-referrer' },
  });
  app.addHook('onRequest', async (req, reply) => {
    if (req.url.startsWith('/api/')) reply.header('cache-control', 'no-store');
    // Defence in depth with SameSite=Lax + CSRF token: state-changing requests must come from our own origin.
    // Meta's webhook is server-to-server (no Origin header); it is authenticated by its HMAC signature instead.
    const webhook = config.whatsapp && req.method === 'POST' && req.url.split('?')[0] === '/api/whatsapp/webhook';
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !webhook) {
      const o = req.headers.origin;
      if (o !== config.publicOrigin) throw forbidden('Cross-origin request refused', 'bad_origin');
    }
  });
  app.setErrorHandler((err: any, req, reply) => {
    if (err instanceof AppError) {
      if (typeof (err as any).retryAfterSec === 'number') reply.header('retry-after', String((err as any).retryAfterSec));
      return reply.code(err.status).send({ error: err.code, message: err.message, requestId: req.id });
    }
    if (err.validation) return reply.code(400).send({ error: 'invalid_request', message: 'Request did not match the expected format.', requestId: req.id });
    if (err.statusCode === 413) return reply.code(413).send({ error: 'too_large', message: 'Request body too large.', requestId: req.id });
    if (err.statusCode && err.statusCode < 500) return reply.code(err.statusCode).send({ error: 'bad_request', message: 'Bad request.', requestId: req.id });
    // Row-level security refused the write (Postgres 42501): the caller is not allowed to change this, which is not a server fault.
    if (err.code === '42501') return reply.code(403).send({ error: 'forbidden', message: 'You do not have permission to change this.', requestId: req.id });
    req.log.error({ err }, 'unhandled error'); // details stay in logs, never in the response
    return reply.code(500).send({ error: 'internal', message: 'Something went wrong.', requestId: req.id });
  });
  // One not-found handler for the whole app: API paths get a JSON 404; other GETs fall back to the single-page app when a web build is present.
  app.setNotFoundHandler((req, reply) => {
    const spa = config.webDist && req.method === 'GET' && !req.url.startsWith('/api/') && typeof (reply as any).sendFile === 'function';
    return spa ? (reply as any).sendFile('index.html') : reply.code(404).send({ error: 'not_found', message: 'Not found', requestId: req.id });
  });
}
