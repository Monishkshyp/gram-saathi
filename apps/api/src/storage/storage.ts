import fs from 'node:fs';
import path from 'node:path';

export interface BlobStorage {
  put(key: string, data: Buffer, mime?: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
}
const KEY_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const assertKey = (k: string) => { if (!KEY_RE.test(k)) throw new Error('invalid storage key'); };

/** Development/test adapter. Production uses a private Supabase Storage bucket (adapter to follow); never a public path. */
export class LocalStorage implements BlobStorage {
  constructor(private root: string) { fs.mkdirSync(root, { recursive: true, mode: 0o700 }); }
  private file(k: string) { assertKey(k); return path.join(this.root, k); }
  async put(k: string, d: Buffer) { const f = this.file(k); fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 }); fs.writeFileSync(f, d, { mode: 0o600, flag: 'wx' }); }
  async get(k: string) { try { return fs.readFileSync(this.file(k)); } catch { return null; } }
  async delete(k: string) { fs.rmSync(this.file(k), { force: true }); }
}
export class MemoryStorage implements BlobStorage {
  m = new Map<string, Buffer>();
  async put(k: string, d: Buffer) { assertKey(k); this.m.set(k, d); }
  async get(k: string) { assertKey(k); return this.m.get(k) ?? null; }
  async delete(k: string) { this.m.delete(k); }
}

/** Private Supabase Storage bucket, reached only from this server with the secret key. Nothing in the browser ever receives a storage URL. */
export class SupabaseStorage implements BlobStorage {
  constructor(private baseUrl: string, private secretKey: string, private bucket: string, private fetchImpl: typeof fetch = fetch) {}
  private url(kind: 'object' | 'authenticated', key: string) { assertKey(key); return `${this.baseUrl}/storage/v1/${kind === 'object' ? 'object' : 'object/authenticated'}/${encodeURIComponent(this.bucket)}/${key}`; }
  // The secret key travels ONLY in the apikey header (Supabase rejects it as a Bearer token, and URLs are logged).
  private async call(url: string, init: RequestInit): Promise<Response> {
    let res: Response;
    try { res = await this.fetchImpl(url, { ...init, headers: { apikey: this.secretKey, ...(init.headers as Record<string, string> | undefined) }, signal: AbortSignal.timeout(30_000) }); }
    catch { throw new Error('storage unavailable'); }
    return res;
  }
  async put(key: string, data: Buffer, mime = 'application/octet-stream') {
    const res = await this.call(this.url('object', key), { method: 'POST', body: new Uint8Array(data), headers: { 'content-type': mime, 'x-upsert': 'false', 'cache-control': 'private, max-age=0' } });
    if (!res.ok) { await res.body?.cancel().catch(() => {}); throw new Error(`storage put failed (${res.status})`); }
  }
  async get(key: string) {
    const res = await this.call(this.url('authenticated', key), { method: 'GET' });
    if (res.status === 404 || res.status === 400) { await res.body?.cancel().catch(() => {}); return null; }
    if (!res.ok) { await res.body?.cancel().catch(() => {}); throw new Error(`storage get failed (${res.status})`); }
    return Buffer.from(await res.arrayBuffer());
  }
  async delete(key: string) {
    const res = await this.call(this.url('object', key), { method: 'DELETE' });
    await res.body?.cancel().catch(() => {});
    if (!res.ok && res.status !== 404) throw new Error(`storage delete failed (${res.status})`);
  }
}
