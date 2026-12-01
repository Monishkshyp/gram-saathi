# Authentication and sessions

Describes what the code does as of 2026-11-29. Provider: Supabase Auth (email + password). The API never stores passwords and never sees them after forwarding to the provider.

## Flow
1. **Sign up** `POST /api/auth/signup` → provider creates the user and sends a verification email. The response is the same whether or not the address already exists (no account enumeration). No session is issued until the email is verified.
2. **Verify** — the email link goes to `GET /api/auth/callback?token_hash=…&type=signup`. The server exchanges the one-time token, sets the session cookies and redirects to `/auth/verified` (or `/auth/invalid`).
3. **Sign in** `POST /api/auth/login` → cookies set; body contains no tokens. Wrong password and unknown user give the same error.
4. **Refresh** `POST /api/auth/refresh` uses the refresh cookie (sent only to `/api/auth/*`).
5. **Recover** `POST /api/auth/recover` (always 202) → email link `type=recovery` → callback → `/auth/reset` with a session → `POST /api/auth/password` sets a new password.
6. **Sign out** `POST /api/auth/logout` clears the cookies.
7. **Delete account** `POST /api/account/delete` requires the current password again and `confirm: "DELETE"`; see PRIVACY.md.

## Cookies
| Cookie | Content | Flags | Lifetime | Path |
|---|---|---|---|---|
| `gs_at` | access token (JWT) | HttpOnly, SameSite=Lax, Secure in production | 7 days (the JWT itself expires sooner; refresh renews it) | `/` |
| `gs_rt` | refresh token | HttpOnly, SameSite=Lax, Secure | 30 days | `/api/auth` only |
| `gs_csrf` | `nonce.HMAC(secret, sub, nonce)` | readable by JavaScript, SameSite=Lax, Secure | 7 days | `/` |

The browser keeps no tokens in `localStorage`/`sessionStorage`/IndexedDB (asserted in `scripts/e2e/ui.mjs`). The only stored item is the language choice.

## Token verification (`plugins/session.ts`)
Access tokens are verified locally against the project's JWKS: signature, `iss = <SUPABASE_URL>/auth/v1`, `aud = authenticated`, `role = authenticated`, algorithms ES256/RS256 only (so `alg=none` and HS256 downgrades fail), 5 s clock tolerance, `sub` must be a UUID. Tampered, expired, wrong-issuer, wrong-audience, wrong-role and `alg=none` tokens are all 401 (`auth.test.ts`). Accounts deleted by this process are also refused immediately (in-memory list, two hours; after that the token's own expiry applies).

## CSRF
Every non-GET request must carry (a) an `Origin` equal to `PUBLIC_ORIGIN` and (b) header `x-csrf-token` equal to the `gs_csrf` cookie **and** a valid HMAC for the signed-in user. A token minted for another user or tampered with is refused with `403 csrf` even if the cookie is present (`auth.test.ts` regression test, `isolation.test.ts`). Public auth routes are protected by the Origin check and rate limits.

## Authorization
`needAuth` runs on every protected route (a per-plugin hook, so a new route in an existing module is protected by default). Case access is then enforced by the database: queries run as the user under row-level security (DATABASE.md). `route-matrix.test.ts` proves, for every route, the outcome for anonymous / stranger / read-only member / owner and fails CI if a route is added without being classified. There are no admin routes.

## Rate limits (durable, in table `rate_limits`)
| Bucket | Limit | Key |
|---|---|---|
| `auth_ip` | 30 / 10 min | IP (sign-in, sign-up, recovery, callback only) |
| `refresh_session` / `refresh_ip` | 60 / 10 min · 300 / 10 min | refresh-cookie digest · IP |
| `logout_session` / `logout_ip` | 20 / 10 min · 300 / 10 min | refresh-cookie digest (IP if no cookie) · IP |
| `signup_email` | 5 / hour | email |
| `login_email` | 8 / 10 min | email |
| `recover_email` | 3 / hour | email |
| `password_user` | 5 / hour | user |
| `account_delete_user` | 5 / hour | user |
Exceeding returns `429` with `Retry-After`. The client IP honours `TRUST_PROXY_HOPS` (3 on Render: socket → Render router → Cloudflare → client, measured on staging).

## What logout does and does not guarantee
1. **Local sign-out is certain.** `POST /api/auth/logout` always clears this browser's cookies (access, refresh, CSRF proof, expiry hint), even if the provider is down, the request was rate limited, or the refresh cookie is missing.
2. **Provider revocation is attempted properly and reported honestly.** The server asks Supabase to end the user's sessions (`/logout?scope=global`: this signs the user out on **all** devices). Supabase needs a currently valid access token for that, so if the one in the cookie has expired the server first renews it with the refresh token, then revokes. The response is `{ "ok": true, "localCleared": true, "revoked": true|false }` (plus `"limited": true` when the per-session logout budget was used up). `revoked: false` means the server-side session may still be live; the web app then tells the person so. A refresh token the provider already rejects counts as revoked (nothing is left to end). Provider failures are logged without tokens.
3. **An access token stays valid until it expires.** The API verifies tokens offline against the project's keys and keeps no list of revoked tokens, so a copied access token keeps working for the rest of its lifetime (about an hour) after logout, password change, or sign-out on another device. The only exception is accounts deleted through this API: their tokens are refused immediately by the process that handled the deletion (memory only, two hours; another instance would accept them until expiry, but the user's data is gone).
4. **Rate limits:** renewal and logout are limited per session (a digest of the refresh cookie: 60 renewals / 20 logouts per 10 minutes) with a high per-address ceiling (300 per 10 minutes) so many people behind one shared address do not block each other. They no longer draw on the sign-in/sign-up budget.
5. **Web app behaviour:** if the logout request cannot reach the server, the app stays signed in and says so (cookies are still there; showing a signed-out screen would be false). If the server answers `revoked: false`, the app signs the screen out and shows a lasting notice. A dropped connection while renewing a session is never treated as being signed out.
6. **Sessions older than this release** have no refresh-bound CSRF proof; they keep working until renewed or until the access token lapses, then must sign in again.
These are properties of stateless JWTs; shortening the lifetime (Supabase dashboard → Auth → JWT expiry) narrows items 2–3 at the cost of more refreshes.

## Known gaps
- Supabase "leaked password protection" is **not available on the free plan** (confirmed 2026-11-29), so it is an accepted risk; the compensating controls are listed in SECURITY.md. The advisor will keep showing it as a WARN.
- Email is sent through the Brevo SMTP account configured in Supabase (decision D-9); its sending limits are Brevo's and Supabase's, not enforced by this app.
- The real Supabase admin `deleteUser` call used by account deletion has only been tested against a fake provider.
- No multi-factor authentication.
