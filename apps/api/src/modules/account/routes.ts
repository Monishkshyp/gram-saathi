import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import crypto from 'node:crypto';
import type { AuthProvider } from '../../plugins/auth-provider.ts';
import { limitBy, type RateLimiter } from '../../plugins/rate-limit.ts';
import type { SessionApi } from '../../plugins/session.ts';
import type { Database } from '../../db/types.ts';
import type { BlobStorage } from '../../storage/storage.ts';
import { AppError, badRequest, forbidden } from '../../errors.ts';
import { audit } from '../../audit.ts';

export interface AccountDeps { db: Database; provider: AuthProvider; session: SessionApi; limiter: RateLimiter; storage: BlobStorage }

/** What is erased, in words the privacy page and the confirmation dialog repeat. */
export const DELETION_SCOPE = ['your sign-in account', 'every case, land record and family entry', 'every uploaded document and its AI reading', 'every Ask Saathi conversation', 'your AI consent record'] as const;

/**
 * Permanent account deletion. Requires the current password again (a stolen or left-open session cannot erase an account) and the typed word DELETE.
 * Order matters:
 *  1. every stored-file key is written to pending_blob_deletions BEFORE anything irreversible (if that fails, nothing is deleted);
 *  2. the auth user is deleted. Every table references it with ON DELETE CASCADE, so the database part is one atomic step; if it fails
 *     nothing has been removed and the request can simply be repeated (the queued keys stay; retention ignores them while the documents exist);
 *  3. the files are removed; each queue row is dropped once its file is gone, the rest stay queued and are retried by the retention job.
 * If the process dies between steps 1 and 3 the keys are still queued, and retention finishes the job once it sees the account is gone
 * (and never touches a file whose document still exists).
 */
export const accountRoutes = (d: AccountDeps): FastifyPluginAsyncTypebox => async (app) => {
  app.addHook('preHandler', d.session.needAuth);

  app.post('/delete', {
    schema: { body: Type.Object({ password: Type.String({ minLength: 1, maxLength: 128 }), confirm: Type.Literal('DELETE') }, { additionalProperties: false }) },
    // every attempt counts, so the password cannot be guessed through this endpoint
    preHandler: [limitBy(d.limiter, { bucket: 'account_delete_user', max: 5, windowSec: 3600 }, r => r.user?.id)],
  }, async (req, reply) => {
    const uid = req.user!.id, email = req.user!.email;
    if (!email) throw badRequest('Your sign-in has no email address on record, so it cannot be re-verified.');
    await d.provider.signIn(email, req.body.password).catch((e) => {
      if ((e as any)?.status === 429 || (e as any)?.status >= 500) throw e;
      throw forbidden('That password is not correct. Nothing was deleted.', 'reauth_failed');
    });

    // What exists now (through the user's own RLS view), so the reply and the audit record can state exactly what was removed.
    const inventory = await d.db.asUser({ sub: uid }, async q => {
      const n = async (sql: string) => Number((await q.query(sql, [uid])).rows[0]?.n ?? 0);
      const keys = (await q.query('select storage_key from public.documents where uploaded_by = $1 or case_id in (select id from public.cases where owner_id = $1)', [uid])).rows.map((r: any) => String(r.storage_key));
      const caseIds = (await q.query('select id from public.cases where owner_id = $1', [uid])).rows.map((r: any) => String(r.id));
      return {
        keys: [...new Set(keys)], caseIds,
        cases: await n('select count(*)::int n from public.cases where owner_id = $1'),
        conversations: await n('select count(*)::int n from public.conversations where user_id = $1'),
        documents: keys.length,
      };
    });
    // 1. Remember every file BEFORE the account disappears. Failing here is safe: nothing has been deleted yet.
    if (inventory.keys.length) {
      try {
        await (d.db.asService(q => q.query<{ storage_key: string }>("insert into public.pending_blob_deletions(storage_key, reason, last_error) select k, 'account_deletion_pending', 'queued before account deletion' from unnest($1::text[]) k on conflict (storage_key) do nothing returning storage_key", [inventory.keys])));
      } catch (e) {
        req.log.error({ err: (e as Error).message }, 'account deletion not started: could not record stored files');
        throw new AppError(503, 'deletion_not_started', 'We could not start the deletion safely. Nothing was deleted; please try again in a moment.');
      }
    }
    // 2. The irreversible step.
    // If this call fails we cannot tell whether the user was erased (a lost reply or timeout looks the same as a refusal), so the queued keys are NOT withdrawn:
    // after a short grace period retention decides per file, from the database itself (account gone: remove the file; document still there: keep the file, drop the row).
    await d.provider.deleteUser(uid); // one atomic cascade: profile, cases, family, documents (also those uploaded into other cases), extractions, chats, consents

    d.session.revoke(uid);
    d.session.clear(reply);
    // 3. Files. The account is confirmed gone, so rows left behind become ordinary retries.
    let failed = 0;
    for (const key of inventory.keys) {
      try {
        await d.storage.delete(key);
        await d.db.asService(q => q.query('delete from public.pending_blob_deletions where storage_key = $1', [key])).catch(() => {}); // a leftover row is harmless: retention finds the file already gone
      } catch (e) {
        failed++;
        await d.db.asService(q => q.query("insert into public.pending_blob_deletions(storage_key, reason, last_error) values ($1,'account_deleted',$2) on conflict (storage_key) do update set reason = 'account_deleted', last_error = excluded.last_error", [key, String((e as Error).message).slice(0, 200)])).catch(() => {});
      }
    }
    // Earlier security-log rows stop pointing at the erased user and cases (pseudonymous ids would otherwise outlive the account).
    await d.db.asService(q => q.query('select private.erase_audit_references($1, $2::uuid[])', [uid, inventory.caseIds])).catch(e => req.log.error({ err: (e as Error).message }, 'audit references not cleared'));
    // No user id is stored: the account no longer exists. A short one-way reference lets support match a user's own report to this record.
    await audit(d.db, {}, 'account.delete', { userRef: crypto.createHash('sha256').update(uid).digest('hex').slice(0, 12), cases: inventory.cases, conversations: inventory.conversations, documents: inventory.documents, filesQueuedForRetry: failed });
    if (failed) req.log.error({ failed }, 'account deleted; some stored files are queued for retry');
    return { ok: true, deleted: { cases: inventory.cases, conversations: inventory.conversations, documents: inventory.documents }, filesQueuedForRetry: failed, scope: DELETION_SCOPE };
  });
};
