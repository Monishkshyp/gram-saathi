# Gram Saathi — Architecture Modernization Plan (for approval)

Date: 28 Nov 2026 · Status: **proposal only. No code, repo, infrastructure or data has been changed.**
Evidence labels: **Verified** (read in source/live), **Assumption**, **Unknown**. IDs refer to `MASTER_CHECKLIST.md`.

---

## 1. What Hostel Mate actually is (verified against source, commit 27029ca)

Your description was accurate. Details I confirmed by reading the code:

| Claimed pattern | Verified in source | Notes |
|---|---|---|
| Fastify + TypeScript | Yes: `fastify ^5`, `tsx` runs TS directly, `tsc --noEmit` for checks | Node 24 required |
| PostgreSQL + PGlite dev | Yes: `db.ts` opens `pg.Pool` when `DATABASE_URL` is set, otherwise embedded PGlite in `.local/pgdata` | Same SQL for both. Single-owner lock file for PGlite |
| SQL migrations | Yes: `database/migrations/00N_*.sql`, `schema_migrations` table, each file runs in a transaction | Forward-only, no down scripts, no checksum |
| Password hashing | Yes: scrypt (N=16384, r=8, p=1), random 16-byte salt, `timingSafeEqual`, dummy hash on unknown user to equalise timing | Good |
| Session tokens | Yes: 32 random bytes, only an HMAC-SHA256 hash is stored; revocable; 30-day expiry; `HttpOnly`, `SameSite=Lax`, `Secure` in production | Good |
| OTP hashing and expiry | Yes: 6 digits, HMAC-hashed, 10 min expiry, 5 attempts, old codes invalidated, no account enumeration | Good |
| Role middleware | Yes: `need('student')` style pre-handlers; role and hostel scope come from the server session, never the client | Role-based, not resource-ownership-based |
| Central frontend client | Partly: one tiny `api.ts` (`credentials: 'same-origin'`), `ApiError`, live refetch | ~15 lines; no typed contracts yet |
| Env config | Yes: `config.ts`; `APP_SECRET` mandatory in production, dev secret auto-generated into ignored `.local/` | Good |
| Tests / CI | `node --test` with Fastify `app.inject` (25 tests), HTTP smoke test, `check:repo` hygiene script, pinned-SHA GitHub Actions | CI uses PGlite, not a real Postgres |
| Docs | README, ARCHITECTURE, DECISIONS, STATUS, SETUP, ROADMAP, DATA-AND-RECOVERY, SECURITY, AGENTS, CONTRIBUTING | Strong and honest about limits |

### What Hostel Mate does NOT have (do not assume it)

- **No schema validation library.** Inputs are checked by hand inside handlers. Fastify's default 1 MB body limit, no explicit limit configured.
- **`app.ts` is one 685-line file.** Its own architecture doc calls it a "hotspot" to be split.
- **No `trustProxy`.** Behind Render's proxy `req.ip` would be the proxy for everyone, so per-IP limits would be shared by all users. Must fix in Gram Saathi.
- **Rate limiter is in memory** (single instance). Loses state on restart/sleep.
- **CSRF defence is an Origin==Host check plus SameSite=Lax,** which works only because the web app and API share one origin.
- **No real email provider** (development outbox only), no password-reset flow other than "re-verify email OTP".
- **No row-level security,** no file storage, no AI code. Authorization is application-level only.
- **No global error handler or request-id logging;** Fastify's default logger with cookie redaction.
- `packages/shared/` is an empty placeholder; no typed contracts yet.

So Hostel Mate is a good **pattern source for structure, config, migrations, session hashing, tests and docs**, but it is not a finished template. We will write the missing parts (validation, error handling, request ids, durable rate limiting, email, RLS-aware DB access).

## 2. Gram Saathi today (from the audit)

```
Browser ── Wix static host (React bundle + live-only overlay scripts)
   │  persistence.js: supabase-js login, window.fetch + localStorage monkey-patching,
   │  whole case JSON → cases.metadata, scans → private bucket
   ├──► Supabase (Auth, Postgres 22 tables w/ RLS, private Storage)
   └──► Render Node http server ─► OpenAI  (/api/public/* open; /api/* optional auth)
```

