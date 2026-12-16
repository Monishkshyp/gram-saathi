import { familyConsentRoutes, helperRoutes } from './modules/helper/routes.ts';
import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import { TypeBoxValidatorCompiler, type TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import addFormats from 'ajv-formats';
import type { Config } from './config.ts';
import type { Database } from './db/types.ts';
import { SupabaseAuthProvider, type AuthProvider } from './plugins/auth-provider.ts';
import { createSession } from './plugins/session.ts';
import { RateLimiter } from './plugins/rate-limit.ts';
import { security } from './plugins/security.ts';
import { authRoutes } from './modules/auth/routes.ts';
import { accountRoutes } from './modules/account/routes.ts';
import { caseRoutes } from './modules/cases/routes.ts';
import { documentRoutes } from './modules/documents/routes.ts';
import { GeminiProvider, NullProvider, OpenAIProvider, type AiProvider } from './ai/provider.ts';
import { chatRoutes, confirmRoutes, consentRoutes, extractionRoutes } from './modules/ai/routes.ts';
import { LocalStorage, SupabaseStorage, type BlobStorage } from './storage/storage.ts';
import { healthRoutes } from './modules/health/routes.ts';
import { whatsappRoutes } from './modules/whatsapp/routes.ts';
import { databaseStore } from './modules/whatsapp/store.ts';
import type { JSONWebKeySet } from 'jose';

/** Private bucket in production (Supabase Storage); a local directory otherwise. */
export const defaultStorage = (config: Config): BlobStorage => config.supabaseUrl && config.supabaseSecretKey ? new SupabaseStorage(config.supabaseUrl, config.supabaseSecretKey, config.storageBucket) : new LocalStorage(`${config.dataDir}/blobs`);
export interface AppDeps { config: Config; db: Database; provider?: AuthProvider; jwks?: JSONWebKeySet; logger?: boolean; /** test hooks: capture logs */ logStream?: { write(chunk: string): void }; logLevel?: string; /** test hook: observe every route as it is registered (route inventory test) */ onRoute?: (r: { method: string | string[]; url: string; schema?: any; bodyLimit?: number }) => void; /** test hook: register extra routes before the app starts */ storage?: BlobStorage; aiProvider?: AiProvider; /** test hooks for the WhatsApp bot */ whatsappFetch?: typeof fetch; whatsappHooks?: { idle?: () => Promise<void> }; extend?: (app: FastifyInstance) => void }

function makeProvider(c: Config): AiProvider {
  if (c.aiProvider === 'openai') return new OpenAIProvider(c.aiApiKey!, c.aiModel);
  if (c.aiProvider === 'gemini') return new GeminiProvider(c.aiApiKey!, c.aiModel);
  return new NullProvider();
}

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const { config, db } = deps;
  const app = Fastify({
    logger: deps.logger === false ? false : {
      level: deps.logLevel ?? (config.env === 'production' ? 'info' : 'warn'), stream: deps.logStream,
      redact: ['req.headers.cookie', 'req.headers.authorization', 'req.headers["x-csrf-token"]', 'res.headers["set-cookie"]'],
      // log the path only: query strings carry one-time email-link tokens (/api/auth/callback?token_hash=...)
      serializers: { req: (r: any) => ({ method: r.method, url: String(r.url ?? '').split('?')[0], hostname: r.hostname, remoteAddress: r.ip ?? r.socket?.remoteAddress }) },
    },
    trustProxy: ((_addr: string, hop: number) => hop < config.trustProxyHops), bodyLimit: 64 * 1024, /* JSON bodies; file uploads are streamed and capped separately by UPLOAD_MAX_BYTES */ genReqId: () => crypto.randomUUID(),
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false, allErrors: false }, plugins: [addFormats as any] },
  }).withTypeProvider<TypeBoxTypeProvider>();
  app.setValidatorCompiler(TypeBoxValidatorCompiler);
  if (deps.onRoute) app.addHook('onRoute', r => deps.onRoute!({ method: r.method, url: r.url, schema: r.schema, bodyLimit: r.bodyLimit }));

  app.addHook('onSend', async (req, reply) => { reply.header('x-request-id', req.id); });
  await security(app, config);
  await app.register(cookie);
  const provider = deps.provider ?? (config.supabaseUrl && config.supabasePublishableKey ? new SupabaseAuthProvider(config.supabaseUrl, config.supabasePublishableKey, fetch, config.supabaseSecretKey) : undefined);
  if (!provider) throw new Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are required for real login (see docs/LOCAL_DEVELOPMENT.md). To try the app with no cloud account, run `npm run dev:offline` from the repository root.');
  const session = createSession({ config, provider, jwks: deps.jwks });
  const limiter = new RateLimiter(db);

  // Diagnostic for choosing TRUST_PROXY_HOPS behind a platform proxy. Off by default; logs IP addresses only (no cookies/headers with secrets).
  if (process.env.LOG_FORWARDED === '1') app.addHook('onRequest', async (req) => { if (req.url.startsWith('/api/auth/')) req.log.warn({ xff: req.headers['x-forwarded-for'], trueClient: req.headers['true-client-ip'], cf: req.headers['cf-connecting-ip'], socket: req.socket.remoteAddress, ip: req.ip }, 'forwarded-diagnostic'); });
  await app.register(healthRoutes(db));
  await app.register(authRoutes({ config, db, provider, session, limiter }), { prefix: '/api/auth' });
  await app.register(async (s) => {
    s.get('/me', { preHandler: session.needAuth }, async (req) => {
      const p = await db.asUser({ sub: req.user!.id }, async q => (await q.query('select id, full_name, preferred_language from public.profiles where id = $1', [req.user!.id])).rows[0]);
      return { id: req.user!.id, email: req.user!.email, profile: p ?? null };
    });
    const storage = deps.storage ?? defaultStorage(config);
    await s.register(caseRoutes(db, session, storage), { prefix: '/cases' });
    await s.register(helperRoutes(db, session), { prefix: '/helper' });
    await s.register(familyConsentRoutes(db, session), { prefix: '/cases/:id/family-consent' });
    await s.register(accountRoutes({ db, provider, session, limiter, storage }), { prefix: '/account' });
    const ai = { config, db, session, limiter, storage, provider: deps.aiProvider ?? makeProvider(config) };
    await s.register(consentRoutes(ai), { prefix: '/consents' });
    await s.register(extractionRoutes(ai), { prefix: '/cases/:id/documents' });
    await s.register(confirmRoutes(ai), { prefix: '/cases/:id/extractions' });
    await s.register(chatRoutes(ai), { prefix: '/cases/:id' });
    await s.register(documentRoutes({ db, session, storage, limiter, maxBytes: config.uploadMaxBytes }), { prefix: '/cases/:id/documents' });
    if (config.whatsapp) await s.register(whatsappRoutes({ wa: config.whatsapp, provider: ai.provider, secret: config.secret, maxBytes: config.uploadMaxBytes, globalScanDailyLimit: config.aiGlobalScanDailyLimit, fetchImpl: deps.whatsappFetch, hooks: deps.whatsappHooks,
      // Chats are kept in the database so they survive the server sleeping, restarting or being redeployed.
      store: databaseStore(db, config.secret, (msg, err) => s.log.warn({ err: (err as Error)?.message }, msg)) }), { prefix: '/whatsapp' });
  }, { prefix: '/api' });

  deps.extend?.(app);

  if (config.webDist) {
    await app.register(fastifyStatic, { root: config.webDist, wildcard: false, index: ['index.html'] });
  }
  return app;
}
