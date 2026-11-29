# Security checklist (status 2026-11-29; evidence in the cited tests)

| Control | Status | Evidence |
|---|---|---|
| JWT verification (signature, exp, iss, aud, alg none rejected) | Done, tested | `auth.test.ts` |
| Tokens only in HttpOnly cookies; never in response bodies | Done, tested + e2e (`document.cookie` has no session) | `auth.test.ts`, `scripts/e2e/ui.mjs` |
| CSRF (signed per-user token + Origin check) | Done, tested; token from another session rejected | `auth.test.ts`, `isolation.test.ts` |
| Rate limits: login/signup/recover/password, per-IP and per-account; durable | Done, tested | `auth.test.ts` |
| Proxy trust (`TRUST_PROXY_HOPS`) | Measured on staging: 3 behind Render+Cloudflare | audit #29 |
| Row-level security on every table; restricted DB role; no privilege escalation | Done, tested | `rls.test.ts`, `pg-pool.test.ts` |
| Cross-user matrix (B cannot read/modify/delete A's data via any route) | Done, tested | `cases.test.ts`, `isolation.test.ts` |
| Shared-device sign-out then sign-in as another user | Done, tested | `isolation.test.ts` |
| Private storage, ownership check before every blob operation, case delete removes blobs | Done, tested (memory storage) | `documents.test.ts` |
| Uploads: content sniffing (only PDF/JPEG/PNG/WebP accepted) and a size limit | Done, tested | `documents.test.ts` |
| Consent before any AI use; withdrawal respected | Done, tested | `ai.test.ts` |
| AI cost control: per-user quotas and global daily caps | Done, tested (concurrency, restart) | `ai.test.ts` |
| Sahayak grounding: sources, refusal gate, figure checks | Done, tested; live-model eval needs MK (`npm run eval:sahayak`) | `grounding.test.ts` |
| Security headers/CSP (script-src 'self', no inline) | Done on staging | audit #29 |
| Dependency audit | `npm audit`: 0 vulnerabilities (2026-11-29) | CI |
| Secrets: none in the repo; server key only in Render env | Checked by repository scan | `repo-scan.test.ts` |
| Leaked-password protection (Supabase Auth) | **NOT enabled** (advisor WARN) — dashboard setting, MK | audit #3 |
| Account deletion, data retention/purge | **Not implemented** | audit #52 |
| Real-storage (Supabase) end-to-end run | **Not run** | audit #11 |
| Manual screen-reader / keyboard audit | **Not done** (automated axe scan only) | `scripts/e2e/a11y.mjs` |

Never touch: the original Wix site, the old Render services, the old Supabase project. `scripts/demo-accounts.mjs` is allow-listed to the new project only.
