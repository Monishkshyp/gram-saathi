-- Durable file cleanup for account deletion (#52).
-- The API now records every stored-file key BEFORE the irreversible auth-user deletion, so a crash between the two steps can no longer
-- leave files nobody remembers. Those rows carry reason 'account_deletion_pending' until the deletion is confirmed.
-- Retention must never remove a file that still belongs to a live document (an aborted deletion): it asks this function first.
-- It returns only true/false for one key; it exposes no document content.
alter table public.pending_blob_deletions add column if not exists last_attempt_at timestamptz;

create or replace function private.storage_key_in_use(p_key text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.documents where storage_key = p_key)
$$;
revoke all on function private.storage_key_in_use(text) from public, anon, authenticated;
grant execute on function private.storage_key_in_use(text) to gs_api;
