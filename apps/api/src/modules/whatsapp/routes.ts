import crypto from 'node:crypto';
import type { FastifyPluginAsync } from 'fastify';
import { buildDocumentScanPrompt, normalizeDocumentScan, parseModelJson } from '../../ai/prompts.ts';
import type { AiProvider } from '../../ai/provider.ts';
import { handle, newSession, readingMessage, type Incoming, type Session } from './bot.ts';
import { WhatsAppClient, validSignature, type WhatsAppConfig } from './cloud.ts';

const SCAN_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const TTL_MS = 24 * 60 * 60 * 1000;

export interface WhatsAppDeps {
  wa: WhatsAppConfig; provider: AiProvider; secret: string; maxBytes: number;
  globalScanDailyLimit: number; maxScansPerSession?: number;
  fetchImpl?: typeof fetch; now?: () => Date;
  /** Test hook: filled in with a function that waits until every queued message has been handled. */
  hooks?: { idle?: () => Promise<void> };
}

/**
 * Meta's webhook for the WhatsApp bot. Mounted at /api/whatsapp only when all WHATSAPP_* settings are present.
 * Conversation state lives in memory for 24 hours, keyed by a keyed hash of the sender's number (the number itself is not stored or logged).
 * It is lost on restart; that is acceptable for the demo and stated to users as "kept only for this chat".
 */
export const whatsappRoutes = (d: WhatsAppDeps): FastifyPluginAsync => async (app) => {
  const client = new WhatsAppClient(d.wa, d.fetchImpl, d.maxBytes);
  const now = d.now ?? (() => new Date());
  const sessions = new Map<string, Session>();
  const queues = new Map<string, Promise<void>>();
  const seen = new Set<string>();
  const perMinute = new Map<string, { n: number; t: number }>();
  let day = '', scansToday = 0;

  const keyOf = (phone: string) => crypto.createHmac('sha256', d.secret).update(`wa:${phone}`).digest('hex');
  const sweep = () => { const cut = now().getTime() - TTL_MS; for (const [k, s] of sessions) if (s.updatedAt < cut) sessions.delete(k); };

  const scan = async (bytes: Buffer, mime: string, state: string) => {
    const today = now().toISOString().slice(0, 10);
    if (today !== day) { day = today; scansToday = 0; }
    if (scansToday >= d.globalScanDailyLimit) throw new Error('global scan budget reached');
    if (!SCAN_MIMES.has(mime)) throw new Error('unsupported media type');
    scansToday += 1;
    const text = await d.provider.scan({ prompt: buildDocumentScanPrompt(state), mime, bytes });
    return normalizeDocumentScan(parseModelJson(text));
  };

  async function process(phone: string, msg: Incoming) {
    sweep();
    const k = keyOf(phone);
    const s = sessions.get(k) ?? newSession(now().getTime());
    sessions.set(k, s);
    if (msg.kind === 'media' && ['photo', 'done', 'confirm'].includes(s.step)) await client.sendText(phone, readingMessage(s.lang)).catch(() => {});
    const replies = await handle(s, msg, { readMedia: id => client.download(id), scan, now, maxScansPerSession: d.maxScansPerSession ?? 8 });
    for (const r of replies) await client.sendText(phone, r);
  }

  // Raw body for signature checking; scoped to this plugin only.
  app.addContentTypeParser('application/json', { parseAs: 'buffer', bodyLimit: 256 * 1024 }, (_req, body, done) => done(null, body));

  app.get('/webhook', async (req, reply) => {
    const q = req.query as Record<string, string | undefined>;
    if (q['hub.mode'] === 'subscribe' && typeof q['hub.verify_token'] === 'string' && q['hub.verify_token'].length === d.wa.verifyToken.length
      && crypto.timingSafeEqual(Buffer.from(q['hub.verify_token']), Buffer.from(d.wa.verifyToken))) {
      return reply.type('text/plain').send(String(q['hub.challenge'] ?? ''));
    }
    return reply.code(403).send({ error: 'forbidden', message: 'Verification failed.' });
  });

  app.post('/webhook', async (req, reply) => {
    const raw = req.body as Buffer;
    if (!Buffer.isBuffer(raw) || !validSignature(d.wa.appSecret, raw, req.headers['x-hub-signature-256'] as string | undefined)) {
      return reply.code(401).send({ error: 'bad_signature', message: 'Invalid signature.' });
    }
    let body: any; try { body = JSON.parse(raw.toString('utf8')); } catch { return reply.code(400).send({ error: 'bad_request', message: 'Bad JSON.' }); }
    const jobs: { phone: string; msg: Incoming }[] = [];
    for (const entry of Array.isArray(body?.entry) ? body.entry : []) {
      for (const ch of Array.isArray(entry?.changes) ? entry.changes : []) {
        const v = ch?.value;
        if (v?.metadata?.phone_number_id && v.metadata.phone_number_id !== d.wa.phoneNumberId) continue;
        for (const m of Array.isArray(v?.messages) ? v.messages : []) {
          if (typeof m?.id !== 'string' || typeof m?.from !== 'string' || !/^[0-9]{6,15}$/.test(m.from)) continue;
          if (seen.has(m.id)) continue; // Meta retries deliveries; handle each message once
          seen.add(m.id); if (seen.size > 5000) seen.delete(seen.values().next().value!);
          const msg: Incoming =
            m.type === 'text' && typeof m.text?.body === 'string' ? { kind: 'text', text: m.text.body.slice(0, 1000) }
            : m.type === 'interactive' && m.interactive?.button_reply?.id ? { kind: 'text', text: String(m.interactive.button_reply.id).slice(0, 50) }
            : m.type === 'image' && m.image?.id ? { kind: 'media', mediaId: String(m.image.id), mime: String(m.image.mime_type ?? 'image/jpeg') }
            : m.type === 'document' && m.document?.id ? { kind: 'media', mediaId: String(m.document.id), mime: String(m.document.mime_type ?? '') }
            : m.type === 'audio' ? { kind: 'audio' } : { kind: 'other' };
          jobs.push({ phone: m.from, msg });
        }
      }
    }
    // Acknowledge at once (Meta retries slow webhooks); work continues in the background, one message at a time per sender.
    for (const j of jobs) {
      const k = keyOf(j.phone); const t = now().getTime();
      const pm = perMinute.get(k); if (pm && t - pm.t < 60_000) { if (++pm.n > 20) continue; } else perMinute.set(k, { n: 1, t });
      const prev = queues.get(k) ?? Promise.resolve();
      const next = prev.then(() => process(j.phone, j.msg)).catch(e => req.log.warn({ err: (e as Error).message }, 'whatsapp message failed'));
      queues.set(k, next); next.finally(() => { if (queues.get(k) === next) queues.delete(k); });
    }
    return reply.code(200).send({ ok: true });
  });

  if (d.hooks) d.hooks.idle = async () => { while (queues.size) await Promise.all([...queues.values()]); };
};
