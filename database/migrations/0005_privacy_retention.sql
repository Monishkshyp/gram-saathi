-- Privacy and retention support (#52).
-- 1) Storage objects whose deletion failed (or is still owed) after an account/case was erased. Retried by the retention job.
create table if not exists public.pending_blob_deletions (
  storage_key text primary key,
  reason text not null default 'account_deleted',
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now()
);
alter table public.pending_blob_deletions enable row level security;
revoke all on public.pending_blob_deletions from public, anon, authenticated;
grant select, insert, update, delete on public.pending_blob_deletions to gs_api;
create policy pending_blob_deletions_api on public.pending_blob_deletions for all to gs_api using (true) with check (true);

-- The API role may call the two functions below and nothing else in this schema (execute is granted per function).
grant usage on schema private to gs_api;

-- 2) Bounded purge of OPERATIONAL records only (security audit trail and AI usage counters). User content (cases, documents, chats) is never touched here.
-- The API role cannot delete from these tables directly; it can only call this function, which refuses windows shorter than 30 days.
create or replace function private.purge_operational(p_audit_days integer, p_usage_days integer, p_apply boolean)
returns table(audit_rows bigint, usage_rows bigint) language plpgsql security definer set search_path = '' as $$
declare a bigint; u bigint;
begin
  if p_audit_days is null or p_usage_days is null or p_audit_days < 30 or p_usage_days < 30 then
    raise exception 'retention windows must be at least 30 days';
  end if;
  select count(*) into a from public.audit_log where at < now() - make_interval(days => p_audit_days);
  select count(*) into u from public.ai_usage where created_at < now() - make_interval(days => p_usage_days);
  if p_apply then
    delete from public.audit_log where at < now() - make_interval(days => p_audit_days);
    delete from public.ai_usage where created_at < now() - make_interval(days => p_usage_days);
  end if;
  return query select a, u;
end $$;
revoke all on function private.purge_operational(integer, integer, boolean) from public, anon, authenticated;
grant execute on function private.purge_operational(integer, integer, boolean) to gs_api;

-- 3) A user's uploads must disappear with the user, wherever they were uploaded. (Previously NO ACTION, which would have blocked erasing an
-- account that had uploaded into someone else's case.) Now the whole erasure is one atomic cascade from the auth user.
alter table public.documents drop constraint documents_uploaded_by_fkey;
alter table public.documents add constraint documents_uploaded_by_fkey foreign key (uploaded_by) references public.profiles(id) on delete cascade;

-- 4) After an account is erased, security-log rows must no longer point at it. The API role cannot update the audit trail directly;
-- this function can only clear the user and case references (it cannot alter actions, details or times).
create or replace function private.erase_audit_references(p_user uuid, p_cases uuid[]) returns bigint language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  update public.audit_log set actor_id = null where actor_id = p_user;
  get diagnostics n = row_count;
  if p_cases is not null and cardinality(p_cases) > 0 then update public.audit_log set case_id = null where case_id = any(p_cases); end if;
  return n;
end $$;
revoke all on function private.erase_audit_references(uuid, uuid[]) from public, anon, authenticated;
grant execute on function private.erase_audit_references(uuid, uuid[]) to gs_api;
