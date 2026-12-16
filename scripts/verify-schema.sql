-- Read-only verification of the database against the reviewed design (migrations 0001-0010). Safe to run on staging: SELECT only.
-- Returns one row per check; every `ok` must be true after migrations 0005 and 0006 are applied. Mirrors apps/api/test/migrations.test.ts.
with expected_grants(tbl, role, priv) as (values
  ('ai_usage','authenticated','SELECT'),('ai_usage','gs_api','INSERT'),('audit_log','gs_api','INSERT'),
  ('case_inputs','authenticated','DELETE'),('case_inputs','authenticated','INSERT'),('case_inputs','authenticated','SELECT'),('case_inputs','authenticated','UPDATE'),
  ('case_members','authenticated','SELECT'),
  ('cases','authenticated','DELETE'),('cases','authenticated','INSERT'),('cases','authenticated','SELECT'),('cases','authenticated','UPDATE'),
  ('consents','authenticated','INSERT'),('consents','authenticated','SELECT'),
  ('conversations','authenticated','DELETE'),('conversations','authenticated','INSERT'),('conversations','authenticated','SELECT'),
  ('document_extractions','authenticated','DELETE'),('document_extractions','authenticated','INSERT'),('document_extractions','authenticated','SELECT'),('document_extractions','authenticated','UPDATE'),
  ('documents','authenticated','DELETE'),('documents','authenticated','INSERT'),('documents','authenticated','SELECT'),('documents','authenticated','UPDATE'),
  ('extraction_fields','authenticated','INSERT'),('extraction_fields','authenticated','SELECT'),('extraction_fields','authenticated','UPDATE'),
  ('family_consents','authenticated','INSERT'),('family_consents','authenticated','SELECT'),
  ('family_members','authenticated','DELETE'),('family_members','authenticated','INSERT'),('family_members','authenticated','SELECT'),('family_members','authenticated','UPDATE'),
  ('land_record_fields','authenticated','DELETE'),('land_record_fields','authenticated','INSERT'),('land_record_fields','authenticated','SELECT'),('land_record_fields','authenticated','UPDATE'),
  ('land_records','authenticated','SELECT'),
  ('messages','authenticated','INSERT'),('messages','authenticated','SELECT'),
  ('pending_blob_deletions','gs_api','DELETE'),('pending_blob_deletions','gs_api','INSERT'),('pending_blob_deletions','gs_api','SELECT'),('pending_blob_deletions','gs_api','UPDATE'),
  ('profiles','authenticated','SELECT'),('profiles','authenticated','UPDATE'),
  ('rate_limits','gs_api','DELETE'),('rate_limits','gs_api','INSERT'),('rate_limits','gs_api','SELECT'),('rate_limits','gs_api','UPDATE'),
  ('wa_seen_messages','gs_api','DELETE'),('wa_seen_messages','gs_api','INSERT'),('wa_seen_messages','gs_api','SELECT'),('wa_seen_messages','gs_api','UPDATE'),
  ('wa_sessions','gs_api','DELETE'),('wa_sessions','gs_api','INSERT'),('wa_sessions','gs_api','SELECT'),('wa_sessions','gs_api','UPDATE')),
actual_grants as (
  select table_name::text tbl, grantee::text role, privilege_type::text priv from information_schema.role_table_grants
  where table_schema = 'public' and grantee in ('anon', 'authenticated', 'gs_api', 'PUBLIC')),
