# Database

Postgres on Supabase (project `gram-saathi-v2`); PGlite (embedded Postgres) for local development and tests. Schema = the numbered, forward-only files in `database/migrations/`. This page reflects the code as of 2026-11-29; the column lists were generated from the migrated schema.

## Migrations
| File | What it does |
|---|---|
| `0001_core.sql` | All tables, FKs, CHECKs, indexes |
| `0002_security.sql` | RLS on every table, policies, grants, `private` helper functions, `schema_migrations` ledger, `gs_api` role |
| `0003_default_privileges.sql` | Neutralises Supabase default grants for objects created later |
| `0004_extraction_quality.sql` | Readability / detected-kind / language columns on `document_extractions` |
| `0005_privacy_retention.sql` | `pending_blob_deletions`, `private.purge_operational`, `private.erase_audit_references`, FK changes for account deletion |
| `0006_revoke_sequence_grants.sql` | Removes unused sequence grants and a dead `UPDATE` grant on `conversations` |
| `0007_blob_deletion_guard.sql` | `pending_blob_deletions.last_attempt_at`; `private.storage_key_in_use(text)` (true/false only) so retention never removes a file whose document still exists |

**Applied state (staging Supabase, 2026-11-29 18:15 IST, owner-approved):** 0001–0007 applied through the MCP with ledger rows and checksums matching the repo; `scripts/verify-schema.sql` returned 12/12 true; a before/after snapshot of users, cases, documents, messages, audit rows and stored files was identical.

Runner (`apps/api/src/db/migrate.ts`): applies files in name order, each in one transaction, records name + SHA-256 in `public.schema_migrations`. Re-running applies nothing; editing an applied file is an error ("modified after it was applied"). Both are tested in `migrations.test.ts`. Never edit an applied file: add a new one.

Apply: `npm run db:migrate` — with `MIGRATION_DATABASE_URL` set it uses that (an owner-level connection); without it, development uses the local PGlite store in `.local/`; production refuses to run without it. `npm run db:seed` is **not implemented** (the script has been removed); demo data is created with `npm run demo:accounts` (see DEMO.md).

## Tables
Types: `?` = nullable. All primary keys are `uuid` unless noted. Timestamps are `timestamptz`.
| Table | Columns |
|---|---|
| `ai_usage` | id bigint, user_id uuid?, case_id uuid?, kind text, provider text?, model text?, input_tokens integer?, output_tokens integer?, latency_ms integer?, status text, created_at timestamptz, last_attempt_at timestamptz? |
| `audit_log` | id bigint, at timestamptz, actor_id uuid?, case_id uuid?, action text, details jsonb |
| `case_inputs` | case_id uuid, module text, schema_version integer, data jsonb, version integer, updated_at timestamptz |
| `case_members` | case_id uuid, user_id uuid, role text, is_active boolean, created_at timestamptz |
| `cases` | id uuid, owner_id uuid, name text, status text, primary_language text, jurisdiction_state text, applicant_name text, applicant_id_name text, applicant_relation text, applicant_phone text, owner_deceased boolean, deceased_name text, death_date date?, version integer, created_at timestamptz, updated_at timestamptz |
| `consents` | id uuid, user_id uuid, purpose text, notice_version text, granted boolean, created_at timestamptz |
| `conversations` | id uuid, case_id uuid, user_id uuid, title text?, created_at timestamptz, updated_at timestamptz |
| `document_extractions` | id uuid, document_id uuid, case_id uuid, status text, provider text?, model text?, summary text?, error_code text?, created_at timestamptz, completed_at timestamptz?, readable boolean?, quality_note text?, detected_kind text?, language text? |
| `documents` | id uuid, case_id uuid, uploaded_by uuid, title text, kind text, storage_key text, mime_type text, byte_size bigint, sha256 text, status text, synthetic boolean, created_at timestamptz, updated_at timestamptz |
| `extraction_fields` | extraction_id uuid, kind text, key text, value text, confidence numeric?, state text |
| `family_members` | id uuid, case_id uuid, parent_id uuid?, name text, relation text, alive boolean, away boolean, doc_status text, claimant boolean, phone text, created_at timestamptz, updated_at timestamptz |
| `land_record_fields` | land_record_id uuid, key text, value text, source text, confidence numeric?, updated_by uuid?, updated_at timestamptz |
| `land_records` | id uuid, case_id uuid, created_at timestamptz, updated_at timestamptz |
| `messages` | id uuid, conversation_id uuid, role text, content text, degraded boolean, provider text?, model text?, created_at timestamptz |
| `pending_blob_deletions` | storage_key text, reason text, attempts integer, last_error text?, created_at timestamptz |
| `profiles` | id uuid, email text?, full_name text?, preferred_language text, village text?, district text?, state_code text?, created_at timestamptz, updated_at timestamptz |
| `rate_limits` | bucket text, key text, window_start timestamptz, hits integer |
| `schema_migrations` | name text, checksum text, applied_at timestamptz |

