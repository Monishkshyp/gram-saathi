import fs from 'node:fs';
import path from 'node:path';

export interface BlobStorage {
  put(key: string, data: Buffer): Promise<void>;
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