checks(name, ok, detail) as (
  select 'ledger has 0001..0010 in order',
    (select array_agg(name order by name) from public.schema_migrations) = array['0001_core.sql','0002_security.sql','0003_default_privileges.sql','0004_extraction_quality.sql','0005_privacy_retention.sql','0006_revoke_sequence_grants.sql','0007_blob_deletion_guard.sql','0008_saathi_mitra.sql','0009_record_check_inputs.sql','0010_whatsapp_sessions.sql'],
    (select string_agg(name, ', ' order by name) from public.schema_migrations)
  union all select 'every public table except the ledger has RLS enabled',
    not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity and c.relname <> 'schema_migrations'),
    (select string_agg(relname, ', ') from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity)
  union all select 'policy count is 48', (select count(*) from pg_policies where schemaname = 'public') = 48, (select count(*)::text from pg_policies where schemaname = 'public')
  union all select 'no table privilege beyond the reviewed matrix',
    not exists (select 1 from (select tbl, role, priv from actual_grants except select tbl, role, priv from expected_grants) x),
    (select string_agg(tbl || ':' || role || ':' || priv, ', ') from (select tbl, role, priv from actual_grants except select tbl, role, priv from expected_grants) x)
  union all select 'no reviewed privilege missing',
    not exists (select 1 from (select tbl, role, priv from expected_grants except select tbl, role, priv from actual_grants) x),
    (select string_agg(tbl || ':' || role || ':' || priv, ', ') from (select tbl, role, priv from expected_grants except select tbl, role, priv from actual_grants) x)
  union all select 'identity sequences usable only by gs_api',
    not has_sequence_privilege('anon', 'public.audit_log_id_seq', 'USAGE') and not has_sequence_privilege('authenticated', 'public.audit_log_id_seq', 'USAGE')
    and not has_sequence_privilege('anon', 'public.ai_usage_id_seq', 'USAGE') and not has_sequence_privilege('authenticated', 'public.ai_usage_id_seq', 'USAGE')
    and has_sequence_privilege('gs_api', 'public.audit_log_id_seq', 'USAGE') and has_sequence_privilege('gs_api', 'public.ai_usage_id_seq', 'USAGE'), null
  union all select 'documents.uploaded_by cascades with the user',
    (select confdeltype from pg_constraint where conname = 'documents_uploaded_by_fkey') = 'c', (select pg_get_constraintdef(oid) from pg_constraint where conname = 'documents_uploaded_by_fkey')
  union all select 'pending_blob_deletions exists with RLS', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.pending_blob_deletions')), false), null
  union all select 'gs_api may execute exactly the three privacy functions (0005, 0007)',
    to_regprocedure('private.purge_operational(integer,integer,boolean)') is not null and to_regprocedure('private.erase_audit_references(uuid,uuid[])') is not null and to_regprocedure('private.storage_key_in_use(text)') is not null
    and has_function_privilege('gs_api', to_regprocedure('private.storage_key_in_use(text)'), 'EXECUTE') and not has_function_privilege('authenticated', to_regprocedure('private.storage_key_in_use(text)'), 'EXECUTE')
    and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'pending_blob_deletions' and column_name = 'last_attempt_at')
    and has_function_privilege('gs_api', to_regprocedure('private.purge_operational(integer,integer,boolean)'), 'EXECUTE')
    and has_function_privilege('gs_api', to_regprocedure('private.erase_audit_references(uuid,uuid[])'), 'EXECUTE')
    and not has_function_privilege('authenticated', to_regprocedure('private.purge_operational(integer,integer,boolean)'), 'EXECUTE')
    and not has_function_privilege('anon', to_regprocedure('private.erase_audit_references(uuid,uuid[])'), 'EXECUTE'), null
  union all select 'gs_api is not superuser and has no BYPASSRLS', exists (select 1 from pg_roles where rolname = 'gs_api' and not rolsuper and not rolbypassrls), null
  union all select 'every SECURITY DEFINER function in private/public pins search_path',
    not exists (select 1 from pg_proc p where p.pronamespace in ('private'::regnamespace, 'public'::regnamespace) and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
    (select string_agg(proname, ', ') from pg_proc p where p.pronamespace in ('private'::regnamespace, 'public'::regnamespace) and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%'))
  union all select 'anon cannot use schema private or create in public',
    not has_schema_privilege('anon', 'private', 'USAGE') and not has_schema_privilege('anon', 'public', 'CREATE') and not has_schema_privilege('authenticated', 'public', 'CREATE'), null)
select name, ok, detail from checks order by ok, name;