Notable constraints: `cases.version` and `case_inputs.version` drive optimistic concurrency; `case_inputs.module` ∈ `housing, pmay, scheme_profile, money, value, consents, checks` and `data` must be a JSON object ≤ 64 KB; `documents.mime_type` ∈ PDF/JPEG/PNG/WebP, `byte_size` ≤ 10 MB, `storage_key` is `<caseId>/<documentId>` and unique; `messages.content` ≤ 20 000 chars; `extraction_fields.state` ∈ `proposed, confirmed, rejected`.

## Relationships and deletion
`profiles.id` references `auth.users(id)` (cascade). Everything a person owns hangs off `profiles`/`cases` with `ON DELETE CASCADE`: `cases` → `case_members`, `land_records` → `land_record_fields`, `family_members`, `documents` → `document_extractions` → `extraction_fields`, `case_inputs`, `conversations` → `messages`. `family_members.parent_id` and `land_record_fields.updated_by` are `SET NULL`. `ai_usage.user_id/case_id` are `SET NULL` (counters survive without identity). `audit_log` has no FK; account deletion anonymises its `actor_id`/`case_id` references through `private.erase_audit_references`. Deleting the Auth user therefore removes all user content in one transaction (`privacy.test.ts`).

Indexes beyond primary keys: `ai_usage_user_day_idx`, `case_members_user_idx`, `cases_owner_idx`, `consents_user_idx`, `conversations_case_idx`, `documents_case_idx`, `documents_storage_key_key` (unique), `family_members_case_idx`, `land_records_case_id_key` (unique), `messages_conv_idx`.

## Access model (row-level security)
- RLS is enabled on every table except the `schema_migrations` ledger, which no API role can touch (`migrations.test.ts`).
- Users act as role `authenticated`: the API opens a transaction, sets the user id **transaction-locally** and queries under RLS (`db.asUser`). Nothing survives commit/rollback on a pooled connection (`rls.test.ts`, `pg-pool.test.ts`).
- Policies (43 in total, pinned by test): members may **read** case data; only the case **owner** may insert/update/delete; conversations and consents are private to their user; `case_members` is read-only to users. Members cannot be added through the API yet (no route), so in practice every case has only its owner.
- The API's own database role `gs_api` is not superuser, has no BYPASSRLS, cannot read user data, and may only: read/write `rate_limits` and `pending_blob_deletions`, insert into `audit_log` and `ai_usage`, execute `private.purge_operational` and `private.erase_audit_references`. `anon` has nothing.
- Exact grants per table are asserted in `migrations.test.ts` (`GRANTS`); any change must update that table in the same commit.
- Helper functions in schema `private` are `SECURITY DEFINER` with `search_path` pinned to empty (tested).

## Retention
See `docs/PRIVACY.md`. Operational tables only: `audit_log` 400 days, `ai_usage` 180 days, `rate_limits` 1 day (`private.purge_operational`, floor 30 days). User content is never expired automatically.
