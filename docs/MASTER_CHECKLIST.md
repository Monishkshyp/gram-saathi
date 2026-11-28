# Master checklist

Generated from `scripts/tracker/issues_data.py` — do not edit by hand. Effort = engineering days (not calendar).

| Priority group | Engineering days |
|---|---:|
| MUST | 26.10 |
| SHOULD | 12.50 |
| POST | 13.00 |

## M1 — Secure vertical slice (MUST, target 6 Dec 2026)

| ID | Title | P | MoSCoW | Eng d | Depends on | Evidence |
|---|---|---|---|---:|---|---|
| GS-001 | Recover live Wix files into legacy/ and verify hashes | P0 | MUST | 0.5 | — | Verified (hashes captured; contents pending file transfer) |
| GS-002 | Abuse protection: rate limits, trusted proxy, AI budgets | P0 | MUST | 0.75 | GS-203 | Verified (old system open) / rebuild |
| GS-003 | Auth hardening on the NEW Supabase project | P0 | MUST | 0.1 | GS-101 | Verified (old: off) |
| GS-004 | Chat drops history and truncates case context to 160 chars | P0 | MUST | 0 | GS-209 | Verified (old) |
| GS-005 | Cold-start 503 'waking up' page on free Render | P0 | MUST | 0.1 | GS-229 | Verified |
| GS-008 | Document pipeline: upload → validate → private store → extract → persist → confirm → apply | P0 | MUST | 2.5 | GS-206, GS-209, GS-012 | Verified gap (old pipeline stops after upload) |
| GS-013 | Cross-user isolation proven by tests (RLS + API) | P0 | MUST | 0 | GS-206 | Unknown (old) |
| GS-014 | Real automated tests and CI from the first commit | P0 | MUST | 0 | GS-223 | Verified (old) |
| GS-019 | Privacy: consent before any scan/AI use; notice of what leaves the system | P0 | MUST | 0.25 | GS-008 | Verified gap |
| GS-101 | Staging: new free Supabase project + Render service on a non-production branch | P0 | MUST | 0.5 | GS-223 | Planned |
| GS-104 | One complete end-to-end user journey | P0 | MUST | 0.75 | GS-226, GS-008, GS-209 | Planned |
| GS-106 | Claims-versus-evidence table for the pitch | P0 | MUST | 0.25 | GS-104 | Planned |
| GS-107 | Demo script, backup recording, slow-network plan | P0 | MUST | 0.5 | GS-104 | Planned |
| GS-201 | Preserve the original production: backups, no changes | P0 | MUST | 0.1 | GS-001 | Verified in progress |
| GS-203 | Fastify + TypeScript API core | P0 | MUST | 1.5 | GS-223 | Planned |
| GS-204 | Schema v2 migrations (normalized core) with RLS and least-privilege grants | P0 | MUST | 1.5 | GS-223 | Planned |
| GS-205 | RLS-preserving DB access: restricted role + transaction-scoped identity | P0 | MUST | 0.75 | GS-204, GS-203 | Planned |
| GS-206 | Case-based authorization and the cross-user test suite | P0 | MUST | 1.0 | GS-205, GS-224 | Planned |
| GS-208 | Central typed API client; remove fetch/localStorage monkey patching | P0 | MUST | 0.75 | GS-203 | Verified (old) |
| GS-209 | AI service layer (Ask Saathi): history, case context, limits, provider config, degraded flag | P0 | MUST | 1.5 | GS-206, GS-002 | Planned |
| GS-211 | Local development workflow on the Mac (PGlite default) | P0 | MUST | 0.25 | GS-223 | Planned |
| GS-214 | Cutover and rollback plan (needs MK approval) | P0 | MUST | 0.25 | GS-229, GS-104 | Planned |
| GS-215 | Create private repo, issues, labels, milestones, docs | P0 | MUST | 0.5 | — | In progress |
| GS-216 | Validation and size limits on every route (TypeBox) | P0 | MUST | 0.5 | GS-203 | Planned |
| GS-218 | Shared-device data bleed (old: localStorage case survives sign-out) | P0 | MUST | 0.25 | GS-226 | Suspected (old; code read, not run) |
| GS-223 | Monorepo scaffold, toolchain, CI and repository hygiene scan | P0 | MUST | 0.5 | — | Planned |
| GS-224 | Supabase Auth same-origin session bridge (signup, login, logout, recovery, verification) | P0 | MUST | 2.0 | GS-203, GS-101 | Planned |
| GS-225 | case_inputs: typed, versioned module inputs (money plan, scheme answers) | P0 | MUST | 0.75 | GS-204, GS-216 | Planned |
| GS-226 | Rewire the existing UI to the new API (server-authoritative state, React auth screens) | P0 | MUST | 3.0 | GS-208, GS-224, GS-225, GS-206 | Planned |
| GS-227 | Recover frontend source and prove the build reproduces the live app | P0 | MUST | 1.0 | GS-001 | Unknown |
| GS-229 | Render same-origin deployment as code (render.yaml) | P0 | MUST | 0.75 | GS-203, GS-227 | Planned |
| GS-233 | Security review against a checklist (OWASP ASVS L1 subset) and dependency audit | P0 | MUST | 0.75 | GS-206, GS-224 | Planned |
| GS-006 | UI says Powered by Gemini while OpenAI answers | P1 | MUST | 0 | GS-209 | Verified (old) |
| GS-007 | Silent canned fallback presented as AI | P1 | MUST | 0 | GS-209 | Verified (old) |
| GS-009 | JSON blob instead of normalized tables | P1 | MUST | 0 | GS-204 | Verified |
| GS-010 | persistence.js: last-write-wins sync and global patching | P1 | MUST | 0 | GS-226 | Verified (old) |
| GS-012 | Private bucket with size/MIME limits on the new project | P1 | MUST | 0.25 | GS-101 | Verified (old bucket unlimited) |
| GS-016 | PMAY-G instalment schedule: verify or label unverified | P1 | MUST | 0.5 | — | Verified gap (assumed equal thirds) |
| GS-017 | PMAY-G eligibility rules and 'hilly' derivation verified | P1 | MUST | 0.5 | — | Verified gap (partly matched) |
| GS-103 | Source-of-truth workflow | P1 | MUST | 0.1 | GS-223 | Planned |
| GS-105 | Synthetic data kit and one-click reset | P1 | MUST | 0.5 | GS-230 | Planned |
| GS-217 | No excess table privileges for the authenticated role | P1 | MUST | 0 | GS-204 | Verified (old) |
| GS-220 | Hazard: Render auto-deploys production on any commit to render-gemini-saathi | P1 | MUST | 0.1 | — | Verified |
| GS-230 | Demo/test account provisioning script (admin API, no committed secrets) | P1 | MUST | 0.25 | GS-101 | Planned |
| GS-029 | Minimal /api/health | P2 | MUST | 0.1 | GS-203 | Verified |
| GS-219 | Free-form case metadata without validation | P2 | MUST | 0 | GS-216 | Verified (old) |
| GS-221 | CDN script without SRI / dynamic bundle import | P2 | MUST | 0 | GS-208 | Verified (old) |
| GS-222 | Provider text hidden by DOM regex | P2 | MUST | 0 | GS-006 | Verified (old) |
| GS-202 | Hosting/origin decision | P3 | MUST | 0 | — | Done |
| GS-212 | Auth decision record | P3 | MUST | 0 | — | Done |

