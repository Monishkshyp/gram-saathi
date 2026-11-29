# Staging release: migrations 0005 + 0006 + 0007, then deploy — and the live checks that follow

Status: **prepared, nothing applied.** Written 2026-11-29 from the live staging state (read-only queries) and the repository. Do not start until the owner confirms manual testing is finished.

## 0. Current state (read-only, 2026-11-29)
| Item | Value |
|---|---|
| Supabase project | `gram-saathi-v2` (`ijulntuscdgmtgvwtbwi`), connected as `postgres` (owner) through the Supabase MCP |
| Applied migrations | 0001–0004; the `public.schema_migrations` checksums equal `sha256sum` of the repo files (so the runner will accept them) |
| Pending | 0005 `5f5d2da7…daf1`, 0006 `ee99f44a…e5934`, 0007 `286f5a5d…c980d9` |
| Baseline `scripts/verify-schema.sql` on staging | fails exactly the checks 0005/0006 fix (ledger, policy count 42≠43, `pending_blob_deletions` missing, FK not cascade, `conversations:UPDATE`, sequence USAGE) and passes the other four |
| Data that must survive | 9 auth users, 5 cases, 4 documents, 1 conversation, 83 audit rows, 23 ai_usage rows, 4 stored files (bucket `case-documents`) |
| Render | `srv-dc5llq49v7es73b2co8g`, free plan, branch `staging`, auto-deploy; last deploy 2026-11-29 00:39 UTC. Staging branch is behind `main` |

## 1. Preconditions (all must be true)
1. Owner says manual staging testing is finished (otherwise a deploy restarts the server mid-test).
2. CI green on the `main` commit to release. Decide whether PR #85 (auth hardening) ships in this release; if yes it must be merged to `main` first and CI re-run — the migrations do not depend on it.
3. Render env has `SUPABASE_SECRET_KEY` (account deletion needs it) — check **names only** in the dashboard; no new required variables exist (`RETENTION_*` have defaults).
4. Nobody is mid-demo-rehearsal. Announce a 15-minute window.

## 2. Permissions
Migrations need the table/function **owner** (`postgres`). Two ways, equivalent:
- **A. Supabase MCP `apply_migration`** (how 0001–0004 were applied; runs as `postgres`, no secret typed). The ledger row must be inserted in the same call (see below), otherwise `npm run db:migrate` would later try to re-apply the file.
- **B. `MIGRATION_DATABASE_URL=… npm run db:migrate`** on the owner's machine (secret typed only by the owner); the runner writes the ledger itself and verifies checksums.
The web service's `DATABASE_URL` (role `gs_api`) must **not** be used: it cannot and must not alter schema.

## 3. Procedure
1. **Snapshot proof of user data** (read-only): run
   `select (select count(*) from auth.users) u,(select count(*) from public.cases) c,(select count(*) from public.documents) d,(select count(*) from public.family_members) f,(select count(*) from public.messages) m,(select md5(string_agg(id::text, ',' order by id)) from public.documents) doc_ids;` and keep the output. Free-plan Supabase has no point-in-time restore; the migrations are additive/revoke-only so no data copy is needed, and this snapshot proves nothing changed.
2. **Apply 0005** (method A: `apply_migration` name `0005_privacy_retention`, body = the file followed by)
   `insert into public.schema_migrations(name, checksum) values ('0005_privacy_retention.sql','5f5d2da7a9f535ec8f41cc36bc9f27857245bce7c3399054f55b1f018028daf1');`
   The file runs in one transaction; if the FK swap fails everything rolls back.
3. **Apply 0006** the same way (`0006_revoke_sequence_grants`, checksum `ee99f44a5407d994804a4ae4198decfc41727a8e5db9d50467fe813aae2c5934`).
3b. **Apply 0007** the same way (`0007_blob_deletion_guard`, checksum `286f5a5dccc227267fee7edd33316ce8081e71357a24b855e47fc59bbcc980d9`). It adds one column and one yes/no function; nothing existing changes.
4. **Verify**: run `scripts/verify-schema.sql` — **every row must have `ok = true`** (12 checks). Re-run the step-1 snapshot: identical. Run Supabase advisors (`get_advisors` security): no new findings versus before.
5. **Deploy**: merge `main` into `staging` (merge commit, no force-push), push; Render auto-deploys. Watch: Render deploy `live`, `GET /api/health` → `{"ok":true}` (the first request may take ~1 min on the free plan), logs show `retention run` about 90 s after boot with all counts 0 (all data is younger than the 30-day floor).
6. **Smoke** (owner or a demo account): sign in, open a case, reload, Ask Saathi, sign out; then the live checks in section 5.

