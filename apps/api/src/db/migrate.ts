import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../config.ts';

export interface Exec { exec(sql: string): Promise<void>; query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>; }
const DIR = path.join(ROOT, 'database/migrations');
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

/** Forward-only runner with checksum verification: an applied file that later changes is an error, never silently skipped. */
export async function migrate(db: Exec, opts: { localShim: boolean }): Promise<string[]> {
  if (opts.localShim) await db.exec(fs.readFileSync(path.join(ROOT, 'database/shims/local_supabase_shim.sql'), 'utf8'));
  await db.exec('create table if not exists public.schema_migrations (name text primary key, checksum text not null, applied_at timestamptz not null default now())');
  const applied = new Map((await db.query('select name, checksum from public.schema_migrations')).rows.map(r => [r.name as string, r.checksum as string]));
  const ran: string[] = [];
  for (const f of fs.readdirSync(DIR).filter(f => /^\d{4}_[a-z0-9_]+\.sql$/.test(f)).sort()) {
    const sql = fs.readFileSync(path.join(DIR, f), 'utf8'); const sum = sha(sql);
    const prev = applied.get(f);
    if (prev) { if (prev !== sum) throw new Error(`migration ${f} was modified after it was applied`); continue; }
    await db.exec('BEGIN');
    try {
      await db.exec(sql);
      await db.query('insert into public.schema_migrations(name, checksum) values ($1,$2)', [f, sum]);
      await db.exec('COMMIT');
    } catch (e) { await db.exec('ROLLBACK'); throw new Error(`migration ${f} failed: ${(e as Error).message}`); }
    ran.push(f);
  }
  return ran;
}
