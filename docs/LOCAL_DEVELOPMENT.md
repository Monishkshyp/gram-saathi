# Local development

Requirements: Node 24 (`.nvmrc`), npm 11. No database server is needed: development uses an embedded PGlite database.

```bash
npm ci
npm run db:migrate     # creates .local/pgdata (git-ignored) and applies database/migrations
npm run dev:offline    # NO cloud account: builds the web app and serves it with a fake sign-in and fake AI on http://localhost:3000
                       # sign in as dev@example.test / dev-only-password-1 (in-memory, synthetic, nothing leaves your machine)
npm run build -w apps/web   # builds the web app into apps/web/dist (the API serves it on the same origin)
npm run dev            # real API + web app on http://localhost:3000; needs SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (see below)
npm run dev:watch -w apps/api   # same, restarting on code changes (needs a .env file)
npm test               # unit + RLS + auth tests (PGlite)
TEST_DATABASE_URL=postgres://postgres:<pw>@127.0.0.1:5432/postgres npm test   # also runs the real-Postgres pool-leak tests
npm run check:repo     # secret / dump / document scan (also runs in CI)
```

`npm run dev:offline` is the quickest way to see the app: it uses the same server code as the browser tests with an in-memory fake sign-in and a fake AI, so answers are canned. Use `npm run dev` for real login and real AI.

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
| `SUPABASE_SECRET_KEY` | `.env`, Render | prod (private documents) | server-only `sb_secret_…` key; sent only in the `apikey` header to Storage; never in the browser, a URL or a log. If unset locally, documents are stored on local disk |
| `STORAGE_BUCKET` | optional | no | default `case-documents` (private bucket, already created) |
| `AI_PROVIDER` | `.env`, Render | no | `openai` (primary), `gemini` (optional), `none` (default) |
| `OPENAI_API_KEY` | `.env`, Render | if `openai` | server-side only |
| `OPENAI_MODEL` | `.env`, Render | if `openai` | no default; must accept images + PDFs and streaming |
| `AI_CHAT_DAILY_LIMIT`, `AI_SCAN_DAILY_LIMIT` | optional | no | per-user daily quotas (60 / 15) |
| `AI_GLOBAL_CHAT_DAILY_LIMIT`, `AI_GLOBAL_SCAN_DAILY_LIMIT` | optional | no | global daily caps across all users (500 / 100) |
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

## Real AI + private-storage smoke test (makes real OpenAI calls; synthetic documents only)

Prerequisites: `.env` has `AI_PROVIDER=openai`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `SUPABASE_SECRET_KEY`, and the server was restarted after
`npm run build -w apps/web`. Same test accounts as above.

```bash
npm run smoke:ai
```

It scores extraction against the known answers in `test-fixtures/synthetic/expected.json` (clean PDF, rotated photo, death certificate, a page that
tries to inject instructions, and an unreadable page), then checks consent enforcement, genuine streaming (several chunks, first token early),
conversation memory, private storage access and cross-user isolation. Regenerate the fixtures with `python3 scripts/make-fixtures.py`.

## Browser journey test (developer tool, no secrets, no network)

`scripts/e2e/fake-server.mts` runs the real server and UI bundle with a fake auth provider and fake AI provider; `scripts/e2e/ui.mjs` drives it in
Chromium (needs Playwright installed globally). It proves the UI is wired to the API correctly; it does not test OpenAI or Supabase.
