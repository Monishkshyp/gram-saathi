import pg from 'pg';
import { type Claims, type Database, type Queryable, claimsSql } from './types.ts';
pg.types.setTypeParser(1082, (v: string) => v); // DATE stays 'YYYY-MM-DD' (no timezone shifting of calendar dates)

export function openPgDatabase(url: string, max: number): Database & { pool: pg.Pool } {
  const pool = new pg.Pool({ connectionString: url, max, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 10_000 });
  pool.on('error', () => { /* idle client errors must not crash the process */ });
  async function run<T>(prepare: (c: pg.PoolClient) => Promise<void>, fn: (q: Queryable) => Promise<T>): Promise<T> {
    const c = await pool.connect();
    let broken = false;
    try {
      await c.query('BEGIN');
      await prepare(c);
      const out = await fn({ query: (t, p) => c.query(t, p as any[]) as any });
      await c.query('COMMIT');
      return out;
    } catch (e) {
      try { await c.query('ROLLBACK'); } catch { broken = true; }
      throw e;
    } finally {
      c.release(broken || undefined); // a connection whose ROLLBACK failed is destroyed, never reused
    }
  }
  return {
    kind: 'pg', pool,
    asUser: (claims: Claims, fn) => run(async c => {
      await c.query('SET LOCAL ROLE authenticated');
      const s = claimsSql(claims); await c.query(s.sql, s.params);
    }, fn),
    asService: (fn) => run(async () => {}, fn),
    close: () => pool.end(),
  };
}

/** Fails fast if the request-time role could bypass RLS. */
export async function assertRestrictedRole(db: Database, allowPrivileged: boolean): Promise<string[]> {
  const notes: string[] = [];
  await db.asService(async q => {
    const r = (await q.query<{ u: string; rolsuper: boolean; rolbypassrls: boolean }>(
      'select current_user as u, rolsuper, rolbypassrls from pg_roles where rolname = current_user')).rows[0];
    if (!r) throw new Error('cannot inspect database role');
    if (r.rolsuper || r.rolbypassrls) {
      if (!allowPrivileged) throw new Error(`database role "${r.u}" can bypass RLS; use the restricted gs_api role`);
      notes.push(`WARNING: database role "${r.u}" can bypass RLS (allowed in development only)`);
    }
  });
  return notes;
}
