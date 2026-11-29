# Backlog audit — 29 Nov 2026 (evidence-based)

Scope: all 71 issues open at 04:49 IST, checked against the code at `main` (CI green on 0d6bcaf), the live staging service, Supabase advisors/logs, Render deploy lists and the official PIB/PMIndia pages for PMAY-G. Effort is engineering effort (days), not calendar time. Priorities: P0 = hackathon release blocker, P1 = important before submission, P2 = desirable, P3 = post-hackathon/production expansion. *Estimates are mine and unvalidated; items marked MK need a human at a dashboard or phone.*

## Update 2026-11-29 05:20 IST — MK's manual staging findings

Three defects found by hand on staging are folded in below: **#27 reclassified to Partially implemented (P0)** (recovery link led to the homepage), plus new issues **#83** (blank PDF preview, P1) and **#84** (no verification confirmation, P1). Fixes are coded and tested, but none is marked resolved until MK verifies it on staging. Safari remains unverified (no WebKit available to me).

## Progress log: autonomous session 2026-11-29 05:20-08:20 IST

Evidence-labelled. "Verified" means tests/CI/staging probe; items marked **MK** need a manual check or key.

| Item | Issue | Result |
|---|---|---|
| Recovery, verification screens, PDF canvas preview | #27, #83, #84 | Fixed in code, tests + e2e pass, live on staging (bad-link screen and pdf.js worker verified on the real host). **Stay open until MK verifies; Safari unverified.** |
| Global AI daily caps | #2 | **Closed with evidence.** Done: atomic Postgres counter, env-configurable, restart-safe, 429 `ai_budget_reached`, concurrency test. |
| PMAY-G fact table, state-derived hill/NE rate, reconciled exclusions | #38, #39 | Done except the full list of the 10 current criteria and per-household/per-member income, which no official page I could read states (**blocked on source**). Instalments labelled illustrative. #38 closed (label criterion met); #39 stays open. |
| Sahayak grounding, refusal gate, citations, 20-question deterministic eval | #51 | Done in code/tests. **MK:** run `npm run eval:sahayak` (about 12 paid requests) for the live-model result. |
| Golden tests: valuation, shares, funding plan, PMAY rules | #64 (part) | Tests done (hand-computed). **Extraction to packages/domain NOT done**; the server only mirrors the PMAY rate (`verifiedCalculations`). Issue stays open. |
| Demo account provisioning + reset | #44, #41 | Script + tests done (allow-listed, dry-run default). **MK:** run it with the server key. |
| Demo script, claims table, cold-start plan | #13, #12, #5 | Drafts only (docs/DEMO.md); #5's 'waking up' page is NOT built. **MK:** review, two rehearsals, recording. |
| Guided record review | #66 (part) | Ported to React. India state map NOT ported (76 KB legacy script): still open. |
| Accessibility | #58 | Automated axe WCAG A/AA scan on 14 screens in CI; 4 serious/critical fixed. No manual audit; Hindi/mobile not scanned. |
| Shared-device, stale-write, module validation tests | #25, #28, #36 | Done; found and fixed a missing 100-char limit on module-input keys. |
| Docs | #23 | ARCHITECTURE.md, SECURITY.md, DEMO.md, PMAY_FACTS.md written; DATABASE, API_REFERENCE, DEPLOYMENT still missing. |

## Summary

| Class | Issues |
|---|---:|
| Implemented and verified | 18 |
| Implemented, verification pending | 10 |
| Partially implemented | 21 |
| Not implemented | 12 |
| Deferred / not applicable | 12 |

| Priority (unresolved) | Issues | Effort (days) |
|---|---:|---:|
| P0 | 10 | 5.75 |
| P1 | 24 | 10.50 |
| P2 | 9 | 4.45 |
| P3 | 12 | 12.60 |

**Closed by this audit (18):** #1 (GS-001), #7 (GS-013), #10 (GS-101), #17 (GS-205), #19 (GS-208), #35 (GS-009), #42 (GS-217), #43 (GS-220), #47 (GS-221), #48 (GS-222), #49 (GS-202), #50 (GS-212), #54 (GS-236), #72 (GS-011), #74 (GS-026), #78 (GS-032), #79 (GS-207), #80 (GS-213).

## Findings that matter most

