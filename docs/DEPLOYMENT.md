# Deployment

What is actually deployed and how to operate it, as of 2026-11-29.

## Topology
One Node process serves the API (`/api/*`) and the built React app (same origin, so cookies are first-party and CSP is `'self'`). Database, Auth and file storage are Supabase (project `gram-saathi-v2`, private bucket). Hosting: Render **free** web service `gram-saathi-staging` (`srv-dc5llq49v7es73b2co8g`), region Singapore, deployed from branch **`staging`** with auto-deploy. No paid service exists for this project; do not upgrade it without the owner's decision.

The original website (Wix) and the original Render/Supabase projects are untouched and must stay so.

## Branches and pipeline
- `main`: development; CI (`.github/workflows/ci.yml`) runs typecheck, all tests, `npm audit --omit=dev --audit-level=high`, repository secret scan, web build, Playwright UI and accessibility checks. A new push cancels the in-flight run.
- `staging`: what Render deploys. Updated by merging `main` into it **only after CI is green** and — while the owner is testing — only when the owner agrees. `render.yaml` (the blueprint) lives on this branch.
- Build: `npm ci --include=dev && npm run build -w apps/web`. Start: `npm start`. Health check: `GET /api/health`.
- **Current state:** `staging` is behind `main` (shared domain package, account deletion, state map, cold-start handling, security fixes are on `main` only). Deploying them also needs migrations 0005 and 0006 (below); apply the migrations first or the new account/retention code fails at runtime.

## Environment variables (names only; values live in the Render dashboard)
| Variable | Required in production | Notes |
|---|---|---|
| `NODE_ENV=production` | yes | |
| `APP_SECRET` | yes, ≥32 chars | CSRF HMAC key (Render `generateValue`) |
| `PUBLIC_ORIGIN` | yes, https | exact site origin; used for Origin checks and email links |
| `DATABASE_URL` | yes | restricted `gs_api` role via the Supabase pooler |
| `MIGRATION_DATABASE_URL` | for migrations only | owner-level connection; never set on the web service |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | yes | URL must look like `https://<ref>.supabase.co` |
| `SUPABASE_SECRET_KEY` | yes | server-side only (Storage and Auth admin) |
| `STORAGE_BUCKET` | no | default private bucket name |
| `TRUST_PROXY_HOPS` | yes on Render | 3 (measured) |
| `AI_PROVIDER` (`none\|openai\|gemini`), `OPENAI_MODEL`, `OPENAI_API_KEY` / Gemini key | if AI is on | |
| `AI_CHAT_DAILY_LIMIT` (60), `AI_SCAN_DAILY_LIMIT` (15), `AI_GLOBAL_CHAT_DAILY_LIMIT` (500), `AI_GLOBAL_SCAN_DAILY_LIMIT` (100) | no | cost caps |
| `UPLOAD_MAX_BYTES` | no | default 10 MB |
| `RETENTION_AUDIT_DAYS` (400), `RETENTION_AI_USAGE_DAYS` (180), `RETENTION_INTERVAL_HOURS` (6) | no | operational data only |
| `DB_POOL_MAX` (10), `PORT` (3000), `HOST`, `ALLOW_PRIVILEGED_DB_ROLE` | no | the last must stay unset in production |

The server refuses to start in production if a required value is missing or malformed (`hardening.test.ts`); the error names the variable, never the value. The server also warns at startup if the database role is not the restricted one.

## Migrations
`MIGRATION_DATABASE_URL=… npm run db:migrate` from a trusted machine (not from the web service). It is idempotent. **Pending on staging Supabase: `0005_privacy_retention.sql`, `0007_blob_deletion_guard.sql`, `0006_revoke_sequence_grants.sql`.** Apply them, then deploy the code. Verify with `select name from public.schema_migrations` and the privilege queries in `migrations.test.ts`.

## Cold starts (free plan)
Render pauses an idle free service after about 15 minutes; the next request wakes it, which takes roughly a minute (Render's documented behaviour; the exact time on this service has not been measured). The web app copes by: retrying reads with back-off for about a minute; keeping unsaved edits on screen and re-trying the save automatically (about two minutes, then a manual "Retry"); showing a plain-language "server is waking" banner; and warning before the tab is closed with unsaved work. There is no browser-side copy of entries, so closing the tab during an outage loses unsaved edits (shown honestly in the UI).

### Demo-day startup procedure
1. **T-30 min (your own computer, no secrets needed):** `npm run warm -- https://gram-saathi-staging.onrender.com` — wakes the service and waits (up to 240 s) until `/api/health` answers `{"ok":true}`; prints timings.
2. **T-10 min:** repeat; it should answer in a few seconds. If it has not answered within 30 s, go to the fallback.
3. **T-5 min:** sign in as a demo account once (accepts the AI notice) and leave the tab open.
4. **Through the session:** `npm run warm -- https://gram-saathi-staging.onrender.com --keep 90` pings every 9 minutes for 90 minutes so the service does not sleep. It only works while the command runs on your computer. Plain GET requests, free.
5. **Fallback:** original live site in a second tab and a screen recording (see DEMO.md).
Do not use paid plans, cron services or a second service to avoid the wait.

## Rollback
Render keeps previous deploys: redeploy the previous one from the dashboard, or `git revert` on `staging`. Migrations are forward-only: roll back code, not schema (0005/0006/0007 are additive or revoke-only and compatible with older code).

## Operations
- Logs: Render dashboard; request logs contain method, path (no query string), status, `requestId`; no cookies, tokens or bodies.
- Graceful shutdown: SIGTERM stops the retention timer, drains requests, closes the DB pool, exits 0.
- Retention: `npm run retention` (dry run) / `-- --apply`; also runs automatically in-process.
- Demo accounts: `npm run demo:accounts` (allow-listed to the new project; needs the local `.env`).
