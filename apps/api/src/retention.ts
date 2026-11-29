import type { Database } from './db/types.ts';
import type { BlobStorage } from './storage/storage.ts';

export interface RetentionConfig { retentionAuditDays: number; retentionAiUsageDays: number; retentionIntervalHours: number }
export interface RetentionResult { applied: boolean; auditRows: number; usageRows: number; rateLimitRows: number; blobsRetried: number; blobsRemoved: number; blobsStillPending: number }
const MAX_ATTEMPTS = 10;

/**
 * Operational cleanup only. It never touches cases, documents, conversations or accounts: those are removed only when their owner
 * deletes them (or deletes the account). It purges old audit and AI-usage records through a bounded database function, drops expired
 * rate-limit windows, and retries stored files whose deletion failed earlier. With apply=false it only counts.
 */
export async function runRetention(db: Database, storage: BlobStorage, cfg: RetentionConfig, apply: boolean): Promise<RetentionResult> {
  const purge = await db.asService(async q => (await q.query('select audit_rows::int a, usage_rows::int u from private.purge_operational($1,$2,$3)', [cfg.retentionAuditDays, cfg.retentionAiUsageDays, apply])).rows[0]);
  const rl = await db.asService(async q => apply
    ? (await q.query("delete from public.rate_limits where window_start < now() - interval '1 day'")).rowCount ?? 0
    : Number((await q.query("select count(*)::int n from public.rate_limits where window_start < now() - interval '1 day'")).rows[0]?.n ?? 0));
  const pending = (await db.asService(q => q.query('select storage_key from public.pending_blob_deletions where attempts < $1 order by created_at limit 200', [MAX_ATTEMPTS]))).rows.map((r: any) => String(r.storage_key));
  let removed = 0;
  if (apply) for (const key of pending) {
    try { await storage.delete(key); await db.asService(q => q.query('delete from public.pending_blob_deletions where storage_key = $1', [key])); removed++; }
    catch (e) { await db.asService(q => q.query('update public.pending_blob_deletions set attempts = attempts + 1, last_error = $2 where storage_key = $1', [key, String((e as Error).message).slice(0, 200)])); }
  }
  const left = Number((await db.asService(q => q.query('select count(*)::int n from public.pending_blob_deletions'))).rows[0]?.n ?? 0);
  return { applied: apply, auditRows: purge?.a ?? 0, usageRows: purge?.u ?? 0, rateLimitRows: rl, blobsRetried: apply ? pending.length : 0, blobsRemoved: removed, blobsStillPending: left };
}

/** In-process schedule (no paid cron service). Every step is idempotent, so two instances running at once is harmless. Returns a stop function. */
export function startRetention(db: Database, storage: BlobStorage, cfg: RetentionConfig, log: { info: (o: object, m: string) => void; error: (o: object, m: string) => void }): () => void {
  if (cfg.retentionIntervalHours <= 0) return () => {};
  const tick = async () => {
    try {
      log.info(await runRetention(db, storage, cfg, true), 'retention run');
    } catch (e) { log.error({ err: (e as Error).message }, 'retention run failed'); }
  };
  const first = setTimeout(() => void tick(), 90_000); first.unref();
  const every = setInterval(() => void tick(), cfg.retentionIntervalHours * 3_600_000); every.unref();
  return () => { clearTimeout(first); clearInterval(every); };
}
