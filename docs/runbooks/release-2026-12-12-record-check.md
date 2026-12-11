# Release: record check (migration 0009 + feat/proof-engine) — 12 Dec 2026

## What changes
- Database (Supabase project `gram-saathi-v2`, ref `ijulntuscdgmtgvwtbwi`, the only active project; staging): migration
  `0009_record_check_inputs.sql` widens the `case_inputs.module` check constraint to also allow `'proof'`.
  No table, column or row is created, changed or deleted.
- Code: `feat/proof-engine` merged into `staging`; Render service `gram-saathi-staging` auto-deploys it.

## State before (recorded 12 Dec 2026, ~01:50 IST)
- Ledger `public.schema_migrations`: 0001…0008 (0008 checksum 57ccd18c157b…).
- `case_inputs_module_check`: `module = ANY (ARRAY['housing','pmay','scheme_profile','money','value','consents','checks'])`.
- `case_inputs` rows: housing 1, money 4 (no `proof` rows).
- Remote `staging` = `7ebc6a4`; Render live deploy `dep-dce55a68bjmc7392td80` (commit 7ebc6a4).

## Backup
The migration only replaces one CHECK constraint; existing rows are not touched, so the recovery path is the SQL below
(no data restore needed). Supabase's own project backups are managed in the Supabase dashboard (plan-dependent; not verified from here).

## Roll back the code (fast, no data risk)
1. Render dashboard → gram-saathi-staging → Deploys → on `dep-dce55a68bjmc7392td80` (commit 7ebc6a4) choose **Rollback**,
   or `git push origin 7ebc6a4:staging --force-with-lease` (ask the owner first).
2. The old code never reads or writes the `proof` module, so the widened constraint is harmless to leave in place.

## Roll back the database (only if really needed)
```sql
begin;
delete from public.case_inputs where module = 'proof';   -- removes any saved record-check answers
alter table public.case_inputs drop constraint case_inputs_module_check;
alter table public.case_inputs add constraint case_inputs_module_check
  check (module in ('housing','pmay','scheme_profile','money','value','consents','checks'));
delete from public.schema_migrations where name = '0009_record_check_inputs.sql';
commit;
```
Do this only after the code is rolled back, otherwise signed-in users' record-check answers fail to save.