## 4. Recovery
| Situation | Action |
|---|---|
| 0005/0006/0007 fails to apply | Nothing to do: each file is one transaction and rolls back; fix and retry |
| Verification fails after apply | Do **not** deploy. Fix forward with a new numbered migration (never edit an applied file). Old code keeps working with the new schema |
| Deploy unhealthy | Render dashboard → previous deploy → redeploy (or `git revert` on `staging`). Schema stays; old code is compatible with 0005/0006/0007 |
| Last resort: undo 0006 | `grant usage, select on sequence public.audit_log_id_seq, public.ai_usage_id_seq to authenticated; grant update on public.conversations to authenticated; delete from public.schema_migrations where name='0006_revoke_sequence_grants.sql';` |
| Last resort: undo 0005 (only if `pending_blob_deletions` is empty) | `begin; alter table public.documents drop constraint documents_uploaded_by_fkey; alter table public.documents add constraint documents_uploaded_by_fkey foreign key (uploaded_by) references public.profiles(id); drop function private.erase_audit_references(uuid, uuid[]); drop function private.purge_operational(integer, integer, boolean); drop table public.pending_blob_deletions; revoke usage on schema private from gs_api; delete from public.schema_migrations where name='0005_privacy_retention.sql'; commit;` — account deletion then stops working until re-applied |

## 5. Live checks (need staging; use ONLY synthetic data)
### 5a. Complete account / data / Storage deletion
Prerequisites: sections 3 done; owner's `.env` (never printed). Run on the owner's machine:
`node --env-file=.env scripts/staging-deletion-check.mjs https://gram-saathi-staging.onrender.com` (dry run), then add `--apply`. It creates one account `deltest<time>@demo.gramsaathi.test`, adds a case, family member, input and a synthetic PDF, proves a wrong password deletes nothing, deletes the account, and checks sign-in, the Auth user and the stored file are gone. It prints `userId caseId documentId`; then confirm the database side (read-only SQL, substitute the ids):
```sql
select (select count(*) from auth.users where id='<userId>') auth_user,
       (select count(*) from public.profiles where id='<userId>') profile,
       (select count(*) from public.cases where id='<caseId>') cases,
       (select count(*) from public.documents where id='<documentId>') documents,
       (select count(*) from public.family_members where case_id='<caseId>') family,
       (select count(*) from public.case_inputs where case_id='<caseId>') inputs,
       (select count(*) from storage.objects where name like '<caseId>/%') blobs,
       (select count(*) from public.audit_log where actor_id='<userId>' or case_id='<caseId>') audit_refs,
       (select count(*) from public.pending_blob_deletions where storage_key like '<caseId>/%') queued,
       (select count(*) from public.audit_log where action='account.delete' and at > now() - interval '15 minutes') delete_records;
```
Expected: all `0` except `delete_records = 1`. Also confirm the other 9 users/5 cases/4 documents/4 blobs from section 0 are unchanged.

### 5b. Retention cleanup and failed-file-deletion retry
1. *Dry run* (counts only, no writes) on the owner's machine with the real `DATABASE_URL`: `npm run retention` → expect `applied:false`, all counts 0 on today's data.
2. *Failed deletion queue* — insert two synthetic rows (writes to staging; only after the owner agrees):
   `insert into public.pending_blob_deletions(storage_key, reason) values ('not-a-valid-key','synthetic-test'), (gen_random_uuid()||'/'||gen_random_uuid(),'synthetic-test');`
   Run `npm run retention -- --apply` (or wait for the in-process run, 6 h / first run 90 s after boot). Expected: the valid-format key (object absent → 404 counts as removed) is **deleted**; `not-a-valid-key` stays with `attempts = 1` and `last_error` set. Remove it afterwards: `delete from public.pending_blob_deletions where reason='synthetic-test';`
3. *Aged operational rows* — to prove the purge without waiting 400 days, insert one synthetic `audit_log` row dated 500 days ago (`details->>'synthetic'='true'`), run `--apply`, expect `auditRows ≥ 1` and the row gone. User cases/documents/chats must be unchanged (compare the step-1 snapshot). Known limit: a queue row that reaches 10 failed attempts is never retried again and never auto-removed; it stays visible in `blobsStillPending`.

### 5c. Render cold start (measure, do not assume)
Render's own event log does **not** record free-plan sleep/wake (checked: only deploy events appear), so the only ground truth is a timed request.
1. Leave the service completely idle for 20 minutes (no pinger, no open tabs).
2. `npm run warm -- https://gram-saathi-staging.onrender.com` → record the seconds until the first `{"ok":true}`; repeat 3 times on different idle periods.
3. In a real browser (idle 20 min again): open the site, sign in, and note (a) time to first page, (b) whether the "server is waking" banner appears, (c) that an edit typed during the wait is kept and saved. Record results in `docs/DEPLOYMENT.md` replacing "not measured".
4. Demo warm-up: T-30 and T-10 `npm run warm -- <url>`, then `--keep 90`; confirm with a 20-minute gap that `--keep` prevents sleep (ping every 9 min).
