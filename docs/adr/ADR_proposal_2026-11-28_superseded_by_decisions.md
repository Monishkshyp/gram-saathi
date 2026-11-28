# Architecture decisions for the rebuild (proposal, 28 Nov 2026)
Status: **proposed — implementation of ADR-1…ADR-4 starts after you read the trade-offs below.** Items marked ✔ are safe to start now (no real trade-off).
Free-tier facts were read from vendor pages on 28 Nov 2026 (Render docs/free, Supabase pricing, Neon free-plan FAQ); they change, so re-check before relying on them.

## ADR-1 Authentication — recommendation: own server-side sessions, same origin
| | Hostel Mate-style sessions (recommended) | Managed Supabase Auth |
|---|---|---|
| Fit with same-origin hosting | Native: `HttpOnly; Secure; SameSite=Lax` cookie, opaque token, only its hash stored | Designed for browser-held JWTs; cookie mode needs extra server glue and token refresh logic |
| XSS impact | Token not readable by JS | Access/refresh tokens usually reachable by JS (localStorage) |
| Local dev & tests | Fully local (PGlite/Postgres), RLS tests run offline | Needs Supabase shim or CLI stack |
| Vendor lock-in | None (plain Postgres) | Auth tied to Supabase |
| What we must build | Registration, email verification, login, logout/revoke, password reset, lockout, CSRF, session listing, audit log, tests (≈ 7–9 days) | ≈ 1–2 days glue; verification/reset/leaked-password checks come built-in |
| Email | **We need an email provider** (verification/reset). Dev: outbox. Prod: provider or SMTP | Also needs custom SMTP in practice: the built-in sender is heavily rate-limited (exact limit not confirmed) |
| Future Google / phone OTP | Add as identity providers behind our own session layer (extra work, SMS costs money) | Built in (phone needs a paid SMS gateway) |
| Risk | We own security bugs → mitigated by Hostel Mate patterns, argon2id, automated attack tests, no home-made crypto | Lower code risk; configuration risk (settings I can't see) |
**Recommendation:** own sessions. You get a portable, testable core and the correct cookie model. If your hackathon is < ~4 weeks away, Supabase Auth is the faster path (saves ≈ 6–8 days); say so and I'll switch the plan. Improvements over Hostel Mate: argon2id (OWASP first choice; Hostel Mate's scrypt N=16384 is below OWASP's minimum), password breach/length rules, durable rate limits, per-account lockout with backoff, session rotation on login, absolute + idle expiry, CSRF token (not only Origin check), request ids, audit trail.
Identity model: `accounts` + `identities(provider,subject)` so phone OTP / Google can be added without redesign. **Rural users often have no email;** phone-based login is a real product need and needs a paid SMS provider — a decision for later, not now.

## ADR-2 Hosting — one Render web service serves API and built frontend (same origin)
Removes CORS and third-party-cookie risk; allows strict CSP, one deploy. Wix stays live until you approve cutover. Trade-off: the public URL changes (`*.onrender.com` or a custom domain you own); free instances sleep after 15 minutes (≈ 1 min wake, loading page) and share 750 hours/month — fine for dev/staging; the demo window needs a plan decision (GS-005), **not purchased without your approval**.

## ADR-3 Database — plain PostgreSQL via `DATABASE_URL`; RLS on, keyed to the app user
- Dev: PGlite (embedded) or local Postgres on your Mac. Staging: free **Neon** (1 GB, scales to zero after 5 min, 100 CU-hours/month) or Render free Postgres (expires after 30 days, 1 GB). Production candidate: a **new Supabase project** (Postgres + private Storage; free plan: 2 active projects, 500 MB DB, 1 GB files, pauses after a week of inactivity) — the old project stays untouched as backup and counts as one of the two slots.
- Authorization in depth: the API connects as a restricted role (`gs_app`, **no BYPASSRLS, not the table owner**) and runs every request in a transaction with `SET LOCAL app.user_id = …`. RLS policies check `current_setting('app.user_id')`, so the same policies run on PGlite, Neon and Supabase and in CI. Application checks (`needCase`) run first; cross-user tests assert both layers. Migrations run as a separate owner role.
- Trade-off: Supabase's `auth.uid()`-based policies are not reused (they depend on Supabase Auth). Table designs are reused; policies are rewritten and tested.

## ADR-4 Storage — adapter interface, private by default
`StorageAdapter` (local filesystem in dev; Supabase Storage/S3-compatible in prod). Bucket private; every access goes through an authorized API call that returns a short-lived signed URL; server enforces size/MIME/extension allow-list, magic-byte sniffing, random object keys `case_id/uuid`, and records `sha256`. Trade-off: files pass through our server for validation (Render free memory is limited → stream, cap at e.g. 10 MB).

## ADR-5 ✔ Validation and API contracts — Fastify + TypeBox
JSON-schema validation on every route (body, params, query, response), typed handlers, generated OpenAPI → `API_REFERENCE.md`. Chosen over zod because Fastify-native schemas are validated, serialised and documented by one definition. New dependencies are listed in ADR-10.

## ADR-6 Domain model — normalize the core now, derive the rest
Normalized from day one: accounts, sessions, profiles, cases, case_members, land_records, parties/family members, documents, document_extractions (+ per-field provenance `empty|typed|ai|confirmed`), conversations, messages, ai_usage, consents, audit_log, rate_limits. Computed deterministically from those (not stored as blobs): issues, roadmap progress, funding gap, shares. Stored later only if needed: roadmap step overrides, approvals, packets, financial transactions (Track C). Deterministic logic (PMAY screening, money, value, shares, issue rules) moves to `packages/domain` with tests and is used by both server and web. Trade-off: the UI's `store.tsx` (localStorage case object) must be rewired to the API — the single largest frontend task.

## ADR-7 ✔ AI layer
Provider interface (OpenAI primary; others pluggable), server-owned conversation history, full case context built server-side from normalized data, SSE streaming, timeouts/retries, explicit `degraded` flag instead of silent canned replies, per-user and global daily budgets, `ai_usage` table (no content), prompt-injection rule: documents are data, never instructions. Official-source knowledge pack with citations; refuse when uncited.

## ADR-8 Email and phone
Adapter with dev outbox (like Hostel Mate) and one production provider chosen later; free options exist but usually need a verified sender/domain. No purchase without approval.

## ADR-9 ✔ Rate limiting and proxies
Durable limits in Postgres (survive restarts, work with several instances), keyed per account and per IP. `trustProxy` set to the exact number of proxy hops Render adds (verified by a test that spoofed `X-Forwarded-For` entries are ignored); never trust the leftmost client-supplied value. Separate stricter buckets for login, signup, reset, AI and uploads.

## ADR-10 Dependency allow-list (approval requested)
Runtime: `fastify`, `@fastify/cookie`, `@fastify/static`, `@fastify/helmet`, `@fastify/multipart`, `@fastify/type-provider-typebox` (+`@sinclair/typebox`), `pg`, `@electric-sql/pglite`, `@node-rs/argon2`, an SDK-free `fetch` for AI providers. Dev: `typescript`, `tsx`, `vitest` or Node test runner (Hostel Mate uses `node --test`; I'll keep it to avoid a dependency), `eslint`. Frontend keeps its current stack.

## ADR-11 Repository and workflow ✔
Monorepo: `apps/api`, `apps/web`, `packages/domain`, `packages/contracts`, `database/{migrations,seeds}`, `docs`, `scripts`, `legacy/` (recovered Wix files, read-only reference). Hostel Mate's commands: `npm ci`, `npm run db:migrate`, `npm run db:seed`, `npm test`, `npm run build`, `npm start`, `npm run check:repo`, `npm run test:http`. Node 24 (as Hostel Mate). Seeds are synthetic only; real data never enters dev/test.
