# Local development

Requirements: Node 24 (`.nvmrc`), npm 11. No database server is needed: development uses an embedded PGlite database.

```bash
npm ci
npm run db:migrate     # creates .local/pgdata (git-ignored) and applies database/migrations
npm run dev            # API on http://localhost:3000
npm test               # unit + RLS + auth tests (PGlite)
TEST_DATABASE_URL=postgres://postgres:<pw>@127.0.0.1:5432/postgres npm test   # also runs the real-Postgres pool-leak tests
npm run check:repo     # secret / dump / document scan (also runs in CI)
```

Local auth: the API talks to Supabase Auth over HTTPS, so for a real login set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`
(new project only). Automated tests never contact Supabase; they use a local stand-in that signs tokens with a throwaway key.

## Environment variables

| Name | Where | Required | Notes |
|---|---|---|---|
| `SUPABASE_URL` | local `.env`, Render | yes (real login) | `https://<ref>.supabase.co` of the NEW project |
| `SUPABASE_PUBLISHABLE_KEY` | local `.env`, Render | yes (real login) | publishable key from Supabase → Settings → API Keys |
| `DATABASE_URL` | Render; local only to test against Supabase | prod | the restricted `gs_api` role connection string (pooler) |
| `MIGRATION_DATABASE_URL` | local `.env` only | to migrate Supabase | owner connection; never in Render, never in git |
| `APP_SECRET` | Render; optional locally | prod | `openssl rand -hex 32` |
| `PUBLIC_ORIGIN` | Render | prod | exact public https origin (used for CSRF/Origin checks and email links) |
| `TRUST_PROXY_HOPS` | Render | no | default 1 in production; must be verified on the deployed service |
| `AI_PROVIDER` | `.env`, Render | no | `openai` (primary), `gemini` (optional), `none` (default) |
| `OPENAI_API_KEY` | `.env`, Render | if `openai` | server-side only |
| `OPENAI_MODEL` | `.env`, Render | if `openai` | no default; must accept images + PDFs and streaming |
| `AI_CHAT_DAILY_LIMIT`, `AI_SCAN_DAILY_LIMIT` | optional | no | per-user daily quotas (60 / 15) |
| `PORT`, `HOST`, `DB_POOL_MAX`, `UPLOAD_MAX_BYTES` | optional | no | defaults in `.env.example` |

Secrets are typed into the Render dashboard or your local `.env`; they are never pasted into chat, issues or commits.

## Real-Supabase smoke test (needs the dev server running)

Use a throwaway test account you created yourself (Supabase dashboard → Authentication → Users → *Add user* → tick *Auto Confirm User*).
Set the credentials in the **shell** (not in `.env`, not in chat), then run:

```bash
export TEST_EMAIL='you+gs1@example.com' TEST_PASSWORD='...'
# optional second account for the cross-user check:
export TEST2_EMAIL='you+gs2@example.com' TEST2_PASSWORD='...'
npm run smoke
```

Real login only works end to end when `DATABASE_URL` points at the new Supabase database (role `gs_api`), because the embedded
local database does not contain Supabase users.
