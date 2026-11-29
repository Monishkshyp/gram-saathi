-- #16: the identity sequences behind ai_usage and audit_log were created (0001) before default privileges were neutralised (0003), so on
-- Supabase `authenticated` kept USAGE on them (and `anon` on a fresh local shim). Neither role inserts into those tables; only the API role does.
-- Idempotent: REVOKE of a privilege that is not held is a no-op.
revoke all on sequence public.audit_log_id_seq, public.ai_usage_id_seq from public, anon, authenticated;
grant usage, select on sequence public.audit_log_id_seq, public.ai_usage_id_seq to gs_api;
revoke update on public.conversations from authenticated; -- granted in 0002 but no UPDATE policy exists, so it was dead; keeps grants == policies
