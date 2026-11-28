# Production configuration record (non-secret) — 2026-11-28
Source: Render MCP, Supabase MCP, live site fetch. **No secret values were read or recorded.** Env var values were not inspected; only names known from code/`/health`.

## Render — `gram-saathi-gemini-api` (live backend)
| Item | Value |
|---|---|
| Service id | srv-dbrjrglckfvc73efqdsg · workspace tea-dbpkcd67bikc73cmjghg |
| URL | https://gram-saathi-gemini-api.onrender.com |
| Plan / region | free · Singapore · 1 instance |
| Repo / branch | Monishkshyp/gram-saathi-ask-saathi-backend · `render-gemini-saathi` |
| Auto deploy | **yes, on every commit to that branch** (GS-220) |
| Build / start | `cd render-gemini-saathi && npm test` / `node render-gemini-saathi/server.mjs` |
| Health check path | none configured |
| Inbound | open to 0.0.0.0/0 |
| Live deploy | dep-dc0ur6e417fc73b0j6r0, commit 6679f8b3e9c0 "Use the configured AI provider for document vision scans", live since 2026-11-21 |
| Rollback candidate | previous deploy dep-dc0ujsu0tbcc73a5adrg (commit 427fa15) |
| `/health` (observed) | provider openai, model gpt-6-luna, provider/supabase/persistence configured = true |

Env var names the code reads (from source): `AI_PROVIDER`, provider API key/model vars, `SUPABASE_URL`, Supabase publishable key, Supabase secret key (server only), `CORS_ORIGIN` (default `*` — live value unknown, GS-102), `PORT`. **Live values: Unknown.**

## Supabase — project qoaxheusmnizypafihfb (Tokyo, Postgres 17.11)
22 public tables, RLS on all, 56 policies (incl. 4 on `storage.objects`), private bucket `case-documents` (no size/MIME limits), 9 helper functions in schema `private` (SECURITY DEFINER, `search_path=''`), 19 triggers + `on_auth_user_created`. Extensions: pgcrypto, uuid-ossp, pg_stat_statements, supabase_vault. `anon` has no table grants; `authenticated` has ALL incl. TRUNCATE (GS-217). Full DDL: `database/baseline/live_schema_export.sql`.

## Wix — headless site 25979275-f631-4a41-82ab-8d4a8a46ae0f
Hashes of every served file: `legacy-wix-live/MANIFEST.md`. Public values in served files: Supabase URL and publishable key (public by design), Wix site-script client id, backend URL.

## Still unknown (needs you)
Render env var values/CORS origin; Supabase Auth settings (email confirmation, min password length, leaked-password protection, redirect URLs); AI provider spend limit; Wix plan/domain options; whether the latest frontend source is on your Mac.
