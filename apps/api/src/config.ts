import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

export interface Config {
  env: 'development' | 'production' | 'test';
  port: number;
  host: string;
  /** Request-time role (must be the restricted gs_api role in production). Unset => embedded PGlite. */
  databaseUrl?: string;
  /** Owner role used ONLY by the migration CLI. Never used by request handlers. */
  migrationDatabaseUrl?: string;
  dbPoolMax: number;
  dataDir: string;
  supabaseUrl?: string;
  supabasePublishableKey?: string;
  /** Server-only. Used for private Storage; never sent to the browser, never in a URL. */
  supabaseSecretKey?: string;
  storageBucket: string;
  /** Public origin of the app, e.g. https://gram-saathi-staging.onrender.com. Used for CSRF/Origin checks and mail links. */
  publicOrigin: string;
  /** Number of reverse-proxy hops to trust for client IP (0 = none). */
  trustProxyHops: number;
  secret: string;
  cookieSecure: boolean;
  webDist?: string;
  uploadMaxBytes: number;
  allowPrivilegedDbRole: boolean;
  /** 'openai' (primary), 'gemini' (optional alternative) or 'none'. With 'none', chat degrades to a local fallback and scans are unavailable. */
  aiProvider: 'none' | 'openai' | 'gemini';
  aiModel: string;
  aiApiKey?: string;
  aiChatDailyLimit: number;
  aiGlobalChatDailyLimit: number;
  aiGlobalScanDailyLimit: number;
  /** Operational-record retention (days, >= 30) and how often the in-process cleanup runs (hours; 0 disables it). User content is never expired automatically. */
  retentionAuditDays: number;
  retentionAiUsageDays: number;
  retentionIntervalHours: number;
  aiScanDailyLimit: number;
  /** Document readings one user may start per minute (default 4). Only the local test server raises it. */
  aiScanPerMinute: number;
  /** WhatsApp Cloud API bot. Set only when all of WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_APP_SECRET and WHATSAPP_VERIFY_TOKEN are present. */
  whatsapp?: { token: string; phoneNumberId: string; appSecret: string; verifyToken: string; graphVersion: string };
}

