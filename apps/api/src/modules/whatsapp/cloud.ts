import crypto from 'node:crypto';

/** WhatsApp Cloud API (Meta Graph API). The access token is only ever sent in the Authorization header to Meta hosts. */
export interface WhatsAppConfig { token: string; phoneNumberId: string; appSecret: string; verifyToken: string; graphVersion: string }

/**
 * Who to reply to. `phone` is the webhook's `from` (the user's number); `userId` is the business-scoped user id (BSUID, webhook `from_user_id`).
 * Meta omits `from` for users who adopted a WhatsApp username and have not been in touch with this number for 30 days; then only the BSUID can be used.
 * https://developers.facebook.com/documentation/business-messaging/whatsapp/business-scoped-user-ids
 */
export interface Recipient { phone?: string; userId?: string }

/** Text messages are capped at 4096 characters by Meta. */
export const MAX_TEXT = 4096;
/** Hints for the Graph error codes a student team is most likely to hit. https://developers.facebook.com/documentation/business-messaging/whatsapp/support/error-codes */
export const ERROR_HINTS: Record<number, string> = {
  0: 'access token invalid or revoked: generate a new token',
  10: 'permission missing: the token needs whatsapp_business_messaging (and whatsapp_business_management)',
  100: 'bad parameter: check WHATSAPP_PHONE_NUMBER_ID is the Phone number ID (not the WhatsApp Business Account ID) and the request body',
  190: 'access token expired: the API Setup token is temporary; use a System User token',
  200: 'the system user has no access to this app / WhatsApp account: assign the assets to the system user',
  131005: 'permission missing for this phone number / WhatsApp account',
  131026: 'message undeliverable: recipient not on WhatsApp, or on an old app version',
  131030: 'recipient not in the allowed list: with the test number, add and verify this phone under API Setup > To (max 5)',
  131047: 'outside the 24-hour customer service window: the user must message first, or send an approved template (e.g. hello_world)',
  131056: 'too many messages to this recipient in a short time: wait and retry',
  130429: 'Cloud API throughput limit reached: slow down',
  133010: 'the phone number is not registered on the Cloud API',
};

/** A Graph API error, with only the parts that are safe to log (no request body, no token, long digit runs masked). */
export class GraphError extends Error {
  constructor(readonly status: number, readonly code: number | undefined, readonly details: string, readonly fbtraceId: string | undefined) {
    super(`whatsapp graph error: HTTP ${status}${code !== undefined ? ` code ${code}` : ''}${details ? ` (${details})` : ''}${code !== undefined && ERROR_HINTS[code] ? ` - ${ERROR_HINTS[code]}` : ''}`);
    this.name = 'GraphError';
  }
}

const mask = (s: string) => s.replace(/\+?\d{6,}/g, '<number>').slice(0, 300);

async function graphError(res: Response): Promise<GraphError> {
  let j: any = null;
  try { j = await res.json(); } catch { /* not JSON */ }
  const e = j?.error ?? {};
  const code = typeof e.code === 'number' ? e.code : undefined;
  const details = mask(String(e.error_data?.details ?? e.message ?? ''));
  return new GraphError(res.status, code, details, typeof e.fbtrace_id === 'string' ? e.fbtrace_id : undefined);
}

/** Cut to at most `max` UTF-16 units without splitting an emoji (surrogate pair). */
export function clip(s: string, max = MAX_TEXT): string {
  if (s.length <= max) return s;
  let out = s.slice(0, max);
  const last = out.charCodeAt(out.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) out = out.slice(0, -1);
  return out;
}

export const PHONE_RE = /^[0-9]{6,15}$/;
/** BSUIDs look like `US.13491208655302741918` (country prefix + up to 128 alphanumerics; parent ids `US.ENT.…`). */
export const BSUID_RE = /^[A-Z]{2}(\.[A-Za-z0-9]{1,128}){1,2}$/;

export class WhatsAppClient {
  private base: string;
  constructor(private c: WhatsAppConfig, private fetchImpl: typeof fetch = fetch, private maxBytes = 10 * 1024 * 1024) {
    this.base = `https://graph.facebook.com/${c.graphVersion}`;
  }
  private auth() { return { authorization: `Bearer ${this.c.token}` }; }

  /**
   * Send a free-form text. Only allowed inside the 24-hour customer service window (the user wrote in the last 24 h);
   * outside it Meta refuses with code 131047 and only templates can be sent. Returns the message id (wamid) Meta accepted.
   * Acceptance is not delivery: delivery or failure arrives later as a `statuses` webhook.
   */
  async sendText(to: Recipient | string, body: string): Promise<string | undefined> {
    const r: Recipient = typeof to === 'string' ? { phone: to } : to;
    const addr = r.phone ? { to: r.phone } : r.userId ? { recipient: r.userId } : null;
    if (!addr) throw new Error('whatsapp send: no recipient');
    const res = await this.fetchImpl(`${this.base}/${this.c.phoneNumberId}/messages`, {
      method: 'POST', headers: { ...this.auth(), 'content-type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', ...addr, type: 'text', text: { preview_url: false, body: clip(body) } }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw await graphError(res);
    const j: any = await res.json().catch(() => null);
    return typeof j?.messages?.[0]?.id === 'string' ? j.messages[0].id : undefined;
  }

  /** Two hops: media id -> short-lived URL (valid 5 minutes) -> bytes (the URL also needs the token). */
  async download(mediaId: string): Promise<{ bytes: Buffer; mime: string }> {
    if (!/^[0-9]{1,30}$/.test(mediaId)) throw new Error('bad media id');
    // phone_number_id: Meta only answers if the media belongs to our number.
    const meta = await this.fetchImpl(`${this.base}/${mediaId}?phone_number_id=${encodeURIComponent(this.c.phoneNumberId)}`, { headers: this.auth(), signal: AbortSignal.timeout(15_000) });
    if (!meta.ok) throw await graphError(meta);
    const m: any = await meta.json();
    if (typeof m?.url !== 'string' || !m.url.startsWith('https://')) throw new Error('media url missing');
    if (Number(m.file_size) > this.maxBytes) throw new Error('media too large');
    const host = new URL(m.url).hostname;
    if (!/(^|\.)(fbsbx\.com|fbcdn\.net|facebook\.com|whatsapp\.net)$/.test(host)) throw new Error('unexpected media host'); // never send the token anywhere else
    const res = await this.fetchImpl(m.url, { headers: this.auth(), signal: AbortSignal.timeout(30_000) });
    if (!res.ok) { await res.body?.cancel().catch(() => {}); throw new Error(`media download failed: HTTP ${res.status}`); }
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > this.maxBytes) throw new Error('media too large');
    const mime = String(m.mime_type || res.headers.get('content-type') || '').split(';')[0]!.trim();
    return { bytes, mime };
  }
}

/** Meta signs every webhook POST with the app secret: X-Hub-Signature-256: sha256=<hex HMAC-SHA256 of the raw body>. */
export function validSignature(appSecret: string, raw: Buffer, header: string | undefined): boolean {
  if (!header || !header.startsWith('sha256=')) return false;
  const want = crypto.createHmac('sha256', appSecret).update(raw).digest();
  let got: Buffer; try { got = Buffer.from(header.slice(7), 'hex'); } catch { return false; }
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}
