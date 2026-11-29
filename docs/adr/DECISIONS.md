# Architecture decisions (accepted 28 Nov 2026)
Owner decisions are in **bold**; technical conclusions are mine and are open to challenge. Hackathon submission **13 Dec 2026**, functional build target **6 Dec**, exams from **7 Dec**.

## D-1 Authentication — **managed Supabase Auth, new project, new accounts only**
No custom auth engine, no Argon2. Existing project/accounts stay untouched as a backup.
**Same-origin session integration (evaluated):** the browser never holds Supabase tokens. Fastify exposes `/api/auth/{signup,login,logout,recover,callback}`; it calls Supabase Auth server-side, stores access+refresh tokens in `HttpOnly; Secure; SameSite=Lax` cookies, refreshes before expiry and revokes on logout. Email verification and recovery links return to `/api/auth/callback` (token-hash exchange). This is one auth system (Supabase) with a thin server-side session bridge, not a second one. Rejected alternative: supabase-js in the browser with tokens in localStorage (faster by ≈1.5 days, but tokens readable by any injected script). CSRF: SameSite=Lax + Origin check + per-session CSRF header on mutating routes.
Abuse protection: Supabase Auth rate limits + our per-IP/per-account limiter in front of signup/login/recover; min password length 10 is enforced by our API (and must be set in Supabase). **Correction 2026-11-29:** the Supabase security advisor reports *leaked-password protection DISABLED* on the new project (WARN); it is a plan-gated Supabase feature and MK confirmed on 2026-11-29 that it is not available on the free plan, so it is an accepted risk (GS-003) with compensating controls in SECURITY.md. **Known limit:** Supabase's built-in email sender is rate-limited (exact free-plan figure not confirmed) — demo accounts are pre-created by an admin script; custom SMTP is a later decision.

## D-2 Database access — **keep native RLS policies** (answer to the open question)
Evaluated: (a) supabase-js user clients over PostgREST; (b) direct `pg` with a transaction-scoped user identity.
Chosen: **(b) in the PostgREST-compatible form**, because it keeps Supabase's native policies (`auth.uid()`), needs no policy rewrite, and — unlike (a) — runs identically on local PGlite/Postgres, so RLS tests run offline and in CI.
- Pool connects as login role `gs_api`: `NOLOGIN`-style grants only, **not owner, not superuser, no BYPASSRLS**, member of `authenticated`.
- Each request runs in one transaction: `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', $1, true)` so `auth.uid()` works exactly as in Supabase. `SET LOCAL`/`set_config(..., true)` are transaction-scoped and revert at COMMIT/ROLLBACK, so a pooled connection cannot carry identity into the next request (also safe with Supabase's transaction pooler). Never use session-level `SET`.
- Mandatory tests: (1) identity does not survive a transaction; (2) 100 interleaved requests from two users on a pool of size 1 see only their own rows; (3) `gs_api` cannot read other users' rows even if the app code omits the filter; (4) migrations/maintenance use a different owner role and are never reachable from request handlers.
- Application check `needCase(caseId, role)` runs first; RLS is the second wall.
Local development: **PGlite + a small `auth` shim (roles, `auth.uid()`, `auth.jwt()`) is the default** (no Docker needed on the MacBook Air). The real new Supabase project is used for integration/staging runs with synthetic data. Supabase CLI local stack remains optional (needs Docker).

## D-3 Hosting — **one Render web service, same origin**
Fastify serves the built React app and `/api/*`. Wix stays live until MK approves cutover. Free web services sleep after 15 minutes (≈1 min wake), so a demo-day warm-up routine (or paid plan, MK's call) is needed (GS-005).

## D-4 Database model — **normalized core, computed derivatives**
Normalized: profiles, cases, case_members, land_records, family_members, documents, document_extractions (+ per-field provenance), conversations, messages, ai_usage, consents, audit_log, rate_limits. User-entered module inputs that have no natural relational shape yet (money plan inputs, scheme questionnaire answers) are stored in `case_inputs(case_id, module, schema_version, data jsonb)` — typed, validated by TypeBox, versioned — and issues/roadmap/funding gap are **computed** from them with the existing deterministic code. Historical snapshots are stored only for confirmations and generated packets.

## D-5 Dependencies — approved list
`fastify`, `@fastify/cookie`, `@fastify/static`, `@fastify/helmet`, `@fastify/multipart`, `@fastify/type-provider-typebox`, `@sinclair/typebox`, `pg`, `@electric-sql/pglite`, `@supabase/supabase-js` (server-side auth calls only), `jose` (JWT verify via JWKS; justified: avoids hand-written JWT code), dev: `typescript`, `tsx`, Node test runner. Pin exact versions, commit the lockfile, run `npm audit` in CI. Nothing else without a stated purpose.

## D-6 Development environment
Local first on the Mac; synthetic data only; no purchases without approval. Free staging candidates, from vendor pages read 28 Nov: Supabase free (2 active projects, 500 MB DB, 1 GB files, pauses after a week idle), Render free web (sleeps after 15 min, 750 h/month), Neon free (1 GB, scale-to-zero). Plan: **new Supabase project** = staging *and* demo backend (free slot #2; the old project occupies #1); Render free service on a **non-production branch**; no Neon needed.

## D-7 GitHub
`Monishkshyp/gram-saathi` (private) is the source of truth. Issues are generated from `scripts/tracker/issues.json` so the checklist and tracker cannot drift. Close an issue only when its acceptance criteria have verification evidence recorded in the issue.

## D-8 Scope and priority (MoSCoW)
MUST = secure vertical slice by 6 Dec. SHOULD = remaining existing functionality, by 12 Dec as time allows. POST-HACKATHON = hardening and nice-to-haves. **Fallback:** the existing live site stays the submission vehicle unless the new journey passes its gate on 5 Dec. See `docs/DEVELOPMENT_ROADMAP.md`.


## D-9 Email delivery (GS-236)
Verification and recovery mail is sent through a **custom SMTP provider (Brevo)** configured by MK in the Supabase dashboard (no code change, no secret in the repo); Supabase email templates use the `token_hash` callback `/api/auth/callback`. Evidence: Supabase auth logs of 2026-11-28 show `user_confirmation_requested` followed by a successful `/verify` for signups made from the staging origin. Demo accounts are created pre-verified by the admin API script (GS-230). Limits of the Brevo free tier are not recorded here and must be checked before any real-user launch.
