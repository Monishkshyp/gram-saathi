import crypto from 'node:crypto';
import type { FastifyPluginAsync } from 'fastify';
import { buildDocumentScanPrompt, normalizeDocumentScan, parseModelJson } from '../../ai/prompts.ts';
import type { AiProvider } from '../../ai/provider.ts';
import { handle, newSession, readingMessage, type Incoming, type Session } from './bot.ts';
import { BSUID_RE, PHONE_RE, WhatsAppClient, validSignature, type Recipient, type WhatsAppConfig } from './cloud.ts';

const SCAN_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const TTL_MS = 24 * 60 * 60 * 1000;
/** How often old chats are cleared even when no new message arrives (before, they were only cleared when someone wrote). */
export const SWEEP_EVERY_MS = 10 * 60 * 1000;
/** WhatsApp-only addition to the shared reading prompt: record numbers are shown back to the family exactly as returned. */
export const WA_ID_RULE = '10. Khewat, khatauni and khasra numbers often contain both "//" and "/" (for example 112//5/2), which mean different things. Copy every slash, dash and letter exactly; never merge "//" into "/". If you cannot see every character clearly, lower that field\'s confidence below 0.9.';

export interface WhatsAppDeps {
  wa: WhatsAppConfig; provider: AiProvider; secret: string; maxBytes: number;
  globalScanDailyLimit: number; maxScansPerSession?: number;
  fetchImpl?: typeof fetch; now?: () => Date;
  /** Test hook: filled in with a function that waits until every queued message has been handled. */
  hooks?: { idle?: () => Promise<void>; sweep?: () => void; size?: () => number };
}

