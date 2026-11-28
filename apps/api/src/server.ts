import { loadConfig } from './config.ts';
import { buildApp } from './app.ts';
import { openDatabase } from './db/open.ts';
import { assertRestrictedRole } from './db/pg.ts';

const config = loadConfig();
const { db, close } = await openDatabase(config, { migrateLocal: config.env !== 'production' });
for (const n of await assertRestrictedRole(db, config.allowPrivilegedDbRole)) console.warn(n);
const app = await buildApp({ config, db });
const stop = async (sig: string) => { app.log.info({ sig }, 'shutting down'); await app.close(); await close(); process.exit(0); };
process.on('SIGTERM', () => void stop('SIGTERM')); process.on('SIGINT', () => void stop('SIGINT'));
await app.listen({ port: config.port, host: config.host });