## M2 — Full functionality parity (SHOULD, by 12 Dec as time allows)

| ID | Title | P | MoSCoW | Eng d | Depends on | Evidence |
|---|---|---|---|---:|---|---|
| GS-018 | Official-source grounding with citations; refuse when unsure | P1 | SHOULD | 2.0 | GS-016, GS-017, GS-209 | Verified gap |
| GS-232 | Delete-my-data and retention | P1 | SHOULD | 1.0 | GS-204 | Planned |
| GS-234 | Browser E2E tests (Playwright) for the journey | P1 | SHOULD | 1.5 | GS-104 | Planned |
| GS-236 | Email delivery for verification/recovery (SMTP decision) | P1 | SHOULD | 0.25 | GS-224 | Unknown (limits unconfirmed) |
| GS-015 | Real response streaming (SSE) | P2 | SHOULD | 1.0 | GS-209 | Verified gap (old) |
| GS-020 | Measure chat and scan latency | P2 | SHOULD | 0.25 | GS-209, GS-008 | Unknown |
| GS-021 | Duplicate construction/funding calculators | P2 | SHOULD | 0 | GS-228 | Verified (old) |
| GS-022 | Accessibility audit (keyboard, contrast, screen reader, touch) | P2 | SHOULD | 1.0 | GS-226 | Unknown |
| GS-023 | Language and voice matrix limited to 3 tested languages | P2 | SHOULD | 0.5 | GS-209 | Unknown |
| GS-102 | Record old production configuration (non-secret) for the fallback | P2 | SHOULD | 0.25 | — | Partly done |
| GS-108 | Judge Q&A sheet | P2 | SHOULD | 0.25 | GS-106 | Planned |
| GS-109 | Pilot plan (clearly labelled proposed) | P2 | SHOULD | 0.5 | — | Planned |
| GS-210 | Pipeline hardening: retries, reprocess, status UI, per-field audit | P2 | SHOULD | 1.0 | GS-008 | Planned |
| GS-228 | Extract deterministic logic to packages/domain (shared by server and web) | P2 | SHOULD | 1.5 | GS-223 | Planned |
| GS-235 | Optional interim hardening of the OLD live site (fallback only) | P2 | SHOULD | 0.5 | GS-214 | Planned |
| GS-242 | Fold overlays (india-network, guided-record, homepage-refresh, document-rescue) into source unchanged | P2 | SHOULD | 1.0 | GS-227, GS-226 | Planned |