/**
 * Meta's webhook for the WhatsApp bot. Mounted at /api/whatsapp only when all WHATSAPP_* settings are present.
 * Conversation state lives in memory for 24 hours, keyed by a keyed hash of the sender's number (the number itself is not stored or logged).
 * It is lost on restart; that is acceptable for the demo and stated to users as "kept only for this chat".
 * Logs never contain the phone number, the message text or the token: only message types, counts and Graph error codes.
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
  const sweep = () => {
    const t = now().getTime();
    for (const [k, s] of sessions) if (s.updatedAt < t - TTL_MS) sessions.delete(k);
    for (const [k, pm] of perMinute) if (t - pm.t >= 60_000) perMinute.delete(k);
  };

  const timer = setInterval(() => sweep(), SWEEP_EVERY_MS); timer.unref?.();
  app.addHook('onClose', async () => { clearInterval(timer); sessions.clear(); });
  if (d.hooks) d.hooks.sweep = sweep;
  /** Test hook: how many chats are held in memory. */
  if (d.hooks) d.hooks.size = () => sessions.size;

  const scan = async (bytes: Buffer, mime: string, state: string) => {
    const today = now().toISOString().slice(0, 10);
    if (today !== day) { day = today; scansToday = 0; }
    if (scansToday >= d.globalScanDailyLimit) throw new Error('global scan budget reached');
    if (!SCAN_MIMES.has(mime)) throw new Error('unsupported media type');
    scansToday += 1;
    const text = await d.provider.scan({ prompt: `${buildDocumentScanPrompt(state)}\n${WA_ID_RULE}`, mime, bytes });
    return normalizeDocumentScan(parseModelJson(text));
  };

  async function processMessage(k: string, to: Recipient, msg: Incoming, log: { warn: (o: object, m: string) => void }) {
    sweep();
    const s = sessions.get(k) ?? newSession(now().getTime());
    sessions.set(k, s);
    const replies = await handle(s, msg, {
      readMedia: id => client.download(id).catch(e => { log.warn({ err: (e as Error).message }, 'whatsapp media download failed'); throw e; }),
      scan: (b, m, st) => scan(b, m, st).catch(e => { log.warn({ err: (e as Error).message }, 'whatsapp scan failed'); throw e; }),
      // "Reading…" only when a real AI reading starts (after the same-photo check), not for a photo already in the case
      onReading: async () => { await client.sendText(to, readingMessage(s.lang)).catch(e => log.warn({ err: (e as Error).message }, 'whatsapp send failed')); },
      now, maxScansPerSession: d.maxScansPerSession ?? 8,
    });
    // After "delete" (or declining), nothing is left to keep: drop the entry itself, not just its contents.
    if (s.step === 'new' && s.scans === 0) sessions.delete(k);
    for (const r of replies) await client.sendText(to, r);
  }

  // Raw body for signature checking; scoped to this plugin only. One POST can batch up to 1000 updates, hence the larger limit.
  app.addContentTypeParser('application/json', { parseAs: 'buffer', bodyLimit: 3 * 1024 * 1024 }, (_req, body, done) => done(null, body));

  app.get('/webhook', async (req, reply) => {
    const q = req.query as Record<string, string | undefined>;
    if (q['hub.mode'] === 'subscribe' && typeof q['hub.verify_token'] === 'string' && q['hub.verify_token'].length === d.wa.verifyToken.length
      && crypto.timingSafeEqual(Buffer.from(q['hub.verify_token']), Buffer.from(d.wa.verifyToken))) {
      req.log.info('whatsapp webhook verified');
      return reply.type('text/plain').send(String(q['hub.challenge'] ?? ''));
    }
    req.log.warn({ mode: q['hub.mode'] ?? null }, 'whatsapp webhook verification refused: verify token does not match WHATSAPP_VERIFY_TOKEN');
    return reply.code(403).send({ error: 'forbidden', message: 'Verification failed.' });
  });

  app.post('/webhook', async (req, reply) => {
    const raw = req.body as Buffer;
    if (!Buffer.isBuffer(raw) || !validSignature(d.wa.appSecret, raw, req.headers['x-hub-signature-256'] as string | undefined)) {
      req.log.warn({ hasHeader: Boolean(req.headers['x-hub-signature-256']) }, 'whatsapp webhook refused: bad signature (check WHATSAPP_APP_SECRET is this app\'s App secret)');
      return reply.code(401).send({ error: 'bad_signature', message: 'Invalid signature.' });
    }
    let body: any; try { body = JSON.parse(raw.toString('utf8')); } catch { return reply.code(400).send({ error: 'bad_request', message: 'Bad JSON.' }); }
    const jobs: { key: string; to: Recipient; msg: Incoming }[] = [];
    for (const entry of Array.isArray(body?.entry) ? body.entry : []) {
      for (const ch of Array.isArray(entry?.changes) ? entry.changes : []) {
        const v = ch?.value;
        if (v?.metadata?.phone_number_id && String(v.metadata.phone_number_id) !== d.wa.phoneNumberId) {
          // Phone number ids are not secret. A mismatch almost always means WHATSAPP_PHONE_NUMBER_ID holds the wrong id.
          req.log.warn({ got: String(v.metadata.phone_number_id) }, 'whatsapp webhook for another phone_number_id ignored (check WHATSAPP_PHONE_NUMBER_ID)');
          continue;
        }
        // Delivery reports for what we sent. A 'failed' status is the only place some errors show up (e.g. 131047, 131026).
        for (const st of Array.isArray(v?.statuses) ? v.statuses : []) {
          if (st?.status === 'failed') req.log.warn({ codes: (Array.isArray(st.errors) ? st.errors : []).map((e: any) => e?.code) }, 'whatsapp message delivery failed');
        }
        for (const m of Array.isArray(v?.messages) ? v.messages : []) {
          if (typeof m?.id !== 'string') continue;
          const phone = typeof m.from === 'string' && PHONE_RE.test(m.from) ? m.from : undefined;
          const userId = typeof m.from_user_id === 'string' && BSUID_RE.test(m.from_user_id) ? m.from_user_id : undefined;
          if (!phone && !userId) continue;
          if (seen.has(m.id)) continue; // Meta retries deliveries; handle each message once
          seen.add(m.id); if (seen.size > 5000) seen.delete(seen.values().next().value!);
          // Reactions, and system notices (e.g. "user changed number"), are not something to answer.
          if (m.type === 'reaction' || m.type === 'system') continue;
          const msg: Incoming =
            m.type === 'text' && typeof m.text?.body === 'string' ? { kind: 'text', text: m.text.body.slice(0, 1000) }
            : m.type === 'interactive' && m.interactive?.button_reply?.id ? { kind: 'text', text: String(m.interactive.button_reply.id).slice(0, 50) }
            : m.type === 'interactive' && m.interactive?.list_reply?.id ? { kind: 'text', text: String(m.interactive.list_reply.id).slice(0, 50) }
            : m.type === 'button' && typeof m.button?.text === 'string' ? { kind: 'text', text: m.button.text.slice(0, 50) } // quick reply on a template
            : m.type === 'image' && m.image?.id ? { kind: 'media', mediaId: String(m.image.id), mime: String(m.image.mime_type ?? 'image/jpeg') }
            : m.type === 'document' && m.document?.id ? { kind: 'media', mediaId: String(m.document.id), mime: String(m.document.mime_type ?? '') }
            : m.type === 'audio' ? { kind: 'audio' } : { kind: 'other' };
          // One conversation per person: the BSUID when present (stable even if the number is hidden later), else the number.
          jobs.push({ key: keyOf(userId ?? phone!), to: { phone, userId }, msg });
          req.log.info({ type: String(m.type ?? 'unknown').slice(0, 20) }, 'whatsapp message received');
        }
      }
    }
    // Acknowledge at once (Meta retries slow webhooks); work continues in the background, one message at a time per sender.
    for (const j of jobs) {
      const k = j.key; const t = now().getTime();
      const pm = perMinute.get(k); if (pm && t - pm.t < 60_000) { if (++pm.n > 20) continue; } else perMinute.set(k, { n: 1, t });
      const prev = queues.get(k) ?? Promise.resolve();
      const next = prev.then(() => processMessage(k, j.to, j.msg, req.log)).catch(e => req.log.warn({ err: (e as Error).message }, 'whatsapp message failed'));
      queues.set(k, next); next.finally(() => { if (queues.get(k) === next) queues.delete(k); });
    }
    return reply.code(200).send({ ok: true });
  });

  if (d.hooks) d.hooks.idle = async () => { while (queues.size) await Promise.all([...queues.values()]); };
};