1. **Scheme accuracy (Land to Home).** Assistance amounts (₹1.20 lakh / ₹1.30 lakh) match PIB 19 Nov 2024. The instalment split is an unsourced equal-thirds assumption and the UI does not say so (#38). 'Hilly' is a manual toggle, not derived from the state (#39). Two exclusion rules in `pmay.ts` (motorised 3/4-wheeler, 5 acres unirrigated) could not be matched to the official pages and the whole rule set cites one generic URL. Treat eligibility output as unverified until the fact table exists.
2. **Sahayak is not grounded (#51).** It has a 'never invent' prompt only: no knowledge pack, no citations, no refusal evaluation. Deterministic logic exists once, in the web app, but has **no golden tests** (#64) and the server cannot use it.
3. **Cost exposure (#2).** Per-user AI quotas exist; there is no global daily cap while sign-up is open.
4. **Auth/security gaps.** Leaked-password protection is DISABLED on the new Supabase project (advisor WARN) although D-1 claimed otherwise - corrected (#3). Staging TRUST_PROXY_HOPS was wrong (1) and is now 3 (found and fixed today; evidence in #29).
5. **Privacy.** Case deletion removes rows and private files (tested). Missing: account deletion, retention/purge, a non-identifying audit tombstone (#52).
6. **Languages/accessibility.** 12 languages are offered but only navigation labels are translated into the 10 non-English, non-Hindi languages; in-screen text is English+Hindi; no native review (#59). No accessibility scan has ever been run (#58).
7. **Legacy overlays.** Only Document Rescue was ported. The India state map and the guided record review from the live site are missing (#66).
8. **Demo readiness.** No demo accounts/reset script (#44, #41), no claims table (#12), no script/recording (#13), no cold-start plan (#5), no real-staging journey run (#11).
9. **Docs promised by #23** (ARCHITECTURE, DATABASE, API_REFERENCE, SECURITY, AUTHENTICATION, DEPLOYMENT) do not exist; `npm run db:seed` is not implemented (#21).

## Unresolved issues

### P0

**#2 GS-002 — Abuse protection: rate limits, trusted proxy, AI budgets**  
Status: Partially implemented · Priority: P0 · Effort: 0.35 d  
Evidence: Distinct persisted buckets (auth_ip, login_email, recover_email, ai_chat_min) visible in Supabase rate_limits; spoofed-XFF, 429+Retry-After and per-user daily quota tests pass; staging now keys the real client IP after the TRUST_PROXY_HOPS=3 fix.  
Remaining: No GLOBAL daily AI cap (only per-user) - open sign-up could drain the OpenAI budget; no restart-survival test.

**#5 GS-005 — Cold-start 503 'waking up' page on free Render**  
Status: Not implemented · Priority: P0 · Effort: 0.15 d  
Evidence: Staging runs on Render free plan (sleeps when idle); no cold-start timing recorded; no warm-up routine.  
Remaining: Measure first-request time after idle; add health ping warm-up or MK buys always-on; write demo-day checklist.

**#11 GS-104 — One complete end-to-end user journey**  
Status: Partially implemented · Priority: P0 · Effort: 0.75 d  
Evidence: CI browser journey (41 checks, fake auth/AI) covers signup, consent, upload, extraction, confirm, chat memory, reload, Rescue, PDF, multi-case. MK's manual staging test passed.  
Remaining: Real staging run with a demo account: issues → money plan → packet → sign out/in persistence; 3 consecutive timestamped runs with real AI. Needs #44.

**#12 GS-106 — Claims-versus-evidence table for the pitch**  
Status: Not implemented · Priority: P0 · Effort: 0.25 d  
Evidence: Does not exist.  
Remaining: Slide-claim to status/evidence table (this audit is the source).

**#13 GS-107 — Demo script, backup recording, slow-network plan**  
Status: Not implemented · Priority: P0 · Effort: 0.5 d  
Evidence: Does not exist.  
Remaining: 3-5 min script, recorded passing run, fallback to old site, two rehearsals (MK).

**#27 GS-224 — Supabase Auth same-origin session bridge (signup, login, logout, recovery, verification)**  
Status: Partially implemented (reclassified 2026-11-29 after MK's manual staging test) · Priority: P0 · Effort: 0.25 d  
Evidence: API side tested (tampered/expired/wrong-iss/aud/alg=none JWT 401, CSRF 403, cookie flags, generic errors, rate limits). **Gap found by MK on staging:** the recovery email is delivered but the link landed on the homepage with no reset form; the callback redirected to `/?auth=reset`, which the UI never read, so the journey was incomplete.  
Fix in code (awaiting MK's staging verification): callback redirects to `/auth/reset`; reset form (min 10 chars, confirm, EN/HI) calls `POST /api/auth/password`; links are single-use; bad link goes to `/auth/invalid`. Tests: API journey test and a browser e2e (reset, old password rejected, new password logs in, reused link rejected).  
Acceptance criteria: (1) MK: real recovery email on staging shows the form, saves, and login works with the new password; (2) old password rejected; (3) reused link shows the invalid screen; (4) iOS Safari login+reload. **Stays open until MK verifies.**

**#38 GS-016 — PMAY-G instalment schedule: verify or label unverified**  
Status: Partially implemented · Priority: P0 · Effort: 0.5 d  
Evidence: Assistance amounts in code (₹1.20 lakh plain / ₹1.30 lakh NE+hill) match PIB 19 Nov 2024 and the 9 Aug 2024 Cabinet note. The instalment split is hard-coded as three EQUAL parts (money.ts `assistance / 3`); neither official page I read describes instalments; the UI does not say it is an assumption.  
Remaining: Find the official instalment rule (PMAY-G framework / Awaas+ guidance) and cite it, or label the split 'assumed' in Money, packet and Sahayak. Record in docs/inventory/facts.md.

**#39 GS-017 — PMAY-G eligibility rules and 'hilly' derivation verified**  
Status: Partially implemented · Priority: P0 · Effort: 0.75 d  
Evidence: pmay.ts screens 10 exclusions with one generic source URL (pmayg.nic.in) for all rules. 'Hilly' is a manual toggle, not derived from state. PIB (19 Nov 2024) says exclusions were cut from 13 to 10, the motorised two-wheeler/fishing-boat rules removed, income limit ₹15,000, KCC ₹50,000, irrigated land >2.5 acres. Code's 'motorised 3/4-wheeler' and '5 acres unirrigated' rules could not be matched to the pages I read - UNVERIFIED. Only 5 states have profiles (states.ts).  
Remaining: Per-rule fact table with official URL+date; reconcile the two unmatched rules; derive hilly/NE from state (NE states, HP, Uttarakhand, J&K, Ladakh per PIB); unit tests per rule.

**#44 GS-230 — Demo/test account provisioning script (admin API, no committed secrets)**  
Status: Not implemented · Priority: P0 · Effort: 0.25 d  
Evidence: No provisioning script (scripts/ has smoke/e2e only).  
Remaining: Admin-API script creating N pre-verified synthetic accounts; service key from env; allow-list refuses other projects. Needs MK to run with his key.

**#51 GS-018 — Official-source grounding with citations; refuse when unsure**  
Status: Not implemented · Priority: P0 · Effort: 2 d  
Evidence: Sahayak's system prompt says 'never invent schemes/eligibility' but there is no knowledge pack, no citations and no refuse-when-unsure evaluation. Rule claims today come from the model's own memory.  
Remaining: Verified PMAY-G knowledge pack (URL + retrieval date) injected into chat context; answers cite or decline; UI shows sources; 20-question evaluation with 0 uncited rule claims. Depends on #38/#39.

### P1

**#83 GS-240 — PDF preview renders blank on staging**  
Status: Implemented, verification pending (found by MK, manual) · Priority: P1 · Effort: 0.5 d  
Evidence: MK saw a blank white preview although extraction succeeded. My earlier check (no CSP violations) was not evidence of rendering. Fix: replaced the browser `<object>` viewer with pdf.js canvas rendering (lazy-loaded, same-origin worker, no eval; `npm audit` clean); failures show an error plus an open-in-new-tab link. Writing the e2e also exposed that `fetch(blobUrl)` is blocked by `connect-src 'self'`, so bytes are read from the Blob directly. The e2e now counts non-white canvas pixels on a synthetic PDF in Chromium (27,352 dark pixels).  
Acceptance criteria: (1) MK: visible PDF content on staging in desktop Chrome; (2) MK: in Safari macOS and iOS Safari; (3) corrupt PDF shows an error (tested). **WebKit could not be installed in my sandbox, so Safari is UNVERIFIED.** Stays open until MK verifies.

**#84 GS-241 — Email verification gives no confirmation**  
Status: Implemented, verification pending (found by MK, manual) · Priority: P1 · Effort: 0.25 d  
Evidence: Verification worked but users landed on the homepage with no feedback (same root cause as #27: unhandled redirect). Fix: callback redirects to `/auth/verified`, which shows an "Email verified" screen (EN/HI) with a "Continue to my case" button.  
Acceptance criteria: (1) MK: real verification email on staging shows the screen and the button opens the workspace; (2) invalid/used link shows a clear message (tested). **Stays open until MK verifies.**

**#3 GS-003 — Auth hardening on the NEW Supabase project**  
Status: Partially implemented · Priority: P1 · Effort: 0.1 d  
Evidence: Supabase advisor 2026-11-29: leaked-password protection DISABLED (WARN). Redirect URLs set by MK; SMTP recorded (D-9). D-1 previously claimed protection was on - corrected.  
Remaining: Enable if the plan allows, otherwise record the decision; confirm min length 10 in dashboard. MK.

**#14 GS-201 — Preserve the original production: backups, no changes**  
Status: Implemented, verification pending · Priority: P1 · Effort: 0.1 d  
Evidence: Old Render deploy lists unchanged (see #43). No push to render-gemini-saathi.  
Remaining: Written note in docs/inventory; re-check old Supabase migration list and Wix unchanged.

**#15 GS-203 — Fastify + TypeScript API core**  
Status: Implemented, verification pending · Priority: P1 · Effort: 0.25 d  
Evidence: Staging shows {error,message,requestId} shape, helmet headers, request ids; Render logs contain method/url/host only (no cookies); /api/health minimal.  
Remaining: Tests: missing prod env -> non-zero exit, log redaction, graceful shutdown.

**#16 GS-204 — Schema v2 migrations (normalized core) with RLS and least-privilege grants**  
Status: Implemented, verification pending · Priority: P1 · Effort: 0.25 d  
Evidence: Migrations 0001-0004 applied on Supabase v2 and PGlite; RLS and privilege tests in CI; advisors show only INFO (schema_migrations has RLS, no policy).  
Remaining: Policy-count test; 'second run is a no-op' test.

**#18 GS-206 — Case-based authorization and the cross-user test suite**  
Status: Partially implemented · Priority: P1 · Effort: 0.5 d  
Evidence: Cross-user tests for cases/land/family/inputs/documents/extractions/chat; non-owners get 404 (no existence leak).  
Remaining: Generated route x {anon, other, owner} matrix with a CI guard that fails when a route is missing from it.

**#21 GS-211 — Local development workflow on the Mac (PGlite default)**  
Status: Partially implemented · Priority: P1 · Effort: 0.25 d  
Evidence: docs/LOCAL_DEVELOPMENT.md exists; db:migrate works on PGlite. `npm run db:seed` is defined but cli.ts only implements `migrate` (prints usage, exit 2).  
Remaining: Implement seed (ties to #41); run doc verbatim on a clean directory.

**#22 GS-214 — Cutover and rollback plan (needs MK approval)**  
Status: Not implemented · Priority: P1 · Effort: 0.25 d  
Evidence: Not written. Rollback = old Wix/Render stay live (true today).  
Remaining: Write cutover/rollback steps; MK approval. Decide whether the demo URL is staging or a cutover.

**#23 GS-215 — Create private repo, issues, labels, milestones, docs**  
Status: Partially implemented · Priority: P1 · Effort: 0.75 d  
Evidence: Repo is private (API-confirmed); issues exist; README, CHANGELOG, LOCAL_DEVELOPMENT, ADR exist.  
Remaining: Missing: ARCHITECTURE, DATABASE, API_REFERENCE, SECURITY, AUTHENTICATION, DEPLOYMENT.

**#24 GS-216 — Validation and size limits on every route (TypeBox)**  
Status: Partially implemented · Priority: P1 · Effort: 0.5 d  
Evidence: TypeBox schemas on routes; unknown fields/oversize rejected (tests).  
Remaining: Global body limit is 1 MiB (64 KB only on inputs PUT); no route-inventory test; 10 MB upload cap confirmed.

**#25 GS-218 — Shared-device data bleed (old: localStorage case survives sign-out)**  
Status: Partially implemented · Priority: P1 · Effort: 0.25 d  
Evidence: CI asserts no case/chat data in browser storage; logout revokes the session.  
Remaining: Two accounts in one browser profile test.

**#28 GS-225 — case_inputs: typed, versioned module inputs (money plan, scheme answers)**  
Status: Implemented, verification pending · Priority: P1 · Effort: 0.2 d  
Evidence: case_inputs table and GET/PUT with version; UI loads 7 modules on staging (Render logs); enum rejects unknown modules; reload returns saved data (test).  
Remaining: Explicit tests: stale write -> 409, unknown module -> 400, oversize -> 413 (also closes #46).

**#29 GS-226 — Rewire the existing UI to the new API (server-authoritative state, React auth screens)**  
Status: Implemented, verification pending · Priority: P1 · Effort: 0.5 d  
Evidence: Browser journey in CI; MK's manual staging test passed.  
Remaining: Visual parity vs live site on 5 screens; reload test for Money/Schemes/Value/Approve inputs.

**#30 GS-227 — Recover frontend source and prove the build reproduces the live app**  
Status: Partially implemented · Priority: P1 · Effort: 0.5 d  
Evidence: Live bundle captured, 13/13 hashes verified; 65% of string literals match the recovered source branch (not reproducible byte-for-byte).  
Remaining: Comparison report in docs/inventory; screenshot parity; overlays (#66).

**#31 GS-229 — Render same-origin deployment as code (render.yaml)**  
Status: Implemented, verification pending · Priority: P1 · Effort: 0.1 d  
Evidence: render.yaml on staging branch; headers verified on the live URL; cookie persists across reload in Chrome (MK).  
Remaining: iOS Safari login + reload (MK).

**#32 GS-233 — Security review against a checklist (OWASP ASVS L1 subset) and dependency audit**  
Status: Partially implemented · Priority: P1 · Effort: 0.75 d  
Evidence: CI `npm audit --omit=dev --audit-level=high` green; vite upgraded; Supabase advisors reviewed.  
Remaining: Written ASVS L1 subset checklist (auth, sessions, CSRF, headers, upload, SSRF, logging, rate limits, secrets) with evidence links.

**#36 GS-010 — persistence.js: last-write-wins sync and global patching**  
Status: Implemented, verification pending · Priority: P1 · Effort: 0.25 d  
Evidence: persistence.js not carried over; API returns 409 on stale version (tests).  
Remaining: Test that the UI handles a 409 (two tabs).

**#41 GS-105 — Synthetic data kit and one-click reset**  
Status: Not implemented · Priority: P1 · Effort: 0.5 d  
Evidence: Synthetic fixtures exist (test-fixtures/synthetic) but no demo reset script.  
Remaining: Staging-only reset < 60 s that refuses production; depends on #44.

**#52 GS-232 — Delete-my-data and retention**  
Status: Partially implemented · Priority: P1 · Effort: 1 d  
Evidence: Case deletion removes rows and private files (tests, f01d07a); audit records case.delete.  
Remaining: Audit rows still hold actor_id/case_id (not a non-identifying tombstone); no delete-account; no retention/purge for messages/ai_usage; no user-facing retention statement.

**#58 GS-022 — Accessibility audit (keyboard, contrast, screen reader, touch)**  
Status: Not implemented · Priority: P1 · Effort: 1 d  
Evidence: No axe scan or keyboard-path test has been run.  
Remaining: Axe on 6 screens (0 serious), keyboard path, contrast and touch-target fixes.

**#59 GS-023 — Language and voice matrix limited to 3 tested languages**  
Status: Partially implemented · Priority: P1 · Effort: 0.5 d  
Evidence: 12 languages offered: navigation chrome translated for all 12 (~40 keys); the 245 in-screen strings exist in English+Hindi only; read-aloud uses device voices. No native-speaker review.  
Remaining: MK picks 3 languages; reviewers sign off; label the rest experimental.

**#61 GS-108 — Judge Q&A sheet**  
Status: Not implemented · Priority: P1 · Effort: 0.25 d  
Evidence: Does not exist.  
Remaining: Judge Q&A sheet derived from #12.

**#64 GS-228 — Extract deterministic logic to packages/domain (shared by server and web)**  
Status: Not implemented · Priority: P1 · Effort: 1 d  
Evidence: Deterministic logic exists once, in apps/web/src/lib/case (pmay, money, value, shares, issues, roadmap, schemes). No golden-output tests (web has 4 tests, all for Rescue); no shared package, so the server/Sahayak cannot compute with it.  
Remaining: P1: golden tests locking current outputs (1.0). P3: extraction to packages/domain (0.5).

### P2

**#8 GS-014 — Real automated tests and CI from the first commit**  
Status: Partially implemented · Priority: P2 · Effort: 0.25 d  
Evidence: CI green on 0d6bcaf: check:repo, typecheck, web build, audit, 54 API tests on postgres:16, 4 web tests, 41-check browser journey.  
Remaining: Coverage report >=80% for auth/authz/documents is not measured.

**#40 GS-103 — Source-of-truth workflow**  
Status: Partially implemented · Priority: P2 · Effort: 0.1 d  
Evidence: SOURCE_OF_TRUTH.md exists; staging autodeploys from branch `staging`.  
Remaining: docs/DEPLOYMENT.md (fold into #23).

**#46 GS-219 — Free-form case metadata without validation**  
Status: Implemented, verification pending · Priority: P2 · Effort: 0.1 d  
Evidence: Typed tables + case_inputs schema and size caps.  
Remaining: Rejected-oversize/unknown-module test (with #28).

**#56 GS-020 — Measure chat and scan latency**  
Status: Not implemented · Priority: P2 · Effort: 0.25 d  
Evidence: smoke:ai ran 33/33 but latency percentiles were not recorded.  
Remaining: 20 runs each for chat first token and scan on staging; p50/p95.

**#57 GS-021 — Duplicate construction/funding calculators**  
Status: Partially implemented · Priority: P2 · Effort: 0 d  
Evidence: One implementation exists (web). Not shared with the server; no golden tests.  
Remaining: Covered by #64.

**#60 GS-102 — Record old production configuration (non-secret) for the fallback**  
Status: Partially implemented · Priority: P2 · Effort: 0.25 d  
Evidence: PRODUCTION_CONFIG.md partly filled.  
Remaining: MK supplies dashboard values.

**#62 GS-109 — Pilot plan (clearly labelled proposed)**  
Status: Not implemented · Priority: P2 · Effort: 0.5 d  
Evidence: Does not exist.  
Remaining: One-page pilot plan labelled proposed.

**#63 GS-210 — Pipeline hardening: retries, reprocess, status UI, per-field audit**  
Status: Partially implemented · Priority: P2 · Effort: 1 d  
Evidence: Per-document status; failed extractions marked failed; confirmations tagged source=confirmed.  
Remaining: No retry/backoff, no manual reprocess UI, per-field audit rows unverified.

**#66 GS-242 — Fold overlays (india-network, guided-record, homepage-refresh, document-rescue) into source unchanged**  
Status: Partially implemented · Priority: P2 · Effort: 2 d  
Evidence: Document Rescue ported and browser-tested. NOT in the new app: india-network (76 KB interactive India state map), guided-record (14 KB step-by-step record review), homepage-refresh (4 KB hero DOM tweak). All three use innerHTML.  
Remaining: Port india-network and guided-record as React components (not DOM overlays); homepage-refresh only if the hero differs. Visual parity check.

### P3

**#45 GS-029 — Minimal /api/health**  
Status: Deferred / not applicable · Priority: P3 · Effort: 0.1 d  
Evidence: Returns {ok:true}; no provider/model details. Acceptance also wants version+db.  
Remaining: Amend acceptance or add the two keys.

**#65 GS-235 — Optional interim hardening of the OLD live site (fallback only)**  
Status: Deferred / not applicable · Priority: P3 · Effort: 0 d  
Evidence: Would touch the production site; MK said preserve it. Recommend: do not do.  
Remaining: —

**#67 GS-241 — Legal and privacy review before real-user launch**  
Status: Deferred / not applicable · Priority: P3 · Effort: 0 d  
Evidence: External legal review; post-hackathon. Note: consent notice 2026-11-v1 exists.  
Remaining: —

**#68 GS-024 — Observability: request ids, structured logs, uptime check**  
Status: Deferred / not applicable · Priority: P3 · Effort: 0.5 d  
Evidence: Request ids and logs done; uptime monitor overlaps #5.  
Remaining: Uptime alert drill

**#70 GS-237 — Google and phone-number login (rural users often lack email)**  
Status: Deferred / not applicable · Priority: P3 · Effort: 3 d  
Evidence: Post-hackathon (SMS cost, OTP abuse).  
Remaining: Design doc

**#71 GS-238 — Family sharing via case_members**  
Status: Deferred / not applicable · Priority: P3 · Effort: 3 d  
Evidence: Post-hackathon (invitations, roles).  
Remaining: 

**#73 GS-025 — Region/latency decision (Tokyo DB vs Mumbai)**  
Status: Deferred / not applicable · Priority: P3 · Effort: 0.5 d  
Evidence: Measure India latency before real users.  
Remaining: 

**#75 GS-027 — Bundle performance on a throttled phone**  
Status: Deferred / not applicable · Priority: P3 · Effort: 1 d  
Evidence: Main bundle 579 KB (180 KB gzip) - not yet measured on a throttled phone.  
Remaining: Lighthouse + code splitting

**#76 GS-030 — Wix regional settings (SGD)**  
Status: Deferred / not applicable · Priority: P3 · Effort: 0 d  
Evidence: Obsolete after cutover.  
Remaining: —

**#77 GS-031 — Older Render service gram-saathi-ask-saathi-backend**  
Status: Deferred / not applicable · Priority: P3 · Effort: 0 d  
Evidence: After cutover MK decides; not touched before.  
Remaining: —

**#81 GS-239 — Durable observability and cost dashboards, alerting**  
Status: Deferred / not applicable · Priority: P3 · Effort: 1.5 d  
Evidence: Post-hackathon dashboards.  
Remaining: 

**#82 GS-240 — Normalize remaining derived records where history matters (packets, approvals, transactions)**  
Status: Deferred / not applicable · Priority: P3 · Effort: 3 d  
Evidence: Only if a feature needs history.  
Remaining: 

## Closed issues and their evidence

- **#1 GS-001** — All 13 served files saved under legacy/wix-live; `sha256sum -c SHA256SUMS` = 13/13 OK (output committed as SHA256SUMS.verification.txt).
- **#7 GS-013** — Cross-user tests for cases/land/family/inputs (cases.test), documents list/upload/download/delete (documents.test) and extraction/confirm/chat (ai.test) green in CI. No signed URLs exist: files are streamed through the API after an RLS ownership check, so the 'signed URL' criterion cannot be violated.
- **#10 GS-101** — Staging live at gram-saathi-staging.onrender.com from branch `staging`; /api/health 200 (probed in a real browser); env var NAMES are listed in render.yaml; old services untouched. Caveat: staging holds real sign-ups made by MK and teammates, not only synthetic accounts.
- **#17 GS-205** — rls.test + pg-pool.test run in CI against postgres:16 (no skip): identity gone after COMMIT/ROLLBACK, pool-of-one interleaving never leaks, gs_api not superuser/BYPASSRLS, cannot escalate.
- **#19 GS-208** — apps/web/src/lib/api.ts is the single client (same-origin, CSRF header, ApiError). grep for `Storage.prototype` / `window.fetch =` in apps/web/src: no matches; built index.html has one same-origin module script and no supabase-js. Browser journey passes in CI.
- **#35 GS-009** — Core entities live in relational tables (migration 0001); browser journey reloads case data from the API; no authoritative case blob.
- **#42 GS-217** — rls.test 'privileges' and 'default privileges' tests (in CI): no TRUNCATE/TRIGGER/REFERENCES for authenticated/gs_api; new tables are not auto-granted to anon/authenticated.
- **#43 GS-220** — Render deploy lists today: old services' latest deploys are 2026-11-21 (gram-saathi-gemini-api) and 2026-11-11 (ask-saathi-backend) - none during this project. Nothing was pushed to render-gemini-saathi.
- **#47 GS-221** — Staging CSP header is `script-src 'self'`; built index.html loads only /assets/*.js; supabase-js CDN script removed.
- **#48 GS-222** — Provider text is no longer hidden by DOM regex; provider is named honestly (see closed #33).
- **#49 GS-202** — docs/adr/DECISIONS.md D-3 exists.
- **#50 GS-212** — docs/adr/DECISIONS.md D-1 exists.
- **#54 GS-236** — Brevo SMTP configured by MK; Supabase auth logs 2026-11-28: user_confirmation_requested then successful /verify for signups from the staging origin (mail arrived). Decision recorded as D-9 in DECISIONS.md.
- **#72 GS-011** — Old /api/ask is not carried over; GS-209 (#20) is closed.
- **#74 GS-026** — Obsolete: new repo is the source of truth; old repo untouched.
- **#78 GS-032** — Obsolete: old code not carried over.
- **#79 GS-207** — Obsolete by MK decision (no data migration).
- **#80 GS-213** — Obsolete: Supabase Auth retained (D-1).

## How much work remains before 6 Dec
- Unresolved P0 work is about 5.75 engineering-days, of which roughly 1.3 days need MK (accounts, dashboard, phone, recording). P1 adds about 9.75 days. P0+P1 together is more than the days left, so P1 must be triaged: the highest-value P1s are #64 golden tests, #52 privacy, #58 accessibility, #59 languages, #23/#32 docs and checklist, #25/#28/#36 small verification tests.
- Not countable: the correctness of PMAY-G rules until sources are found, and native-language review (external people). These are the main schedule risks.
- Exams start 7 Dec: anything MK must do by hand should be front-loaded to 30 Nov-2 Dec.

## Progress log — 2026-11-29 (autonomous run while MK tested; evidence labels: implemented / tested / deployed / unverified)
All of the below is on `main`. **Nothing was deployed to staging or applied to Supabase** (MK was testing). Details and test names are in the commit messages and `docs/SECURITY.md`.
- **#64 shared logic** — implemented + tested: `packages/domain`; Sahayak gets every figure from `calculationReport`; web and Sahayak map rows with the same `caseFromRows` (consistency test in `calc.test.ts`). Found and fixed: inconsistent acre constant (₹9,99,999 instead of ₹10,00,000).
- **#52 privacy** — implemented + tested with a fake Auth provider; **unverified:** real Supabase admin delete/Storage; migration 0005 not applied. See `docs/PRIVACY.md`.
- **#66 legacy map** — implemented + tested (unit, Playwright, axe). Nine non-PMAY-G schemes deliberately not restored (rules unverified).
- **#5 cold start** — implemented + tested with simulated outages; **unverified:** real Render wake time.
- **#15, #16, #18, #24, #25, #36, #28/#46, #32** — implemented + tested: `route-matrix.test.ts`, `hardening.test.ts`, `migrations.test.ts`, two-account and stale-tab browser tests. Defects found and fixed: one-time email-link tokens were logged; read-only member writes returned 500; JSON limit was 1 MB; conflict notice was dispatched but never shown; unused sequence/UPDATE grants (migration 0006, **not applied to staging**; staging currently has `authenticated` USAGE on two sequences). Accepted deviation: non-member collection reads return an empty 200, not 404.
- **Docs (#23)** — DATABASE, API_REFERENCE, AUTHENTICATION, DEPLOYMENT, PRIVACY written from the code; `npm run db:seed` removed (it never worked).
- **Still needs MK:** apply migrations 0005/0006 + merge `main` → `staging` once his testing is done; real-Supabase deletion check with a synthetic account; Safari/iOS; live Sahayak eval.

## Release log — 2026-11-29 evening (owner approved at 18:10 IST)
- **Released to staging:** PR #85 (auth: logout revokes after token expiry, honest `revoked` response, per-session limits, UI notice), PR #86 (PMAY-G exclusions per PIB 3 Dec 2024, Sahayak grounding), PR #87 (deletion durability, migration 0007). Combined CI (#88) green: 125 API, 44 domain, 19 web tests, 89-check Chromium journey, axe.
- **Database:** 0005, 0006, 0007 applied; 12/12 verification checks true; data snapshot identical before and after (10 users, 5 cases, 5 documents, 5 stored files, 87 audit rows). Supabase advisor: only the known ledger-without-policy note and leaked-password protection (dashboard setting, MK).
- **Deploy:** Render deploy live; the served bundle is the one built from the release commit; `/api/health` 200; forged logout refused (403); no error/warn logs since start.
- **Source check:** MK confirmed the PIB 3 Dec 2024 link opens the exclusion-criteria notice.
- **Issues:** #83 and #84 closed on MK's manual evidence (user-reported); #27 stays open until the new auth code is verified on real Supabase and Safari/iPhone.
- **Not yet verified live:** logout/refresh with real Supabase, two tabs, lost refresh response, disposable-account deletion across Auth/DB/Storage, retention retry, measured cold start, three full journeys, iPhone Safari on the new auth code.

## Status — 2026-11-29 night (after live verification)
Open issues: 34 (was 42 this afternoon). Closed today with evidence: #8 (coverage measured, 95.9% lines), #14 (old-production baseline), #16 (schema, live privilege and policy query), #21 (offline dev command, verified on a clean clone), #23, #31 (headers and same-origin deploy), #39, #51 (rules and evaluation). Evidence files: `docs/evidence/JOURNEYS.md`, `COVERAGE.md`, `PRODUCTION_BASELINE.md`.

**Verified live on real staging today:** renewal and rotation; two concurrent renewals; stale-CSRF refusal; logout after the access token expired (revoked, 0 sessions left); iPhone Safari (reported by MK); account deletion across Auth, database and private Storage (disposable account); three complete journeys with invented documents.

**Real remaining work, in order of importance**
1. *Needs MK:* leaked-password protection (#3, Supabase dashboard; may need a paid plan, otherwise record the accepted risk); review of the claims-table wording (#12); demo rehearsals and a backup recording (#13); approval of cutover and rollback (#22, only when he decides to cut over).
2. *Measurement still missing:* real Render cold start (needs the health-check path cleared in the Render dashboard for about 20 idle minutes, then restored); lost-refresh-response behaviour against real Supabase; live retry of a file whose removal failed (code-tested only).
3. *Engineering, small:* #29 and #30 need five-screen screenshot comparisons with the old site (or the acceptance wording changed to "documented parity", see `docs/inventory/LEGACY_PARITY.md`); demo reset has never been run live (the direct database host is IPv6-only on the free Supabase plan, unverified on MK's network); a narrow race where a stale CSRF header on a renewal can sign one tab out (noted, not fixed).
4. *Product gaps, deliberate:* only PMAY-G is screened; the other nine schemes need official sources (#66); languages beyond English and Hindi are labels only (#59); grounding checks are keyword heuristics.
5. *Not blockers for the hackathon:* the P3 and "post-hackathon" items (#70, #71, #73, #75–#77, #81, #82).

**Not a blocker but worth saying:** CI green and 125 passing tests show the code works; they do not prove the service is production-ready. No legal and privacy review (#67) has happened, and no real family has used the product.