## M3 — Hardening and production readiness (post-hackathon)

| ID | Title | P | MoSCoW | Eng d | Depends on | Evidence |
|---|---|---|---|---:|---|---|
| GS-241 | Legal and privacy review before real-user launch | P1 | POST | 0 | — | Planned |
| GS-024 | Observability: request ids, structured logs, uptime check | P2 | POST | 0.5 | GS-203 | Unknown |
| GS-028 | Document Rescue is browser-only and not wired to the pipeline | P2 | POST | 0.5 | GS-008 | Verified |
| GS-237 | Google and phone-number login (rural users often lack email) | P2 | POST | 3.0 | GS-224 | Planned |
| GS-238 | Family sharing via case_members | P2 | POST | 3.0 | GS-206 | Planned |
| GS-011 | Who calls the old /api/ask? | P3 | POST | 0 | — | Unknown |
| GS-025 | Region/latency decision (Tokyo DB vs Mumbai) | P3 | POST | 0.5 | — | Unknown |
| GS-026 | Old repo drift (main vs deployed branch) | P3 | POST | 0 | — | Verified |
| GS-027 | Bundle performance on a throttled phone | P3 | POST | 1.0 | GS-227 | Verified (633 KB main bundle) |
| GS-030 | Wix regional settings (SGD) | P3 | POST | 0 | — | Verified |
| GS-031 | Older Render service gram-saathi-ask-saathi-backend | P3 | POST | 0 | GS-214 | Verified |
| GS-032 | Odd folder src/logic.mjs/logic.mjs in old repo | P3 | POST | 0 | — | Verified |
| GS-207 | Migrate old JSON cases into tables | P3 | POST | 0 | — | Verified |
| GS-213 | Custom-auth migration path | P3 | POST | 0 | — | Verified |
| GS-239 | Durable observability and cost dashboards, alerting | P3 | POST | 1.5 | GS-024 | Planned |
| GS-240 | Normalize remaining derived records where history matters (packets, approvals, transactions) | P3 | POST | 3.0 | GS-204 | Planned |