function int(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${name} must be an integer between ${min} and ${max}`);
  return n;
}

export function loadConfig(over: Partial<Config> = {}): Config {
  const env = (process.env.NODE_ENV ?? 'development') as Config['env'];
  if (!['development', 'production', 'test'].includes(env)) throw new Error('NODE_ENV must be development, production or test');
  const prod = env === 'production';
  const dataDir = over.dataDir ?? process.env.DATA_DIR ?? path.join(ROOT, '.local');
  const missing: string[] = [];
  const need = (name: string) => { const v = process.env[name]; if (!v) missing.push(name); return v; };

  let secret = over.secret ?? process.env.APP_SECRET;
  if (prod && !secret) need('APP_SECRET');
  if (!secret && !prod) {
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const f = path.join(dataDir, 'dev-secret');
    if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
    secret = fs.readFileSync(f, 'utf8').trim();
  }
  if (secret && secret.length < 32) throw new Error('APP_SECRET must be at least 32 characters (openssl rand -hex 32)');

  const port = int('PORT', 3000, 1, 65535);
  const publicOrigin = over.publicOrigin ?? process.env.PUBLIC_ORIGIN ?? (prod ? (need('PUBLIC_ORIGIN') ?? '') : `http://localhost:${port}`);
  const databaseUrl = over.databaseUrl ?? (process.env.DATABASE_URL || undefined);
  if (prod && !databaseUrl) need('DATABASE_URL');
  const supabaseUrl = over.supabaseUrl ?? (process.env.SUPABASE_URL || undefined);
  const supabasePublishableKey = over.supabasePublishableKey ?? (process.env.SUPABASE_PUBLISHABLE_KEY || undefined);
  const supabaseSecretKey = over.supabaseSecretKey ?? (process.env.SUPABASE_SECRET_KEY || undefined);
  if (prod) { if (!supabaseUrl) need('SUPABASE_URL'); if (!supabasePublishableKey) need('SUPABASE_PUBLISHABLE_KEY'); if (!supabaseSecretKey) need('SUPABASE_SECRET_KEY'); } // Render's disk is ephemeral: production must use private Supabase Storage
  if (missing.length) throw new Error(`Missing required environment variables: ${[...new Set(missing)].join(', ')}`);
  if (prod && !publicOrigin.startsWith('https://')) throw new Error('PUBLIC_ORIGIN must be https:// in production');
  if (supabaseUrl && !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(supabaseUrl) && prod) throw new Error('SUPABASE_URL must look like https://<ref>.supabase.co');

  const aiProvider = (over.aiProvider ?? process.env.AI_PROVIDER ?? 'none') as Config['aiProvider'];
  if (!['none', 'openai', 'gemini'].includes(aiProvider)) throw new Error('AI_PROVIDER must be none, openai or gemini');
  const aiKeyName = aiProvider === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY';
  const aiModelName = aiProvider === 'openai' ? 'OPENAI_MODEL' : 'GEMINI_MODEL';
  const aiApiKey = over.aiApiKey ?? (aiProvider === 'none' ? undefined : process.env[aiKeyName] || undefined);
  const aiModel = over.aiModel ?? (aiProvider === 'none' ? 'none' : process.env[aiModelName] || (aiProvider === 'gemini' ? 'gemini-2.5-flash' : ''));
  // No default model is invented for OpenAI: it must be set explicitly to a model that supports image + PDF input and streaming.
  if (aiProvider !== 'none' && !aiApiKey) throw new Error(`${aiKeyName} is required when AI_PROVIDER=${aiProvider}`);
  if (aiProvider === 'openai' && !aiModel) throw new Error('OPENAI_MODEL is required when AI_PROVIDER=openai');

  const waVars = ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN'] as const;
  const waSet = waVars.filter(n => process.env[n]);
  if (waSet.length && waSet.length < waVars.length) throw new Error(`WhatsApp bot is partly configured: also set ${waVars.filter(n => !process.env[n]).join(', ')}`);
  if (waSet.length && (process.env.WHATSAPP_VERIFY_TOKEN ?? '').length < 16) throw new Error('WHATSAPP_VERIFY_TOKEN must be at least 16 characters');
  const whatsapp = waSet.length ? {
    token: process.env.WHATSAPP_TOKEN!, phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID!, appSecret: process.env.WHATSAPP_APP_SECRET!,
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN!, graphVersion: process.env.WHATSAPP_GRAPH_VERSION || 'v23.0',
  } : undefined;

  const webDist = path.join(ROOT, 'apps/web/dist');
  return {
    env, port, host: process.env.HOST ?? '0.0.0.0', databaseUrl,
    migrationDatabaseUrl: process.env.MIGRATION_DATABASE_URL || undefined,
    dbPoolMax: int('DB_POOL_MAX', 10, 1, 50), dataDir, supabaseUrl, supabasePublishableKey, supabaseSecretKey, storageBucket: process.env.STORAGE_BUCKET || 'case-documents',
    publicOrigin: publicOrigin.replace(/\/$/, ''),
    trustProxyHops: int('TRUST_PROXY_HOPS', prod ? 1 : 0, 0, 5),
    secret: secret!, cookieSecure: prod, webDist: fs.existsSync(webDist) ? webDist : undefined,
    uploadMaxBytes: int('UPLOAD_MAX_BYTES', 10 * 1024 * 1024, 1024, 25 * 1024 * 1024),
    aiProvider, aiModel, aiApiKey,
    aiChatDailyLimit: int('AI_CHAT_DAILY_LIMIT', 60, 1, 1000), aiScanDailyLimit: int('AI_SCAN_DAILY_LIMIT', 15, 1, 200), aiScanPerMinute: int('AI_SCAN_PER_MINUTE', 4, 1, 60),
    // global caps across ALL users, per UTC day; protect the paid key while sign-up is open
    aiGlobalChatDailyLimit: int('AI_GLOBAL_CHAT_DAILY_LIMIT', 500, 1, 100000), aiGlobalScanDailyLimit: int('AI_GLOBAL_SCAN_DAILY_LIMIT', 100, 1, 100000),
    retentionAuditDays: int('RETENTION_AUDIT_DAYS', 400, 30, 3650), retentionAiUsageDays: int('RETENTION_AI_USAGE_DAYS', 180, 30, 3650), retentionIntervalHours: int('RETENTION_INTERVAL_HOURS', 6, 0, 168),
    allowPrivilegedDbRole: !prod && process.env.ALLOW_PRIVILEGED_DB_ROLE !== 'false',
    whatsapp,
    ...over,
  };
}
