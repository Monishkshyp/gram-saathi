-- Authorization helpers, RLS policies, least-privilege grants, restricted API role.
create function private.is_case_member(p_case_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.case_members cm where cm.case_id = p_case_id and cm.user_id = (select auth.uid()) and cm.is_active)
$$;
create function private.is_case_owner(p_case_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cases c where c.id = p_case_id and c.owner_id = (select auth.uid()))
$$;
create function private.is_conversation_participant(p_conversation_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversations cv where cv.id = p_conversation_id and cv.user_id = (select auth.uid())
                 and private.is_case_member(cv.case_id))
$$;
create function private.land_record_case(p_land_record_id uuid) returns uuid language sql stable security definer set search_path = '' as $$
  select case_id from public.land_records where id = p_land_record_id
$$;
create function private.extraction_case(p_extraction_id uuid) returns uuid language sql stable security definer set search_path = '' as $$
  select case_id from public.document_extractions where id = p_extraction_id
$$;

do $$ declare t text; begin
  foreach t in array array['profiles','cases','case_members','land_records','land_record_fields','family_members','documents','document_extractions','extraction_fields','case_inputs','conversations','messages','ai_usage','consents','audit_log','rate_limits'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- profiles: own row only
create policy profiles_select_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- cases
create policy cases_select on public.cases for select to authenticated using (owner_id = (select auth.uid()) or private.is_case_member(id));
create policy cases_insert on public.cases for insert to authenticated with check (owner_id = (select auth.uid()));
create policy cases_update_owner on public.cases for update to authenticated using (private.is_case_owner(id)) with check (owner_id = (select auth.uid()));
create policy cases_delete_owner on public.cases for delete to authenticated using (private.is_case_owner(id));
-- case_members: members can see the roster; changes go through owner-only path (future)
create policy case_members_select on public.case_members for select to authenticated using (private.is_case_member(case_id));
-- case-scoped children: read for members, write for owner
do $$ declare t text; begin
  foreach t in array array['family_members','document_extractions','case_inputs'] loop
    execute format('create policy %I on public.%I for select to authenticated using (private.is_case_member(case_id))', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (private.is_case_owner(case_id))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (private.is_case_owner(case_id)) with check (private.is_case_owner(case_id))', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (private.is_case_owner(case_id))', t || '_delete', t);
  end loop;
end $$;
create policy documents_select on public.documents for select to authenticated using (private.is_case_member(case_id));
create policy documents_insert on public.documents for insert to authenticated with check (private.is_case_owner(case_id) and uploaded_by = (select auth.uid()));
create policy documents_update on public.documents for update to authenticated using (private.is_case_owner(case_id)) with check (private.is_case_owner(case_id));
create policy documents_delete on public.documents for delete to authenticated using (private.is_case_owner(case_id));
create policy land_records_select on public.land_records for select to authenticated using (private.is_case_member(case_id));
create policy land_record_fields_select on public.land_record_fields for select to authenticated using (private.is_case_member(private.land_record_case(land_record_id)));
create policy land_record_fields_insert on public.land_record_fields for insert to authenticated with check (private.is_case_owner(private.land_record_case(land_record_id)));
create policy land_record_fields_update on public.land_record_fields for update to authenticated using (private.is_case_owner(private.land_record_case(land_record_id))) with check (private.is_case_owner(private.land_record_case(land_record_id)));
create policy land_record_fields_delete on public.land_record_fields for delete to authenticated using (private.is_case_owner(private.land_record_case(land_record_id)));
create policy extraction_fields_select on public.extraction_fields for select to authenticated using (private.is_case_member(private.extraction_case(extraction_id)));
create policy extraction_fields_insert on public.extraction_fields for insert to authenticated with check (private.is_case_owner(private.extraction_case(extraction_id)));
create policy extraction_fields_update on public.extraction_fields for update to authenticated using (private.is_case_owner(private.extraction_case(extraction_id))) with check (private.is_case_owner(private.extraction_case(extraction_id)));
-- conversations/messages: the participant only
create policy conversations_select on public.conversations for select to authenticated using (user_id = (select auth.uid()) and private.is_case_member(case_id));
create policy conversations_insert on public.conversations for insert to authenticated with check (user_id = (select auth.uid()) and private.is_case_member(case_id));
create policy conversations_delete on public.conversations for delete to authenticated using (user_id = (select auth.uid()));
create policy messages_select on public.messages for select to authenticated using (private.is_conversation_participant(conversation_id));
create policy messages_insert on public.messages for insert to authenticated with check (private.is_conversation_participant(conversation_id));
-- consents: own rows, insert-only history
create policy consents_select on public.consents for select to authenticated using (user_id = (select auth.uid()));
create policy consents_insert on public.consents for insert to authenticated with check (user_id = (select auth.uid()));
-- ai_usage: own rows readable (for quota display); written by the API service path
create policy ai_usage_select on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));
-- audit_log, rate_limits: no policy for authenticated => no access

-- Restricted API login role. NOINHERIT: it holds no table privileges of its own except those granted below;
-- request handlers elevate per transaction with SET LOCAL ROLE authenticated. Password is set out-of-band (never in git).
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'gs_api') then
    create role gs_api login noinherit nosuperuser nobypassrls nocreatedb nocreaterole;
  end if;
end $$;
grant authenticated to gs_api;
grant usage on schema public to gs_api, authenticated;
grant usage on schema private to authenticated;
revoke all on all tables in schema public from public, anon, authenticated, gs_api;
revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.cases, public.family_members, public.documents, public.case_inputs, public.land_record_fields, public.conversations to authenticated;
grant select on public.case_members, public.land_records, public.document_extractions, public.extraction_fields, public.messages, public.ai_usage, public.consents to authenticated;
grant insert, update, delete on public.document_extractions to authenticated;
grant insert, update on public.extraction_fields to authenticated;
grant insert on public.messages, public.consents to authenticated;
grant usage, select on all sequences in schema public to authenticated;
-- gs_api's own (pre-identity / service) privileges: limits, usage accounting, audit
grant select, insert, update, delete on public.rate_limits to gs_api;
grant insert on public.audit_log, public.ai_usage to gs_api;
grant usage on all sequences in schema public to gs_api;
create policy rate_limits_api on public.rate_limits for all to gs_api using (true) with check (true);
create policy audit_log_api_insert on public.audit_log for insert to gs_api with check (true);
create policy ai_usage_api_insert on public.ai_usage for insert to gs_api with check (true);

-- migration bookkeeping table must not be reachable through the API roles
create table if not exists public.schema_migrations (name text primary key, checksum text not null, applied_at timestamptz not null default now());
alter table public.schema_migrations enable row level security;
