# Development roadmap v4 (28 Nov 2026) — MUST / SHOULD / POST-HACKATHON
Supersedes v1–v3 (kept in `docs/audit/`). Task detail, acceptance criteria and dependencies live in the GitHub Issues and `docs/MASTER_CHECKLIST.md` (both generated from `scripts/tracker/issues_data.py`).

**Dates:** functional build **6 Dec** · exams from **7 Dec** · submission **13 Dec**. **Today is 28 Nov** (8 calendar days to the build target).

## 1. Honest feasibility
- Engineering effort (developer-days, tests included) of everything marked MUST: **≈ 26 days**. SHOULD: ≈ 12.5. POST-HACKATHON: ≈ 13. Calendar available to 6 Dec: **8 days**. That is ≈ 3.3 engineering days per calendar day — not achievable at a normal developer pace. It is *possible* only with long sessions, fast review turnaround from you, and your external steps done on time. I will not claim it is safe.
- Therefore the plan is built around **gates with a decision**, not around hope: a secure vertical slice first, and the existing live site stays the submission vehicle unless the gate passes.
- **Cut line inside MUST ("M1-core", ≈ 17 days):** auth bridge, schema+RLS, authorization + cross-user tests, cases/land record/applicant/documents/chat in tables, document pipeline, Ask Saathi with history+context+degraded flag, rewired UI for those entities, staging deploy, one journey. If behind schedule, these are cut in this order: (1) GS-016/017 become "labelled unverified in the UI" instead of verified; (2) family members persist through `case_inputs` instead of their own table; (3) GS-105/233/227 shrink to their minimal acceptance; (4) overlays stay as recovered legacy modules (GS-242, SHOULD).
- **Never cut:** authentication, RLS and authorization tests, upload validation and private storage, consent before AI use, rate limits, secrets hygiene, honest labelling.

## 2. Calendar plan (target; adjusts at each gate)
| Date | Engineering focus | Needs from MK |
|---|---|---|
| Sun 29 Nov | GS-223 scaffold+CI, GS-211, GS-203/216 API core; GS-001 file transfer | Create new Supabase project; move `gram-saathi-wix-live-bundle.json` into the GramSaathi folder; Node 24 on Mac |
| Mon 30 Nov | GS-204 schema, GS-205 RLS access + leak tests; GS-016/017 research (parallel) | — |
| Tue 1 Dec | GS-224 auth bridge, GS-206 authorization matrix. **Gate G1: auth + cross-user tests green locally** | Set Supabase Auth settings (GS-003) |
| Wed 2 Dec | GS-225 case_inputs, cases/land/family API, GS-002 limits, GS-012; GS-229 staging deploy. **Gate G2: staging login works on iPhone + Chrome** | Create Render staging service, set secrets in dashboard |
| Thu 3 Dec | GS-008 pipeline + GS-019 consent, GS-209 Ask Saathi | Provide AI key via Render dashboard only |
| Fri 4 Dec | GS-226/227/208 frontend rewire (started earlier in parallel from 1 Dec) | Review UI parity |
| Sat 5 Dec | GS-104 journey ×3, GS-233 review. **Gate G3 (evening): GO/NO-GO** | Decision |
| Sun 6 Dec | Freeze; fixes only; GS-105/106/107 | Rehearse once |
| 7–12 Dec | Exams: only fixes and SHOULD items you have time to review; GS-214 cutover plan; M2 items if energy remains | Approve cutover (or not) |
| 13 Dec | Submit | — |
**NO-GO outcome (G3):** submit the existing live site; present the new architecture as in progress with its test evidence; optional low-risk interim hardening of the old site (GS-235) only with your approval.

## 3. Milestones
### Milestone 1 — Secure vertical slice (MUST, due 6 Dec) — ≈ 26 eng. days
Acceptance (all measurable): CI green (check:repo, typecheck, tests); cross-user matrix passes for every route; identity does not leak across pooled DB connections (test); tokens only in HttpOnly cookies; upload limits enforced; AI endpoints require auth and are rate/budget limited; journey GS-104 passes 3× on staging; no secrets in repo (scan). Task table: `docs/MASTER_CHECKLIST.md`, section M1.

### Milestone 2 — Full functionality parity (SHOULD, due 12 Dec as time allows) — ≈ 12.5 eng. days
Remaining modules wired to `case_inputs`/tables, overlays folded in (GS-242), streaming (GS-015), pipeline hardening (GS-210), shared domain package (GS-228), grounding with citations (GS-018), accessibility (GS-022), languages (GS-023), delete-my-data (GS-232), browser E2E (GS-234), SMTP decision (GS-236), judge Q&A and pilot plan (GS-108/109). Acceptance: every existing module reachable and persisted for a signed-in user; visual parity checked on key screens.

### Milestone 3 — Hardening and production readiness (POST-HACKATHON, no due date) — ≈ 13 eng. days
Google/phone login (GS-237), family sharing (GS-238), observability/alerts/cost dashboards (GS-024/239), further normalization (GS-240), bundle performance (GS-027), region decision (GS-025), legal/privacy review (GS-241), cleanup of old services after approved cutover (GS-031).

## 4. Engineering effort versus elapsed time
Effort numbers assume focused work with tests included. Elapsed time is longer because of: your review turnaround, steps only you can do (Supabase project, Render service, secrets, file transfer, approvals), free-tier cold starts, your exams. Parallel streams that do not conflict: (S1) API core + schema + RLS tests; (S2) frontend recovery and rewire against the typed client using mocked responses; (S3) PMAY fact verification; (S4) docs/issues. Must stay sequential: migrations (ordered), auth → authorization → document routes, cutover steps.

## 5. Reusable components (not rewritten)
~9,600 lines of React UI and ~1,900 lines of deterministic case logic (kept; behaviour locked by golden tests before any move); scan and assistant prompts and provider code from the old backend (ported, not redesigned); verified RLS helper-function pattern and policies from the old schema (rebuilt as v2 migrations); five overlay scripts/styles (kept as recovered).
