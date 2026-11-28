import pg from 'pg';
import { loadConfig } from './config.ts';
import { migrate } from './db/migrate.ts';
import { openPgliteDatabase } from './db/pglite.ts';

const cmd = process.argv[2];
if (cmd === 'migrate') {
  const config = loadConfig();
  if (config.migrationDatabaseUrl) {
    const c = new pg.Client({ connectionString: config.migrationDatabaseUrl }); await c.connect();
    try { const ran = await migrate({ exec: async s => { await c.query(s); }, query: (s, p) => c.query(s, p as any[]) }, { localShim: false }); console.log(ran.length ? `applied: ${ran.join(', ')}` : 'up to date'); }
    finally { await c.end(); }
  } else {
    if (config.env === 'production') throw new Error('MIGRATION_DATABASE_URL is required in production');
    const db = await openPgliteDatabase(config.dataDir);
    const ran = await migrate({ exec: s => db.lite.exec(s).then(() => {}), query: (s, p) => db.lite.query(s, p as any[]) }, { localShim: true });
    console.log(ran.length ? `applied (local PGlite): ${ran.join(', ')}` : 'up to date (local PGlite)'); await db.close();
  }
} else { console.error('usage: cli.ts migrate'); process.exit(2); }
