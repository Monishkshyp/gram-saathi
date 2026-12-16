import crypto from 'node:crypto';
import type { Database } from '../../db/types.ts';
import type { Session } from './bot.ts';

/** A chat is kept for 24 hours after its last message (the welcome message promises this). */
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
/** Meta retries a webhook delivery for several days, so handled message ids are remembered for 7. */
export const SEEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Where WhatsApp chats live between messages. Keys are already keyed hashes of the sender (never the phone number).
 * `load` never returns a chat older than SESSION_TTL_MS, whether or not a sweep has run yet.
 */
export interface SessionStore {
  readonly kind: 'memory' | 'database';
  load(key: string, nowMs: number): Promise<Session | undefined>;
  save(key: string, s: Session): Promise<void>;
  remove(key: string): Promise<void>;
  /** True the first time a message id is seen; false for a re-delivery (also after a restart, for the database store). */
  firstSeen(messageKey: string, nowMs: number): Promise<boolean>;
  /** Delete expired chats and old message ids. */
  sweep(nowMs: number): Promise<void>;
  /** Test hook: how many chats are held. */
  size(): Promise<number>;
}

/** In memory only: lost when the server restarts or sleeps. Used by tests, and as the fallback if the database is unreachable. */
export function memoryStore(): SessionStore {
  const chats = new Map<string, Session>();
  const seen = new Map<string, number>();
  return {
    kind: 'memory',
    async load(k, now) { const s = chats.get(k); if (s && s.updatedAt < now - SESSION_TTL_MS) { chats.delete(k); return undefined; } return s; },
    async save(k, s) { chats.set(k, s); },
    async remove(k) { chats.delete(k); },
    async firstSeen(m, now) { if (seen.has(m)) return false; seen.set(m, now); if (seen.size > 5000) seen.delete(seen.keys().next().value!); return true; },
    async sweep(now) {
      for (const [k, s] of chats) if (s.updatedAt < now - SESSION_TTL_MS) chats.delete(k);
      for (const [m, t] of seen) if (t < now - SEEN_TTL_MS) seen.delete(m);
    },
    async size() { return chats.size; },
  };
}

/**
 * In the database, so a chat survives the server sleeping, restarting or being redeployed (staging sleeps after ~15 idle minutes).
 * Each chat is stored encrypted (AES-256-GCM, key derived from the app secret, bound to its row key), so the table holds no readable
 * names, record numbers or answers. A row that cannot be decrypted (for example after the secret changes) is treated as no chat and removed.
 * If the database fails, the store keeps working from memory for that message and logs a warning, so the bot still answers.
 */
export function databaseStore(db: Database, secret: string, warn: (msg: string, err: unknown) => void = () => {}): SessionStore {
  const aesKey = crypto.createHash('sha256').update(`gram-saathi:whatsapp-session:v1:${secret}`).digest();
  const fallback = memoryStore();
  const seal = (key: string, s: Session): Buffer => {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', aesKey, iv); c.setAAD(Buffer.from(key));
    const body = Buffer.concat([c.update(JSON.stringify(s), 'utf8'), c.final()]);
    return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), body]);
  };
  const open = (key: string, data: Buffer): Session | undefined => {
    try {
      if (data[0] !== 1 || data.length < 29) return undefined;
      const d = crypto.createDecipheriv('aes-256-gcm', aesKey, data.subarray(1, 13)); d.setAAD(Buffer.from(key)); d.setAuthTag(data.subarray(13, 29));
      return JSON.parse(Buffer.concat([d.update(data.subarray(29)), d.final()]).toString('utf8')) as Session;
    } catch { return undefined; }
  };
  const iso = (ms: number) => new Date(ms).toISOString();
  return {
    kind: 'database',
    async load(k, now) {
      try {
        const row = await db.asService(async q => (await q.query<{ data: Buffer }>('select data from public.wa_sessions where key = $1 and updated_at >= $2', [k, iso(now - SESSION_TTL_MS)])).rows[0]);
        if (!row) return await fallback.load(k, now);
        const s = open(k, Buffer.from(row.data));
        if (!s) { await this.remove(k); return undefined; }
        return s;
      } catch (e) { warn('whatsapp session load failed; using memory', e); return fallback.load(k, now); }
    },
    async save(k, s) {
      try {
        await db.asService(q => q.query(
          'insert into public.wa_sessions (key, data, updated_at) values ($1, $2, $3) on conflict (key) do update set data = excluded.data, updated_at = excluded.updated_at',
          [k, seal(k, s), iso(s.updatedAt)]));
        await fallback.remove(k);
      } catch (e) { warn('whatsapp session save failed; kept in memory', e); await fallback.save(k, s); }
    },
    async remove(k) {
      await fallback.remove(k);
      try { await db.asService(q => q.query('delete from public.wa_sessions where key = $1', [k])); } catch (e) { warn('whatsapp session delete failed', e); }
    },
    async firstSeen(m, now) {
      if (!(await fallback.firstSeen(m, now))) return false;
      try {
        const r = await db.asService(q => q.query('insert into public.wa_seen_messages (message_key, seen_at) values ($1, $2) on conflict (message_key) do nothing', [m, iso(now)]));
        return (r.rowCount ?? 0) > 0;
      } catch (e) { warn('whatsapp message-id check failed; using memory', e); return true; }
    },
    async sweep(now) {
      await fallback.sweep(now);
      try {
        await db.asService(async q => {
          await q.query('delete from public.wa_sessions where updated_at < $1', [iso(now - SESSION_TTL_MS)]);
          await q.query('delete from public.wa_seen_messages where seen_at < $1', [iso(now - SEEN_TTL_MS)]);
        });
      } catch (e) { warn('whatsapp sweep failed', e); }
    },
    async size() {
      try { return Number((await db.asService(q => q.query<{ n: number }>('select count(*)::int n from public.wa_sessions'))).rows[0]?.n ?? 0) + await fallback.size(); }
      catch { return fallback.size(); }
    },
  };
}
