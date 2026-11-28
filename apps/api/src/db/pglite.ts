import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { type Claims, type Database, type Queryable, claimsSql } from './types.ts';

export interface PgliteDatabase extends Database { lite: PGlite }

/** Embedded Postgres for local development and tests. Runs as superuser, so every request transaction drops to a real role. */
export async function openPgliteDatabase(dataDir?: string): Promise<PgliteDatabase> {
  let dir: string | undefined;
  if (dataDir) { dir = path.join(dataDir, 'pgdata'); fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); }
  const lite = new PGlite(dir);
  await lite.waitReady;
  async function run<T>(role: string, claims: Claims | null, fn: (q: Queryable) => Promise<T>): Promise<T> {
    return lite.transaction(async tx => {
      await tx.query(`SET LOCAL ROLE ${role}`);
      if (claims) { const s = claimsSql(claims); await tx.query(s.sql, s.params); }
      return fn({ query: (t, p) => tx.query(t, p as any[]) as any });
    });
  }
  return {
    kind: 'pglite', lite,
    asUser: (claims, fn) => run('authenticated', claims, fn),
    asService: (fn) => run('gs_api', null, fn),
    close: () => lite.close(),
  };
}