Core weaknesses (IDs): overlay files live only on Wix (GS-001), open paid endpoints (GS-002), chat history dropped (GS-004), silent canned fallback (GS-007), upload pipeline stops (GS-008), JSON blob instead of tables (GS-009), monkey patching (GS-010), no real tests (GS-014).

## 3. Comparison

| Area | Hostel Mate | Gram Saathi now | Verdict |
|---|---|---|---|
| Hosting shape | One origin: Fastify serves API + built web | Cross-origin: Wix → Render + Supabase | **Biggest compatibility gap** (§5) |
| Server | Fastify/TS, typed config | Native `http`, plain ESM JS | Adopt Fastify/TS |
| Auth | Own accounts, scrypt, hashed sessions, cookie | Supabase Auth (JWT in browser, client-side login) | Decision needed (§6) |
| Authorization | Role + scope checks per route | Mostly RLS; public endpoints open | Add server checks **and keep RLS** |
| DB access | `pg`/PGlite, raw SQL | Supabase client, case as JSON blob | Raw SQL via `pg` + migrations; use existing tables |
| Migrations | Numbered SQL files | 2 migrations applied in dashboard | Adopt, baseline from live schema |
| Tests | 25 real tests + smoke + CI | 6 tests on `main`, none for frontend; stale workflow | Adopt style |
| Docs | Honest STATUS/DECISIONS | Handoff doc | Adopt |
| Storage/AI/OCR | none | private bucket, OpenAI | New code, not copyable |

## 4. Reusable patterns (copy the idea, rewrite the code for Gram Saathi)

1. `config.ts` with required secrets in production, dev defaults only in dev.
2. `db.ts` adapter with `Q`/`Db` interface, transaction helper, same SQL on PGlite and Postgres, plus migration runner.
3. HMAC-hashed opaque tokens, scrypt hashing, timing-equalised login.
4. `need(role…)` pre-handler pattern, extended to `needCase(caseId, minRole)`.
5. `server.ts`: graceful shutdown that closes streams then DB.
6. Test harness: `app.inject` client with cookie jar; one test file per area; HTTP smoke test on disposable data.
7. `check-repository.mjs` hygiene script (extend with Gram Saathi patterns: Supabase keys, OpenAI keys, `.env`, dumps, document extensions).
8. CI with pinned action SHAs, `permissions: contents: read`, concurrency group.
9. Docs set (STATUS honest labels, DECISIONS, AGENTS rules).

**Do not copy:** Hostel Mate business logic (gate/PIN/kiosk/hostel), seeds, accounts, `design/previews`, its dependencies beyond Fastify/cookie/pg/pglite, or the dev mailbox in production.

## 5. Critical compatibility risk: cookies across Wix and Render

HttpOnly cookie sessions work in Hostel Mate **because the page and API are one origin**. Gram Saathi's page is on `*.wix-site-host.com` and the API on `*.onrender.com`: different sites.

- A cross-site cookie needs `SameSite=None; Secure`, CORS with credentials and an exact origin, and a CSRF token. Safari (ITP) and Chrome's third-party cookie restrictions can block or drop it. Result: login that works on your laptop and fails on a judge's iPhone. **High risk. Do not build on it.**
- Options:
  - **A. Serve the frontend from the API origin** (Fastify static, as Hostel Mate does). Same-origin cookies, no CORS, no CSRF headache. Wix is retired or becomes a redirect/landing page. *Recommended.*
  - **B. Custom domain with API on a sibling subdomain** (`app.` + `api.`) → same-site cookies with `Domain=`. Needs a domain and DNS control; Wix free plan likely doesn't allow it (Unknown).
  - **C. Bearer tokens in memory (no cookies),** as today with Supabase. Works cross-origin, but XSS can steal tokens and storage is the user's JS. Acceptable only as an interim.

Consequence: "HttpOnly cookies where possible" is achievable only with A or B. Option A means a hosting change for the frontend (Render serves it). That is a **production cutover decision for you**, not something I will do unprompted.

## 6. Authentication decision

Two systems must not coexist. Choices:

| | Keep Supabase Auth (recommended for now) | Move to own sessions (Hostel Mate style) |
|---|---|---|
| Existing 6 users | Untouched, passwords stay with Supabase | Need migration (below) |
| Email (verify/reset) | Supabase sends it | **We must build an email provider** (Resend/SES + verified sender); Hostel Mate has none |
| Brute-force/leaked-password | Supabase built-ins (GS-003) | We build and test them |
| Cookies | Use `@supabase/ssr`-style cookies if same-origin (A/B), or JWT bearer | Our `sid` cookie |
| Future Google/phone OTP | Built in | Build ourselves |
| Lock-in/portability | Auth tied to Supabase | Portable |
| Effort | ~0 for auth itself; add JWT verification on Fastify | +8–12 working days, plus email provider |

**Recommendation:** keep Supabase Auth through the hackathon; Fastify verifies the Supabase JWT (JWKS) on every request and maps it to the server-side authorization layer. Revisit custom sessions only after the demo. This also honours "do not create two competing auth systems."

**If you later choose custom auth, safe account migration (no plaintext, no lockout):**
1. Export is done by SQL on the Supabase side: `auth.users` carries bcrypt hashes. Import `email`, `id` and the bcrypt hash into our `accounts` table under the same UUID (so every foreign key survives). Hash never leaves the database/migration script, never in logs or chat.
2. Login verifies bcrypt; on success re-hash to scrypt (lazy upgrade). No password reset needed for users who log in.
3. Users who don't log in within N days get the email-OTP reset path.
4. Run Supabase Auth and ours **never in parallel for the same user**: a flag per account says which verifies; cutover is a single switch with a rollback.
5. Because there are only 6 accounts, a controlled reset (email + OTP) is also realistic and simpler. Your choice; I'd decide with you.

## 7. DB access and RLS

If Fastify connects with a direct Postgres connection as `postgres`, **RLS is bypassed**; a single missing `WHERE` leaks across users. Mitigation (recommended): per-request transaction that does `SET LOCAL ROLE authenticated` and sets `request.jwt.claims` so existing policies still apply, with application-level `needCase` checks on top (defence in depth). Use a dedicated, least-privilege DB role for the API and the `service_role` only for the narrow server jobs (storage signing, migration scripts). Add automated cross-user tests (GS-013) that run against both layers. We will not disable RLS or make the bucket public at any point.

Local development: PGlite is real Postgres but has no `auth` schema, `auth.uid()`, or Storage. Plan: a small test-only SQL shim that defines `auth.uid()`/`auth.jwt()` and roles so the **same RLS policies** run locally, and use the Supabase CLI/local Postgres for storage-level checks. Unknown until tried: whether every existing policy runs unmodified on PGlite.

## 8. Target architecture

```
React app (same UI) ──same origin──► Fastify API (TypeScript)
                                      ├─ plugins: config, logging+request-id, error handler, rate limit, auth
                                      ├─ modules: cases, documents, extractions, assistant, schemes, finance, admin
                                      ├─ services: AI (provider adapters), OCR/extraction, storage, calculators
                                      └─ db: pg pool (RLS-aware tx) ─► Supabase Postgres + private Storage
                                                                      └─► AI providers (OpenAI primary, fallback)
```

Principles: routes thin; business logic in services; all SQL in repositories; zod-style schemas on every input/output (new dependency: `zod` or `typebox`, your approval); consistent error shape `{error, message, requestId}`; body-size limits per route (e.g. 64 KB JSON, 10 MB uploads); `trustProxy` set; durable rate limiting (DB table) plus daily AI spend cap; redacted logs (no document text, no tokens).

## 9. Proposed folder structure (new private repo `gram-saathi`)

