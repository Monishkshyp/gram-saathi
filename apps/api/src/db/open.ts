import type { Config } from '../config.ts';
import type { Database } from './types.ts';
import { openPgDatabase } from './pg.ts';
import { openPgliteDatabase } from './pglite.ts';
import { migrate } from './migrate.ts';

/** Request-time database. PGlite (dev/test) when DATABASE_URL is unset; real Postgres otherwise. */
export async function openDatabase(config: Config, opts: { migrateLocal: boolean }): Promise<{ db: Database; close: () => Promise<void> }> {
  if (config.databaseUrl) { const db = openPgDatabase(config.databaseUrl, config.dbPoolMax); return { db, close: () => db.close() }; }
  if (config.env === 'production') throw new Error('DATABASE_URL is required in production');
  const db = await openPgliteDatabase(config.dataDir);
  if (opts.migrateLocal) await migrate({ exec: s => db.lite.exec(s).then(() => {}), query: (s, p) => db.lite.query(s, p as any[]) }, { localShim: true });
  return { db, close: () => db.close() };
}
