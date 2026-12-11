import crypto from 'node:crypto';

/** WhatsApp Cloud API (Meta Graph API). The access token is only ever sent in the Authorization header to graph.facebook.com. */
export interface WhatsAppConfig { token: string; phoneNumberId: string; appSecret: string; verifyToken: string; graphVersion: string }

export class WhatsAppClient {
  private base: string;
  constructor(private c: WhatsAppConfig, private fetchImpl: typeof fetch = fetch, private maxBytes = 10 * 1024 * 1024) {
    this.base = `https://graph.facebook.com/${c.graphVersion}`;
  }
  private auth() { return { authorization: `Bearer ${this.c.token}` }; }

  async sendText(to: string, body: string): Promise<void> {
    const res = await this.fetchImpl(`${this.base}/${this.c.phoneNumberId}/messages`, {
      method: 'POST', headers: { ...this.auth(), 'content-type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { preview_url: false, body: body.slice(0, 4000) } }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) { await res.body?.cancel().catch(() => {}); throw new Error(`whatsapp send failed: ${res.status}`); } // body not logged: it can echo the recipient
  }

  /** Two hops: media id -> short-lived URL -> bytes (the URL also needs the token). */
  async download(mediaId: string): Promise<{ bytes: Buffer; mime: string }> {
    if (!/^[0-9]{1,30}$/.test(mediaId)) throw new Error('bad media id');
    const meta = await this.fetchImpl(`${this.base}/${mediaId}`, { headers: this.auth(), signal: AbortSignal.timeout(15_000) });
    if (!meta.ok) throw new Error(`media lookup failed: ${meta.status}`);
    const m: any = await meta.json();
    if (typeof m?.url !== 'string' || !m.url.startsWith('https://')) throw new Error('media url missing');
    if (Number(m.file_size) > this.maxBytes) throw new Error('media too large');
    const host = new URL(m.url).hostname;
    if (!/(^|\.)(fbsbx\.com|fbcdn\.net|facebook\.com|whatsapp\.net)$/.test(host)) throw new Error('unexpected media host'); // never send the token anywhere else
    const res = await this.fetchImpl(m.url, { headers: this.auth(), signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`media download failed: ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > this.maxBytes) throw new Error('media too large');
    const mime = String(m.mime_type || res.headers.get('content-type') || '').split(';')[0]!.trim();
    return { bytes, mime };
  }
}

/** Meta signs every webhook POST with the app secret: X-Hub-Signature-256: sha256=<hex HMAC of the raw body>. */
export function validSignature(appSecret: string, raw: Buffer, header: string | undefined): boolean {
  if (!header || !header.startsWith('sha256=')) return false;
  const want = crypto.createHmac('sha256', appSecret).update(raw).digest();
  let got: Buffer; try { got = Buffer.from(header.slice(7), 'hex'); } catch { return false; }
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}