```
gram-saathi/
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── server.ts            # boot + graceful shutdown
│   │   │   ├── app.ts               # build Fastify, register plugins/modules
│   │   │   ├── config.ts            # typed env, fail-fast in production
│   │   │   ├── plugins/             # auth, rate-limit, errors, request-id, cors/security headers
│   │   │   ├── modules/
│   │   │   │   ├── auth/            # JWT verify, /me, (later) sessions
│   │   │   │   ├── cases/           # routes.ts schemas.ts service.ts repo.ts
│   │   │   │   ├── documents/       # upload, signed URL, status
│   │   │   │   ├── extractions/     # AI-read vs user-confirmed
│   │   │   │   ├── assistant/       # chat, history, streaming
│   │   │   │   ├── schemes/         # PMAY-G rules, sources
│   │   │   │   ├── finance/         # deterministic calculators
│   │   │   │   └── admin/
│   │   │   ├── services/ai/         # provider adapters, fallback, timeouts, cost limits
│   │   │   ├── services/documents/  # OCR/extraction pipeline
│   │   │   └── db/                  # pool, tx helper, migrate runner
│   │   └── test/
│   └── web/                         # existing React/Vite UI, unchanged look
│       └── src/
│           ├── api/client.ts        # one typed client
│           └── legacy-overlays/     # persistence/guided-record/etc. folded into source, then removed as modules replace them
├── packages/contracts/              # shared types/schemas
├── database/{migrations,seeds,tests}/  # seeds are synthetic only
├── docs/                            # README, ARCHITECTURE, PROJECT_CONTEXT, DATABASE, API_REFERENCE, SECURITY,
│                                    # AUTHENTICATION, LOCAL_DEVELOPMENT, DEPLOYMENT, PROJECT_AUDIT,
│                                    # MASTER_CHECKLIST, DEVELOPMENT_ROADMAP, HACKATHON_READINESS, CHANGELOG
├── scripts/                         # check-repository, smoke, migrate, data-migration (dry-run first)
├── infra/                           # render.yaml (staging + prod), notes
└── .github/                         # CI, issue forms, PR template, CODEOWNERS
```

## 10. Database design

Important finding: **the 22 existing tables already cover the target model** (cases, case_members, documents, document_extractions, land_records, family_*, issues, roadmap_steps, pmay_assessments, financial_*, ask_conversations/messages, approvals, case_packets, case_activity). So "normalizing" mostly means *starting to write to tables that exist and are empty*, not redesigning. Before committing I must compare each table's columns with the case JSON the UI produces (Assumption: most fields fit; gaps will need additive migrations).

Plan:
1. **Baseline migration** `0001_baseline.sql` generated from the live schema (read-only dump of DDL + policies, no data), verified by diffing against live.
2. Additive migrations only; each with a rollback note; applied to staging first.
3. Keep `cases.metadata` JSON for genuinely flexible UI state; treat it as a cache for authenticated users, not the source of truth.
4. Add: `consents` (what the user agreed, when), `ai_calls` (provider, model, tokens, latency, error; no content), `rate_limits`, `audit_log`, `extraction_fields` (field, value, source = `ai|user|confirmed`, confidence, confirmed_by/at), session/device table only if custom auth is chosen.
5. **Data migration (case JSON → tables):** a dry-run script that reads *a copy* in staging, validates each case against schemas, writes a report (counts, rejected fields), and is idempotent. Production runs only after you approve the dry-run report. Original JSON is kept untouched for rollback. No production data is used for tests; staging uses synthetic data.

## 11. Document pipeline (8 steps, each a tested stage)

upload → validate type/size/malware-safe handling → store in private bucket → create `documents` row (status) → extract text (OCR/vision) → AI structured extraction → persist `extraction_fields` as `ai` → user review and confirm (`confirmed`) → update case. Failures set an explicit status and are retryable; nothing silently skips. AI-extracted values never overwrite confirmed values.

## 12. Staged migration strategy (strangler, nothing is switched off early)

0. **Safety:** record non-secret live config (GS-102); snapshot Wix files (GS-001); take a Supabase backup/export you control; tag the current repo state. Original repo and deployments stay as they are.
1. **Staging:** separate Supabase project (synthetic data), second Render service, local run.
2. **New API beside the old one,** same URLs where possible, so the existing UI keeps working while modules move over one at a time (health, auth/me, cases, documents, assistant).
3. **Frontend:** introduce the central client, replace each overlay behaviour with real code, remove `fetch`/`localStorage` patching last.
4. **Cutover rehearsal on staging,** then your explicit approval, then production with a rollback (previous Wix upload + Render deploy id).

