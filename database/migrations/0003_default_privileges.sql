-- Supabase grants new public objects to anon/authenticated by default. Nothing here may rely on that.
revoke all on public.schema_migrations from public, anon, authenticated, gs_api;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
