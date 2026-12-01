# Security checklist (OWASP ASVS Level 1 subset) — status 2026-11-29

Every row names the test or artefact that proves it. **Done** means an automated test in CI exercises it. **Staging** means observed on the staging deployment (audit #29), not re-tested by CI. Nothing here is a penetration test.

## Authentication and sessions
| Control | Status | Evidence |
|---|---|---|
| JWT verified: signature, exp, iss, aud, role; `alg=none`, tampered, expired tokens → 401 | Done | `auth.test.ts` "unauthenticated, tampered, expired…" |
| Tokens only in HttpOnly SameSite cookies; never in bodies; `document.cookie` has no session | Done | `auth.test.ts`; `scripts/e2e/ui.mjs` |
| Generic errors: wrong password = unknown user; signup identical for existing address | Done | `auth.test.ts` |
| Logout always clears cookies, renews an expired access token to revoke the session, and reports whether revocation succeeded; refresh only from the refresh cookie | Done | `auth-logout.test.ts`, `auth-session-csrf.test.ts`, `ui.mjs` |
| Password recovery / email links single-use; callback token never logged | Done | `auth.test.ts` (recovery journey), `hardening.test.ts` (log test) |
| Re-authentication before account deletion; every attempt rate limited | Done (fake Auth provider) | `privacy.test.ts` |
| Leaked-password protection (Supabase Auth) | **Not available on the free plan** (confirmed by MK 2026-11-29). **Accepted risk** for the hackathon, compensated by: minimum 10 characters enforced by our API (`Password` schema), email confirmation required, signup/login/recovery rate limits, identical responses for new and existing addresses. The advisor WARN stays by design. Revisit on a paid plan, or add our own breached-password check | audit #3 |

## Access control
| Control | Status | Evidence |
|---|---|---|
| Every API route classified; CI fails if a route is added without a class | Done | `route-matrix.test.ts` "route inventory" |
| Every protected route × {anonymous, stranger, read-only member, owner}: 401 / 403-404 / no data change | Done | `route-matrix.test.ts` "authorization matrix" |
| Cross-case id swapping (A's family/document/extraction/conversation id under B's own case) refused | Done | `route-matrix.test.ts` |
| Row-level security on every table; exact table-grant matrix and policy inventory pinned | Done | `migrations.test.ts`, `rls.test.ts` |
| API database role restricted (not superuser, no BYPASSRLS, cannot SET ROLE); identity is transaction-local | Done (PGlite and real Postgres 16) | `rls.test.ts`, `pg-pool.test.ts` |
| SECURITY DEFINER functions pin `search_path`; only two are callable by the API role | Done | `migrations.test.ts` |
| Ownership verified before every blob read/delete; case delete removes blobs | Done (memory storage) | `documents.test.ts` |
| Shared device: sign-out then another user signs in sees nothing; no case data in any browser storage | Done | `isolation.test.ts`; `ui.mjs` two-account block |
| Member write attempts: refused by RLS and reported as 403 (was 500 before 2026-11-29) | Done | `route-matrix.test.ts` |
| Admin routes | None exist (no admin API) | `route-matrix.test.ts` inventory |
| Known deviation: list reads by a non-member return 200 with an empty list, not 404 (same answer as for a case that does not exist, so nothing leaks) | Accepted | `route-matrix.test.ts` |

## CSRF, headers, CSP
| Control | Status | Evidence |
|---|---|---|
| State-changing requests need same-origin `Origin` and a signed per-user CSRF token; forged/foreign tokens refused | Done | `auth.test.ts`, `isolation.test.ts` |
| Helmet headers; CSP `script-src 'self'` (no inline scripts), `frame-ancestors 'none'`, HSTS in production, `no-referrer`, API `no-store` | Done + Staging | `auth.test.ts` headers test; audit #29 |
| CSP `style-src` still allows `'unsafe-inline'` (React inline styles) | Accepted risk, documented | `plugins/security.ts` |

## Input validation and uploads
| Control | Status | Evidence |
|---|---|---|
| Every body route has a schema that rejects unknown fields; every `:param` has a schema | Done | `route-matrix.test.ts` inventory |
| Extra field / non-object / 70 KB body → 400 / 400 / 413 on every body route, nothing stored | Done | `route-matrix.test.ts` "payload policy" |
| JSON body limit 64 KB globally; uploads streamed with a separate cap (`UPLOAD_MAX_BYTES`, 10 MB) | Done | `app.ts`; `documents.test.ts` |
| Module inputs: unknown module → 400; oversize → 413; nested data accepted; stale version → 409 | Done | `isolation.test.ts` |
| Uploads: type decided by magic bytes (PDF/JPEG/PNG/WebP only); lying content-type ignored; download is attachment + nosniff | Done | `documents.test.ts` |
| Uploaded documents are not scanned for malware | **Not done** — mitigated by never serving inline and never executing | — |

## SSRF
The API makes outbound requests only to fixed hosts: Supabase (URL validated against `https://<ref>.supabase.co` in production), and the configured AI provider endpoint. No request URL is built from user input. Evidence: code search for `fetch(` in `apps/api/src` (provider.ts, storage.ts, auth-provider.ts); `config.ts` URL validation test in `hardening.test.ts`.

## Logging and errors
| Control | Status | Evidence |
|---|---|---|
| Error shape `{error, message, requestId}` on 400/401/404/500; id equals `x-request-id`; no stack/path/secret in body | Done | `hardening.test.ts` |
| Logs contain no cookie, authorization, CSRF header, session cookie value, password, one-time link token or request body | Done (found and fixed: link tokens were logged via the query string) | `hardening.test.ts` |
| `/api/health` returns only `{ok}`; DB failure → 503 `{ok:false}` without details | Done | `hardening.test.ts` |
| Production refuses to start with missing/invalid settings, naming variables, never values | Done | `hardening.test.ts` |
| Graceful shutdown: SIGTERM → exit 0, port released | Done (dev mode, PGlite) | `hardening.test.ts` |
| Audit log of sign-up, sign-in, password change, case and account deletion; 400-day retention | Done | `privacy.test.ts` |

## Rate limiting and cost
| Control | Status | Evidence |
|---|---|---|
| Login/signup/recover/password limits per IP and per account; durable across restarts | Done | `auth.test.ts` |
| `TRUST_PROXY_HOPS` | Measured on staging: 3 (Render + Cloudflare) | audit #29 |
| AI: per-user minute/day quotas and a global daily cap; concurrency safe | Done | `ai.test.ts` |

## Secrets and supply chain
| Control | Status | Evidence |
|---|---|---|
| No secrets or documents in the repository (pattern scan in CI); `.env` ignored | Done | `repo-scan.test.ts` |
| Supabase secret key server-side only (Render env); never sent to the browser | Done | `config.ts`; `repo-scan.test.ts` |
| `npm audit --omit=dev --audit-level=high` in CI; result 0 vulnerabilities (2026-11-29) | Done | `.github/workflows` |

## Privacy
| Control | Status | Evidence |
|---|---|---|
| Consent before any AI use; withdrawal respected | Done | `ai.test.ts` |
| Account deletion (cases, documents, conversations, files, Auth user) and operational-data retention | Done in code and tests; **real Supabase admin delete not yet exercised** | `privacy.test.ts`; `docs/PRIVACY.md` |

## Not verified / open
- Real Supabase Storage and Auth admin end-to-end (audit #11, #52) — needs MK's go-ahead for a synthetic staging account.
- Migrations 0005–0007 applied to staging Supabase (2026-11-29, 12/12 schema checks); new auth/logout code deployed the same day but **not yet verified against real Supabase** (expired-token logout, two-tab renewal, lost refresh response, Safari/iPhone).
- Safari/iOS behaviour; manual screen-reader audit (axe only: `scripts/e2e/a11y.mjs`).
- Live Sahayak evaluation (`npm run eval:sahayak`) — MK.

Never touch: the original Wix site, the old Render services, the old Supabase project. `scripts/demo-accounts.mjs` is allow-listed to the new project only.