## 13. Effort estimate

Working days for one focused developer (Claude drafting + you reviewing/running/approving). Calendar time is longer because you also have classes and Hostel Mate.

| Phase | Work | Days |
|---|---|---|
| 0 | Backups, GS-001/102/103, staging, baseline migration | 4–6 |
| 1 | Fastify/TS skeleton, config, errors, logging, health, CI | 3–4 |
| 2 | Supabase JWT auth, authorization layer, RLS-aware DB tx, cross-user tests | 5–6 |
| 3 | Cases/normalized persistence, data-migration dry-run, API client, frontend wiring | 8–10 |
| 4 | AI service layer: history, context, streaming, fallback, limits, grounding | 5–7 |
| 5 | Document pipeline (8 steps) | 6–8 |
| 6 | Overlay folding, reproducible build, same-origin hosting, cutover | 4–5 |
| 7 | Test completion, docs, new repo, issues/milestones, secret scan | 4–5 |
| **Total** | | **≈ 39–51 days (8–10 weeks full-time; roughly 3–4 months part-time)** |

Add **+8–12 days** and an email provider if you choose custom sessions instead of Supabase Auth.

## 14. Is it practical within the hackathon timeline?

I don't know the date (decision D1). With what I know:

- **Full migration before the hackathon: not practical** unless you have ≥ 10 clear weeks, and even then it competes with your Hostel Mate demo (16 Dec 2026 per your notes, about 18 days away). Rewriting the foundation right before judging is the classic way to lose a working demo.
- **Practical and still valuable:** split into two tracks.
  - **Track 1, demo safety (≈ 7–10 days):** GS-001, 003, 002, 005, 004/007/006, 106, 107 on the *existing* system. This is the roadmap's "if time runs short" path.
  - **Track 2, modernization (strangler):** phases 0–2 and 4 can land first (≈ 3–4 weeks): they fix the biggest architecture and security problems visibly (typed Fastify API, proper auth checks, real AI context) without touching the working UI. Phases 3, 5, 6 follow if time allows; otherwise they become the credible "what's next" in your pitch.
- Judges reward a working, honest product with a clear architecture story more than a half-migrated rewrite. I'd present the migration as **in progress with tests**, never as done.

## 15. Risk register (migration-specific)

| Risk | Severity | Mitigation |
|---|---|---|
| Cross-site cookie failure on iOS/Safari | High | Same-origin hosting (A) or bearer interim; test on real phones |
| RLS bypass via direct Postgres | High | RLS-aware transactions, least-privilege role, cross-user tests |
| Data loss during JSON→tables | High | Copy-only dry-run, idempotent, keep original JSON, backup first |
| User lockout in auth change | Medium | Keep Supabase Auth; no auth swap before demo |
| Free-tier cold starts persist | Medium | Paid always-on instance for demo window (D4) |
| New dependencies (zod/typebox, pg) | Low | Ask before adding; pin versions |
| PGlite vs Supabase differences | Medium | Shim + CLI-based checks; label results honestly |
| Scope creep before hackathon | High | Gates; Track 1 first; freeze before demo |
| Hostel Mate deadline conflict | Medium | Sequence work; D1 decision |
| Secrets in new repo | High | `.gitignore`, hygiene script, secret scan before every push; repo private |

## 16. What I need from you to proceed

1. **D1:** hackathon date and format.
2. **Auth:** keep Supabase Auth through the hackathon (my recommendation)? yes/no.
3. **Hosting:** is serving the frontend from the API origin (Render) acceptable, or must the public URL stay on Wix? (Determines cookies vs bearer.)
4. **Your Mac files:** open this chat in the Claude desktop app and use "Add folder" for the folder with your newest Gram Saathi work (the live overlay files and latest frontend). No folder is connected, so I have only GitHub and live evidence. I haven't assumed GitHub is the latest.
5. **Track:** Track 1 first, then Track 2 slices (recommended), or Track 2 first?
6. Approval to take a **read-only DDL/policy export** of the live Supabase schema for the baseline migration (no data).

I won't create the new repository, change deployments or touch data until you answer.
