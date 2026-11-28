# Roadmap v3 — rebuild with relaxed migration (28 Nov 2026)
Supersedes `ROADMAP_TRACKS.md` effort numbers. Working days for one developer, tests included in every task. Hackathon date is still unknown (decision D1).

| Milestone | Scope | Days |
|---|---|---|
| M0 Foundation | recover Wix files into `legacy/`; private repo; Mac dev setup; CI skeleton; hygiene/secret scan | 3–4 |
| M1 Platform core | Fastify+TS app, config, error/request-id/logging, helmet/CSP, validation, DB adapter (pg+PGlite), migration runner, test harness, `check:repo`, `test:http` | 4–5 |
| M2 Authentication | accounts, argon2id, sessions, verify, reset, lockout, CSRF, email adapter, attack tests | 7–9 |
| M3 Schema v2 + authorization | normalized migrations, RLS keyed to `app.user_id`, `needCase`, cross-user suite | 6–8 |
| M4 Domain API | cases, land records, family, issues/roadmap/money computed; `packages/domain` extracted from `frontend/src/lib/case` | 5–7 |
| M5 Documents | storage adapter, validated uploads, signed URLs, 8-step extraction pipeline, confirm flow | 6–8 |
| M6 AI | providers, history, context, streaming, limits, knowledge pack, evaluation set | 5–6 |
| M7 Frontend | recovered source, reproducible build, typed client, React auth screens, rewire `store.tsx`, fold overlays, E2E | 8–10 |
| M8 Hardening and release | staging, security review, load/latency, docs, issue closure, cutover rehearsal | 4–5 |
| **Total (own auth)** | | **48–62** |
| Same plan with Supabase Auth instead | M2 shrinks to 1–2 d, M3 keeps `auth.uid()` policies | 41–54 |

Why higher than the 31–39 patch-and-port estimate: that plan kept the old data model and Supabase Auth. This plan removes the old persistence, account migration and API-compatibility work (≈ –8 d) but adds a full authentication system, a normalized domain model and a frontend rewire (≈ +25 d). What it buys: no throw-away work, one origin, local-first testing, portable stack.

**Vertical slice for a hackathon (V1), ≈ 26–32 d:** M0, M1, M2, M3 (core tables), M4 (case + land record + family), M5 (upload + extraction + confirm), M6 (history, context, limits), M7 (minimum wiring) — everything else stays as it works in the UI today and is computed, not stored. If the date is earlier than that, the old live site remains the demo vehicle and Track A fixes apply to it only where cheap.

**Parallel streams without conflict:** (S1) M1 core ‖ (S2) schema/RLS design and policy tests ‖ (S3) PMAY/knowledge-pack verification ‖ (S4) Wix recovery and frontend build reproduction ‖ (S5) docs/issues. Sequential: M2 → M3 → M4 → M5; frontend rewire after M4 contracts exist.
