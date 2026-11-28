# Roadmap v2 — three tracks, reuse-based estimate (28 Nov 2026)
Supersedes the phase list in `DEVELOPMENT_ROADMAP.md` where they differ. Issue IDs: `MASTER_CHECKLIST.md`. Nothing here is started except read-only inspection and backups.

## 1. Reuse inventory (measured)
| Asset | Size | Reuse | Notes |
|---|---|---|---|
| React frontend (`frontend/`, branch `render-gemini-saathi`) | ~9,600 lines TS/TSX | **100% kept**, UI unchanged | Only API client, store sync hook and env config change. Must confirm it matches the live bundle (hash compare; Unknown) |
| Deterministic case logic `src/lib/case/*` (PMAY, money, value, shares, issues, roadmap, schemes) | ~1,900 lines | **Keep as is**; extract pure functions to `packages/contracts` so server can also run them | Needs the tests GS-014 asks for |
| Backend `render-gemini-saathi` | 1,267 lines JS | **Port, not rewrite**: `logic.mjs` (76) and `data.mjs` (316, column whitelists, path checks) near-verbatim to TS; `supabase.mjs` → auth plugin; `server.mjs` (663) split into modules | Already uses a **per-user Supabase client with the caller's JWT**, so RLS already applies to case routes |
| Supabase schema (22 tables, 56 policies) | live | **Keep**; additive migrations only | `private.is_case_*` helper functions are sound; 15 tables empty |
| Overlays (`india-network.js` 76 KB, `document-rescue.js` 37 KB, `guided-record.js` 14 KB, `homepage-refresh.js` 4 KB + 5 CSS) | ~190 KB | **Fold in unchanged** as `legacy-overlays/` modules first; rewrite only if touched | Cheap; keeps UX identical |
| `persistence.js` | 27 KB | **Replace** (the one real rewrite on the frontend) | Fixes GS-010, GS-218 |
| Tests | 6 backend tests, no frontend tests | Extend | |

Key simplification: because the existing server already talks to Supabase **as the user**, the new Fastify API keeps `supabase-js` user-scoped clients for all case/document routes. Direct `pg` connections are then needed only for migrations and a few admin jobs. **Authorization remains enforced twice**: (1) Postgres RLS evaluates the user's JWT; (2) a Fastify `needCase(caseId, role)` check runs first. Cross-user tests hit both layers. This avoids the RLS-aware-transaction machinery I proposed earlier and removes ~2 days.

## 2. Revised estimate (working days, one developer; includes tests for each task)
| Block | Was | Now | Why |
|---|---|---|---|
| M0 safety: backups, source map, schema export, config, staging, baseline | 4–6 | 3–4 | hashes, schema export, config record and source map are already done; remaining: file contents, staging project, baseline replay |
| M1 Fastify/TS skeleton + port routes + slice 1 (health, assistant, scan, rate limit/trustProxy/daily cap) | 3–4 | 4–5 | now includes porting all 1.3k lines |
| M2 auth plugin + case authz + cross-user suite | 5–6 | 3–4 | RLS-by-JWT reused |
| M3 persistence — **required subset**: conversations/messages, documents, extractions, land_record, case-JSON dry-run migration | 8–10 | 5–6 | non-essential tables deferred (below) |
| M4 AI layer: history, full context, streaming, fallback flag, usage log | 5–7 | 3–4 | provider code reused |
| M5 document pipeline (8 steps) | 6–8 | 5–6 | unchanged, genuinely new |
| M6 frontend: typed client, replace persistence.js, fold overlays, reproducible build, same-origin serve, staging rehearsal, cutover | 4–5 | 5–6 | persistence replacement is real work; offsets savings |
| M7 final tests, docs, new private repo, issues/milestones, secret scan | 4–5 | 3–4 | docs/tests accrue during M1–M6 |
| **Track B total (required)** | **39–51** | **31–39** | ~20% lower; no testing cut |
| Optional now: normalize family, issues, roadmap, pmay, financial tables (they are computed/derived in the UI today) | inside the above | +5–6 | Track C |
| Not planned: custom auth | +8–12 | 0 | you chose to keep Supabase Auth |
Track A content work **not previously estimated**: PMAY-G/PMAY rule verification and cited knowledge pack 3–4 d; demo journey, data kit, script, Q&A 3–4 d (≈ 6–8 d). Slice 1 of M1 is shared with Track A, so it is not double counted.

**Critical path** (strictly sequential): M0 → M1 → M2 → M3 → M5 → M6 ≈ 22–27 days. Everything else can overlap it. Calendar time is longer because of your classes and the Hostel Mate deadline (16 Dec), and because several steps wait on you.

