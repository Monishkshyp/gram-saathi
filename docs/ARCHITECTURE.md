# Architecture (as built, 2026-11-29)

One deployable: a Fastify 5 + TypeScript API that also serves the built React/Vite UI (same origin), backed by Supabase (Auth, Postgres, private Storage).

```
Browser (React 19, Vite, TanStack Router, Tailwind 4)
   │  same-origin fetch, HttpOnly cookies, CSRF header
   ▼
Fastify API (apps/api)  ── GoTrue REST (server side only) ──►  Supabase Auth
   │  per-request DB role = restricted gs_api; RLS by user id
   ├──────────────────────────────────────────────────────►  Supabase Postgres (RLS on every table)
   ├── ownership check, then service key ───────────────────►  Supabase Storage (private bucket case-documents)
   └── AI provider (OpenAI primary, model from env) ────────►  only after consent, quotas, grounding gate
```

## Where things live
- `apps/api/src/modules/{auth,cases,ai}`: routes. `plugins/{session,rate-limit,security,auth-provider}`. `ai/{prompts,knowledge,provider}`. `db/` pg pool + PGlite for tests.
- `apps/web/src/lib/case/*`: deterministic business logic (pmay, money, value, shares, issues) as pure TypeScript with golden tests. `pmay-facts.ts` is the single source for PMAY-G numbers (see `docs/inventory/PMAY_FACTS.md`).
- `scripts/`: e2e (Playwright against a fake auth/AI server), `demo-accounts.mjs`, `eval-sahayak.mts`, smoke scripts.

## Key decisions
- Deterministic logic is never delegated to the model. Sahayak only quotes `officialSources` (cited) and `verifiedCalculations`.
- Auth: the browser never sees tokens. `gs_at`/`gs_rt` are HttpOnly; `gs_csrf` is a signed per-user token sent as `x-csrf-token`; Origin is checked on writes.
- Email links (verify, recover) hit `/api/auth/callback?token_hash=&type=`, which exchanges the token server-side, sets cookies and redirects to fixed client routes `/auth/verified|reset|invalid`.
- Documents: bytes go to a private bucket under `<case id>/<document id>`; every blob operation first proves ownership through an RLS-scoped row lookup; downloads are `attachment`; the PDF preview is rendered client-side with pdf.js from the in-memory file.
- Limits: per-user minute/day limits and global daily AI caps are rows in `rate_limits` (atomic upsert), so they hold across restarts and instances.
- Optimistic concurrency: cases and per-module inputs carry a `version`; stale writes get 409 `version_conflict`.

## Known limits
- Access tokens are stateless JWTs: logging out clears cookies and revokes the refresh token, but an already-copied access token works until it expires.
- The knowledge pack covers PMAY-G only. Instalment splits are not verified. Regional-language UI beyond Hindi covers navigation labels only.
