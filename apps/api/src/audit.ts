import type { Database } from './db/types.ts';
export async function audit(db: Database, who: { actor?: string; caseId?: string }, action: string, details: Record<string, unknown> = {}) {
  try {
    await db.asService(q => q.query('insert into public.audit_log(actor_id, case_id, action, details) values ($1,$2,$3,$4)',
      [who.actor ?? null, who.caseId ?? null, action, JSON.stringify(details)]));
  } catch { /* auditing must never break the request; failures are logged by the caller's logger elsewhere */ }
}