## 3. What can run in parallel without conflicts
| Stream | Touches | Can run alongside |
|---|---|---|
| S1 Fastify skeleton, plugins, CI | `apps/api/src/{app,plugins}` | S2, S3, S5 |
| S2 DB baseline, migration runner, RLS/cross-user test harness | `database/`, `apps/api/test/db` | S1, S3 |
| S3 PMAY/knowledge-pack verification (research + data files) | `packages/contracts`, `knowledge/` | everything |
| S4 Frontend API client + overlay folding | `apps/web/src/api`, `legacy-overlays` | S1–S3, but needs S1's route contracts |
| S5 Docs, issue tracker, repo hygiene scripts | `docs/`, `scripts/` | everything |
| **Sequential, do not overlap:** route modules (cases → documents → assistant) because they share auth/authz plugin; DB migrations because they are ordered; the cutover steps. |
| **Waiting on you (run in background of my work):** Wix file download (D-file), Supabase Auth settings (GS-003), Render staging service/branch, hackathon date, any purchase (always-on instance). |

## 4. Track A — Critical fixes and hackathon readiness
Principle: every fix lands in the **new codebase**, not the old server, so nothing is thrown away. The old system stays live until cutover.
| Order | Task | Issues | Acceptance (measurable) | Verification evidence |
|---|---|---|---|---|
| A1 | Finish byte-exact copy of live Wix files + rebuild check | GS-001, 103, 201 | 13/13 files saved; SHA-256 equals MANIFEST | hash report committed |
| A2 | Supabase Auth hardening: leaked-password protection, min length ≥ 8, confirm email setting recorded | GS-003 | dashboard setting screenshot/advisor re-run shows warning cleared | `get_advisors` output |
| A3 | Staging: separate Render service on a **non-production branch** + separate Supabase project with synthetic data | GS-101, 220, 031 | staging `/health` OK; prod service untouched (no commit to `render-gemini-saathi`) | deploy ids |
| A4 | Slice 1 API (Fastify): health, `/api/assistant` (auth), scan, `trustProxy` correct, per-user+IP limits, daily AI cap, size limits, `degraded` flag, provider label from config | GS-002, 004, 006, 007, 029, 216 | unauthenticated assistant call → 401; 31st request/min from one client → 429 while another IP unaffected (tested with spoofed `X-Forwarded-For` ignored); follow-up question uses prior turns (test with scripted provider); provider failure returns `degraded:true`; body > limit → 413 | automated tests + CI log |
| A5 | Cold start decision | GS-005 | cold p95 < 3 s on chosen plan or a "warming up" UX | measured timings |
| A6 | Shared-device fix GS-218 (clear local case on sign-out; never upload another user's local state) | GS-218, 010 | scripted two-account test on staging: account B never sees A's data | test + recording. *If the hackathon precedes cutover, a ≤10-line patch to live `persistence.js` is the only deliberate temporary change; I'll ask first.* |
| A7 | PMAY-G rules/instalments verified from official sources; cited knowledge pack; refuse when unsure | GS-016, 017, 018 | each rule has a source URL + retrieval date; 20-question eval, 0 uncited rule claims | eval report |
| A8 | Demo journey, synthetic data kit, script, claims-vs-evidence, judge Q&A | GS-104–109 | journey passes 3 consecutive runs on staging | run log |
| A9 | Revoke `TRUNCATE/TRIGGER/REFERENCES` from `authenticated` | GS-217 | privilege query shows only SELECT/INSERT/UPDATE/DELETE; RLS suite still green | migration + test |

## 5. Track B — Architectural modernization (M0–M7 above)
Acceptance for the tracks' gates:
- **B-Gate 1 (after M2):** 100% of authenticated routes covered by a cross-user test; user B receives 403/404 for every case, document, conversation and signed-URL request of user A; storage download of A's path with B's token fails; anonymous requests fail. Test suite runs in CI on every push.
- **B-Gate 2 (after M3):** dry-run on a copy shows 0 rejected records for current data; migration is idempotent (second run changes 0 rows); row counts equal; rollback script restores the pre-migration state in staging.
- **B-Gate 3 (after M5):** a synthetic jamabandi goes upload → extraction → user confirms → case updated → reload shows it; AI values never overwrite confirmed values (test).
- **B-Gate 4 (cutover):** staging E2E passes 3×; mobile Safari + Chrome login persists across reload; old Wix site untouched; rollback = previous Wix upload + previous Render deploy documented and rehearsed. **Requires your explicit approval.**

## 6. Track C — Long-term production improvements
Normalize the remaining tables; family sharing via `case_members` (roles owner/member/advisor already exist); Mumbai-region DB; durable rate limiting store; uptime/alerting and cost dashboards; retention + delete-my-data automation; accessibility and language QA; official-source change monitoring; phone/Google login via Supabase; offline/WhatsApp access; legal and privacy review before real-user launch.

## 7. Approvals I will ask for before acting
Any production change; any irreversible migration; any purchase (always-on Render, extra Supabase project); any change to authentication; creating the GitHub repository (private from creation); pushing anything to the live Render branch.
