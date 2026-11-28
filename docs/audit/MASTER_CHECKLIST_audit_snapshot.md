# Gram Saathi — Master Checklist

Baseline: audit of 28 Nov 2026. Branch `render-gemini-saathi` @ `6679f8b`, `main` @ `56a82c9`.
This is the shared source of truth. Update **Status** after each *verified* change, not after each attempt.

## How to read this file

**Evidence class** (on every issue)
- **V — Verified:** I observed it directly (code, Render, Supabase, live site).
- **S — Suspected:** reasoned from evidence; needs a test before we call it a bug.
- **U — Unknown:** not inspected or not measurable yet; needs investigation.

**Status labels:** Not started · Investigating · In progress · Implemented · Testing · Completed · Blocked

**Priority:** P0 critical (security, broken core, demo blocker) · P1 essential for the next round · P2 strengthens the product · P3 optional

**Effort (rough, one developer, unvalidated):** S ≤ ½ day · M 1–2 days · L 3–5 days · XL > 1 week

**Assigned To (by access, my assumption — change freely):**
- **Claude:** reading and analysing repo/Render/Supabase/Wix, writing code and tests, documents, once you approve each change.
- **MK:** dashboard settings, secrets, paid plans, decisions, real-device and real-people testing, approving anything live.
- **ChatGPT:** only where it holds the latest local working files, plus a second review of translations and pitch copy. I don't know its current access.

---

## A. Master progress tracker

| ID | Task | Category | Priority | Status | Effort | Dependencies | Assigned To |
|---|---|---|---|---|---|---|---|
| ☐ GS-001 | Put the live Wix overlay files under version control | Architecture | P0 | Not started | M | none | Claude + MK (+ChatGPT if it has the files) |
| ☐ GS-002 | Guard public AI endpoints (CORS, per-IP limit, spend cap) | Security | P0 | Not started | M | GS-101, GS-102 | Claude + MK |
| ☐ GS-003 | Enable leaked-password protection in Supabase Auth | Security | P0 | Not started | S | none | MK |
| ☐ GS-004 | Make Ask Saathi use chat history and full case context | AI | P0 | Not started | M | GS-101 | Claude |
| ☐ GS-005 | Remove the cold-start failure from the demo path | Reliability | P0 | Investigating | S | GS-102 | MK + Claude |
| ☐ GS-006 | Make provider labels truthful everywhere | AI / Honesty | P1 | Not started | S | GS-102 | MK + Claude |
| ☐ GS-007 | Flag degraded (canned) answers instead of hiding them | AI | P1 | Not started | S | GS-101 | Claude |
| ☐ GS-008 | Finish the document pipeline (read → save → confirm) | Documents | P1 | Not started | L | GS-009, GS-013 | Claude |
| ☐ GS-009 | Decide: JSON blob vs normalized tables | Database | P1 | Not started | M | none (decision) | MK + Claude |
| ☐ GS-010 | Review `persistence.js` sync logic and conflicts | Integration | P1 | Investigating | M | GS-001 | Claude |
| ☐ GS-011 | Find out who calls authenticated `/api/ask` | Integration | P1 | Investigating | S | GS-001 | Claude |
| ☐ GS-012 | Add size and type limits to the document bucket | Security | P1 | Not started | S | none | MK |
| ☐ GS-013 | Two-user access-control (RLS) test | Security | P1 | Not started | M | GS-101 | Claude + MK |
| ☐ GS-014 | Replace stale tests and CI with real ones | Testing | P1 | Not started | L | GS-001 | Claude |
| ☐ GS-015 | Real token streaming for chat | AI / Perf | P1 | Not started | M | GS-004, GS-101 | Claude |
| ☐ GS-016 | Source or label the PMAY-G instalment schedule | Eligibility | P1 | Investigating | M | none | Claude |
| ☐ GS-017 | Verify PMAY-G rules and "hilly" definition against official text | Eligibility | P1 | Investigating | M | none | Claude |
| ☐ GS-018 | Official-source knowledge pack for scheme answers | AI / Grounding | P1 | Not started | L | GS-017 | Claude |
| ☐ GS-019 | Privacy, consent and retention for sensitive documents | Privacy | P1 | Investigating | M | GS-008 | MK + Claude |
| ☐ GS-020 | Measure Ask Saathi and scan latency | Performance | P1 | Not started | S | GS-005 | Claude |
| ☐ GS-021 | One construction calculator, not two | Finance | P2 | Not started | M | GS-014 | Claude |
| ☐ GS-022 | Accessibility audit and fixes | UX | P2 | Not started | M | none | Claude + MK |
| ☐ GS-023 | Language and voice support matrix, tested | UX / i18n | P2 | Not started | M | none | MK + ChatGPT |
| ☐ GS-024 | Uptime check and error logging | Reliability | P2 | Not started | S | none | Claude + MK |
| ☐ GS-025 | Decide region placement (Singapore / Tokyo / India) | Performance | P2 | Not started | S | GS-020 | MK |
| ☐ GS-026 | Fix repo drift (scripts, README, `.env.example`) | Maintenance | P2 | Not started | S | GS-001 | Claude |
| ☐ GS-027 | Measure frontend load on low-end phones | Performance | P2 | Not started | M | GS-001 | Claude |
| ☐ GS-028 | Wire or relabel Document Rescue | Documents | P2 | Not started | S | GS-008 | MK |
| ☐ GS-029 | Reduce what `/health` reveals | Security | P3 | Not started | S | none | Claude |
| ☐ GS-030 | Set Wix regional settings to India | Config | P3 | Not started | S | none | MK |
| ☐ GS-031 | Decide fate of the older Render service | Infra | P3 | Not started | S | GS-001, GS-101 | MK |
| ☐ GS-032 | Rename `src/logic.mjs/logic.mjs` on `main` | Maintenance | P3 | Not started | S | none | Claude |
| ☐ GS-101 | Create a staging path (never test on live) | Process | P0 | Not started | M | GS-001 | MK + Claude |
| ☐ GS-102 | Confirm production configuration (non-secret values) | Process | P0 | Not started | S | none | MK |
| ☐ GS-103 | Fix the source-of-truth workflow (repo → build → Wix) | Process | P0 | Not started | S | GS-001 | MK + Claude |
| ☐ GS-104 | Build one reliable end-to-end journey with synthetic documents | Product | P1 | Not started | L | GS-004, GS-008 | Claude |
| ☐ GS-105 | Demo data kit and one-click reset | Demo | P1 | Not started | M | GS-104 | Claude |
| ☐ GS-106 | Claims-versus-evidence table for the deck | Pitch | P1 | Not started | S | GS-104 | MK + Claude |
| ☐ GS-107 | Demo script, backup video, slow-network plan | Demo | P1 | Not started | M | GS-104, GS-005 | MK |
| ☐ GS-108 | Judge Q&A preparation sheet | Pitch | P2 | Not started | S | GS-106 | MK + Claude |
| ☐ GS-109 | Pilot plan (proposed, no results claimed) | Impact | P2 | Not started | M | none | MK |

**Counts:** 32 issues (5 P0, 15 P1, 8 P2, 4 P3), 9 tasks (GS-101 to GS-109). Evidence: 21 verified, 6 suspected, 5 need investigation.

---

## B. Feature completion checklist

I read the source for every module. I did **not** log in to the live app or run its scanner (that would create accounts and send a document to a paid AI provider in production), so no module below is marked "fully tested".

| Feature | Classification | Evidence and notes |
|---|---|---|
| Home / navigation | Implemented but untested | Live site loads; overlay scripts add styling and map. |
| Overview / Workspace | Implemented but untested | `Workspace.tsx`; no frontend tests exist. |
| **Scan** | Partially implemented | Backend scan route and provenance labels (empty / self / AI / confirmed) exist in source. Live path archives the file but does not save extracted fields (GS-008). |
| **Family** | Implemented but untested | Heir entry in source. |
| **Issues** | Implemented but untested | 8 deterministic rules in `issues.ts`: deceased owner, name vs ID, name vs owner, area mismatch, heirs away, old record, remarks entry, low-confidence scan. |
| **Graph** | Implemented but untested | Share illustration uses Hindu Succession Act equal-division rules with an "illustration only" caveat. |
| **Roadmap** | Implemented but untested | Rules in `roadmap.ts`. |
| **Schemes** | Partially implemented | PMAY-G screening in source (GS-016, GS-017). Other schemes in `schemes.ts` were not reviewed: Requires further investigation. |
| **Money** | Implemented but untested (frontend) | `money.ts` deterministic plan. Backend calculator has unit tests on `main` only (6 of 6 pass) and is a second, different model (GS-021). |
| **Value** | Implemented but untested | Needs at least 3 comparables, labelled indicative. |
| **Approve** | Implemented but untested | Case packet logic in `packet.ts`. |
| Authentication (live) | Implemented but untested | Email/password via overlay script. 6 users exist. Not in repo (GS-001). |
| Authentication (repo source) | Demo / placeholder | Hard-coded code 123456, no email or SMS sent. |
| Google and phone-OTP login | Not implemented | No such identities exist in Supabase. |
| Persistent storage (cases) | Partially implemented | Whole case saved as JSON; 15 of 22 tables empty (GS-009). |
| Document upload to private storage | Implemented but untested | 23 objects in the private bucket; limits missing (GS-012). |
| Document extraction saved | Not implemented | 0 rows in `document_extractions`. |
| Ask Saathi chat | Partially implemented | Answers, but drops history and context (GS-004). |
| Ask Saathi saved conversations | Requires further investigation | Server route exists; 5 conversations, 7 messages exist; caller unknown (GS-011). |
| Streaming responses | Not implemented | Client reads a stream; server returns whole text (GS-015). |
| Voice input / output | Implemented but untested | Browser speech APIs only; support varies by language and browser (GS-023). |
| Multilingual UI | Partially implemented | 12 languages for labels; sample module text is English/Hindi (GS-023). |
| Official-source RAG | Not implemented | Planned only (GS-018). |
| Family sharing / collaboration | Not implemented | Schema ready by design. |
| Document Rescue (live overlay) | Demo / placeholder | Browser-only image clean-up; no OCR, no save (GS-028). |
| Guided record steps (live overlay) | Implemented but untested | UI-only helper. |
| Construction calculator API | Implemented but untested on the deployed branch | Unit-tested on `main` only. |
| Wix deployment pipeline | Partially implemented | CI makes a downloadable artifact; it does not publish (GS-001, GS-103). |

---

## C. Issue register

### P0 — Critical

#### GS-001 · Live Wix overlay files are not in version control
- **Evidence:** V. **Status:** Not started.
- **Description:** The live site loads `persistence.js`, `document-rescue.js`, `homepage-refresh.js`, `india-network.js`, `guided-record.js` and five matching `.css` files (including `sahayak-widget.css`). None exist in the repo. `persistence.js` provides the real login, cloud sync and document upload.
- **Root cause:** Probably edits were uploaded straight to Wix (not established).
- **Affected:** Wix site, GitHub `render-gemini-saathi`, workflow `wix-export.yml`.
- **Proposed solution:** Copy every served file from the live origin into a new branch with SHA-256 hashes recorded; read each raw (my earlier script summaries came from a summarizer); then fold them into the `frontend/` build or a documented `overlay/` folder that CI copies.
- **Dependencies:** none. **Effort:** M. **Impact:** Prevents losing login and sync on the next redeploy; makes every later fix possible.
- **Acceptance criteria:** A fresh clone plus CI produces a file set identical to live (hash comparison) and the sign-in + sync smoke test passes.
- **Testing:** hash diff; manual sign-up, create case, reload, sign-out/in.

#### GS-002 · Public AI endpoints are unauthenticated; rate limiting is weak
- **Evidence:** V (no login on `/api/public/ask-saathi`, `/api/public/scan-record`, `/api/calculate/construction`); rate-limit key behaviour is **S**.
- **Description:** Anyone can call paid model endpoints. Limit is 30 requests a minute held in memory, keyed by `req.socket.remoteAddress`. Behind Render's proxy that is probably the proxy address, so all users may share one bucket or abuse may be unbounded. `CORS_ORIGIN` defaults to `*` if unset; actual value unknown. CORS does not stop direct scripts anyway.
- **Root cause:** First-slice design; no auth on public routes.
- **Affected:** `render-gemini-saathi/server.mjs`, Render env, AI provider billing.
- **Proposed solution:** Set `CORS_ORIGIN` to the Wix origin; take the client IP from `x-forwarded-for`; add a daily global cap with a friendly message; require sign-in for scan; set a hard spend limit and alerts in the provider dashboard.
- **Dependencies:** GS-101, GS-102. **Effort:** M. **Impact:** Stops runaway cost and abuse during judging.
- **Acceptance criteria:** One IP sending over 30 requests a minute gets 429 while another IP is unaffected; the daily cap triggers a clear message; provider dashboard shows a hard limit.
- **Testing:** scripted burst against staging; check logs for IP values.

#### GS-003 · Leaked-password protection is off
- **Evidence:** V (Supabase security advisor warning).
- **Description:** Real email/password accounts exist (6 users) and breached passwords are accepted.
- **Root cause:** Auth setting not enabled; may depend on plan.
- **Affected:** Supabase Auth.
- **Proposed solution:** Enable it; at the same time check minimum password length and whether email confirmation is required.
- **Dependencies:** none. **Effort:** S. **Impact:** Basic account-safety signal for judges.
- **Acceptance criteria:** Advisor warning gone; sign-up with a known-breached password rejected on staging.
- **Testing:** re-run advisor; test sign-up.

#### GS-004 · Ask Saathi discards chat history and truncates case context
- **Evidence:** V (code).
- **Description:** `answerLegacySaathiRequest` keeps only user messages and uses the last one; history never reaches the model. `caseContext` is cut to 160 characters and `sanitizeContext` cuts every string to 160. The chat UI says it "remembers your profile & chat".
- **Root cause:** Legacy handler written as single-turn; frontend payload never mapped.
- **Affected:** `render-gemini-saathi/server.mjs`, `logic.mjs`, `AskSaathi.tsx`, `saathi.ts`.
- **Proposed solution:** Pass the last N turns with correct roles; build a structured case summary server-side with sensible limits; keep the "data, not instructions" framing; add tests.
- **Dependencies:** GS-101. **Effort:** M. **Impact:** The assistant's core promise becomes true.
- **Acceptance criteria:** A scripted follow-up ("what about my father's share?") is answered using the earlier turn; the provider request contains the case's issue list (checked via a test hook, not by logging user content).
- **Testing:** unit tests with a mocked provider; manual two-turn conversation on staging.

#### GS-005 · Cold start returns a 503 "waking up" page
- **Evidence:** V (28 Nov, 22:15 IST: first request to `/health` showed "SERVICE WAKING UP" with HTTP 503, then served JSON after a short wait). Handoff reports earlier ~50 s answers (historic, not re-measured).
- **Description:** Free Render services sleep when idle. A judge's first question can fail or stall.
- **Root cause:** Free plan behaviour. Render logs show five restarts between 21 and 27 Nov.
- **Affected:** Render `gram-saathi-gemini-api`, chat UI.
- **Proposed solution:** Options: paid always-on instance for the demo window; a warm-up request before presenting; UI message "Saathi is waking up" with auto-retry.
- **Dependencies:** GS-102. **Effort:** S. **Impact:** Removes the most likely live-demo failure.
- **Acceptance criteria:** After 30 idle minutes the first question succeeds, or shows a clear waiting state, within a documented time.
- **Testing:** idle test, timed from an Indian connection.

### P1 — High

#### GS-006 · Provider labels disagree with reality
- **Evidence:** V. **Description:** Chat header says "Powered by Gemini", service is named `gram-saathi-gemini-api`, README says Gemini 3.8 Flash with a Cloudflare fallback. `/health` returns provider `openai`, model `gpt-6-luna`; Render logs say the same on every start from 21 to 27 Nov.
- **Root cause:** Provider switched without updating labels.
- **Affected:** `AskSaathi.tsx` (line 243), README, Render service name, deck.
- **Proposed solution:** Choose the provider deliberately (cost, latency, Indian-language quality) and make UI, README, deck and `/health` agree. Don't rename the Render service until URL impact is checked.
- **Dependencies:** GS-102. **Effort:** S. **Impact:** Credibility with technical judges.
- **Acceptance criteria:** One provider name appears everywhere and matches `/health`.
- **Testing:** grep for provider names; manual UI check.

#### GS-007 · Provider failure silently becomes a canned reply
- **Evidence:** V. **Description:** On any provider error the public handler returns a short local text with no flag. The user cannot tell it isn't an AI answer.
- **Root cause:** try/catch falls back without signalling.
- **Affected:** `server.mjs`, `AskSaathi.tsx`.
- **Proposed solution:** Add `X-Saathi-Provider` and `X-Saathi-Degraded` headers (the existing CI workflow already expects the first) and a visible "basic answer" badge; log the error code.
- **Dependencies:** GS-101. **Effort:** S. **Impact:** Honest failure handling.
- **Acceptance criteria:** With a bad key on staging, the UI shows a degraded notice.
- **Testing:** mocked failure test; manual.

#### GS-008 · Document pipeline stops after upload
- **Evidence:** V. **Description:** 23 documents: all `pending`, all type `other`; 23 storage objects; 0 rows in `document_extractions`. Scan output is not saved.
- **Root cause:** Overlay archives the file when `/scan-record` is called but never links results.
- **Affected:** `persistence.js` (live), `server.mjs`, `data.mjs`, tables `documents`, `document_extractions`, `land_records`.
- **Proposed solution:** After a scan, save fields, confidence and extractor; mark the document processed and set its type; update case fields only after user confirmation.
- **Dependencies:** GS-009, GS-013. **Effort:** L. **Impact:** The "scan → understand" story becomes real.
- **Acceptance criteria:** Upload a synthetic jamabandi: document processed, extraction row completed, confirmed values survive reload.
- **Testing:** end-to-end test on staging.

#### GS-009 · Case saved as one JSON blob; 15 of 22 tables empty
- **Evidence:** V (tables empty); mechanism from a summary of `persistence.js`.
- **Description:** Whole case and chat go into `cases.metadata`. Tables with data: profiles, user_settings, cases, case_members, documents, ask_conversations, ask_messages.
- **Root cause:** Fast path to persistence.
- **Proposed solution:** Decide. Recommended for the hackathon: keep the blob, normalize only what the demo shows (documents, extractions, land record); label the rest "future".
- **Dependencies:** MK decision. **Effort:** M. **Impact:** Avoids claiming a normalized database that isn't used.
- **Acceptance criteria:** Written decision; deck wording matches.
- **Testing:** n/a (decision), then GS-008 tests.

#### GS-010 · `persistence.js` patches `fetch` and `localStorage`
- **Evidence:** S (from a summarizer's reading of the script).
- **Description:** Overrides `window.fetch`, `localStorage.setItem/removeItem`; syncs after 700 ms and on page hide. Conflict handling, offline behaviour and whether sign-out clears local case data are unknown.
- **Proposed solution:** Read the raw script; test two devices, offline edits, and shared-device sign-out; consider a proper store hook.
- **Dependencies:** GS-001. **Effort:** M. **Impact:** Data loss and privacy on shared phones.
- **Acceptance criteria:** Written behaviour for each case, with tests passing.
- **Testing:** manual two-device and offline tests.

#### GS-011 · Who calls authenticated `/api/ask`?
- **Evidence:** U. **Description:** 5 conversations and 7 messages exist, so something wrote them, but the overlay summary lists no `/api/ask` call and the chat client uses the public route.
- **Proposed solution:** Inspect network calls on the live bundle while signed in; decide whether chat moves to the authenticated path.
- **Dependencies:** GS-001. **Effort:** S. **Impact:** Decides whether saved conversation memory is real.
- **Acceptance criteria:** Caller identified and documented.
- **Testing:** network inspection.

#### GS-012 · Document bucket has no limits
- **Evidence:** V (`file_size_limit` and `allowed_mime_types` are null; bucket is private).
- **Proposed solution:** Set a size cap and allow only JPEG, PNG, WEBP, PDF; check declared type/size in the upload-URL route.
- **Dependencies:** none. **Effort:** S. **Impact:** Blocks storage abuse.
- **Acceptance criteria:** A large or disallowed file upload is rejected.
- **Testing:** upload attempts on staging.

#### GS-013 · Cross-user access never tested
- **Evidence:** U (policies exist on all 22 tables and on storage objects; policy text not reviewed; no two-user test).
- **Proposed solution:** Two synthetic test users on staging: try reading and writing each other's cases, documents, messages, signed URLs, through both the API and the Supabase client.
- **Dependencies:** GS-101. **Effort:** M. **Impact:** The privacy claim becomes provable.
- **Acceptance criteria:** All cross-user attempts fail; report saved.
- **Testing:** scripted test.

#### GS-014 · Tests and CI are stale or syntax-only
- **Evidence:** V. **Description:** Branch `npm test` only runs `node --check`. `server.test.mjs` tests features that no longer exist (Cloudflare fallback, SSE, Gemini reasoning) and isn't run. `test-saathi-fallback.yml` expects `backupConfigured` and a Cloudflare model that `/health` doesn't return, and calls the live service on every push. `main` has 6 passing tests for the old slice. The frontend has no tests.
- **Proposed solution:** New tests for calculator, context handling, handler contract with mocked providers, PMAY screening, money plan, issue rules, shares; replace the stale workflow; run tests in CI.
- **Dependencies:** GS-001. **Effort:** L. **Impact:** Safe changes; honest "Tested" labels.
- **Acceptance criteria:** CI runs real tests and goes red when behaviour breaks.
- **Testing:** deliberately break a rule and confirm failure.

#### GS-015 · No real streaming
- **Evidence:** V. **Description:** Client has a stream reader, but the server waits for the full answer.
- **Proposed solution:** Use provider streaming and chunked responses.
- **Dependencies:** GS-004, GS-101. **Effort:** M. **Impact:** Feels much faster.
- **Acceptance criteria:** Text appears incrementally; first-token time recorded.
- **Testing:** manual and timed.

#### GS-016 · PMAY-G instalments assumed equal thirds
- **Evidence:** S. **Description:** `money.ts` uses `assistance / 3`. The official cabinet release (9 Aug 2024) and the PM India page give amounts but no instalment schedule.
- **Proposed solution:** Find the official scheme guideline text for stages and conditions; encode with a citation and date, or label "assumed equal thirds".
- **Dependencies:** none. **Effort:** M. **Impact:** Accuracy of the headline finance feature.
- **Acceptance criteria:** Sourced schedule or visible assumption label in UI and packet.
- **Testing:** unit tests.

#### GS-017 · PMAY-G rules and "hilly" not fully verified
- **Evidence:** S. **Description:** Amounts ₹1,20,000 (plain) and ₹1,30,000 match the PIB release. The official higher amount applies to the North Eastern Region and hill states/UTs (Himachal Pradesh, Uttarakhand, Jammu & Kashmir, Ladakh), but the code uses a user-set `hilly` checkbox. Exclusions (motorised 3/4-wheeler, farm equipment, KCC ₹50,000, registered enterprise, tax payer, irrigated 2.5 acres, income ₹15,000) match one news summary of the Sept 2024 revision. Government-employee and 5-acre unirrigated rules are unconfirmed. I did not read the official criteria PDF.
- **Proposed solution:** Read official text; cite each rule; derive "hilly" from the state; show "rules last verified" date.
- **Dependencies:** none. **Effort:** M. **Impact:** Avoids wrongly telling a family they qualify or don't.
- **Acceptance criteria:** Table mapping each rule to an official citation; per-rule unit tests.
- **Testing:** unit tests.

#### GS-018 · No official-source grounding
- **Evidence:** V. **Description:** Scheme facts are hard-coded; `PMAY_SOURCE` points to a generic homepage; the legacy handler passes `sources: []`.
- **Proposed solution:** A small, hand-verified, dated knowledge pack with official URLs, injected as sources; full RAG later.
- **Dependencies:** GS-017. **Effort:** L. **Impact:** Turns "never invent" into something demonstrable.
- **Acceptance criteria:** On a 20-question set, scheme answers cite pack items; unknowns are refused with an office pointer.
- **Testing:** fixed evaluation set.

#### GS-019 · Privacy, consent and retention unreviewed
- **Evidence:** S. **Description:** Land records and possibly ID documents go to an outside AI provider and are stored in Tokyo. Schema allows `aadhaar` and `pan` types. Repo source has a consent step; live wording not verified. Delete-my-data not seen.
- **Proposed solution:** Plain-language notice in each supported language; explicit consent before scanning; mask ID numbers; retention rule; delete-my-data; review provider retention settings.
- **Dependencies:** GS-008. **Effort:** M. **Impact:** Judges will ask.
- **Acceptance criteria:** Checklist signed off; delete test removes database rows and storage objects.
- **Testing:** delete test.

#### GS-020 · Latency unmeasured
- **Evidence:** U. **Proposed solution:** Time chat and scan from India on a warm service, record median and slowest; compare providers.
- **Dependencies:** GS-005. **Effort:** S. **Impact:** Evidence for the deck and for tuning.
- **Acceptance criteria:** Numbers recorded in the audit.
- **Testing:** repeated timed calls.

### P2 — Medium

#### GS-021 · Two construction calculators
- **Evidence:** V. Backend `calculateConstructionPlan` (stage shares must total 100; custom instalments) and frontend `planMoney` (thirds, MGNREGS, toilet, bridge interest) are different models.
- **Proposed solution:** One shared module or one API; tests. **Dependencies:** GS-014. **Effort:** M. **Impact:** No conflicting numbers.
- **Acceptance criteria:** Same input gives the same output everywhere. **Testing:** shared test cases.

#### GS-022 · Accessibility thin and untested
- **Evidence:** S. Counts of `aria-` markers in source: Issues, Graph and Approve modules have none; Ask Saathi has 9; two `alt` attributes in total.
- **Proposed solution:** Automated audit plus keyboard and screen-reader run; larger text, contrast, icon-plus-voice for low literacy.
- **Dependencies:** none. **Effort:** M. **Impact:** Fits the users and judges' criteria.
- **Acceptance criteria:** No critical automated findings; keyboard-only run succeeds. **Testing:** Lighthouse/axe, manual.

#### GS-023 · Language and voice support untested
- **Evidence:** V (config) / U (quality). UI dictionary covers 12 languages for labels; `Scan.tsx` shows English/Hindi pairs; chat offers 17 languages including Hinglish, Haryanvi, Bhojpuri, Rajasthani, Urdu; dialect voices map to Hindi; browser speech support for Odia and Assamese unknown.
- **Proposed solution:** Define a matrix (language × text, voice in, voice out); test three core languages with native speakers; hide the rest.
- **Dependencies:** none. **Effort:** M. **Impact:** Honest multilingual claim.
- **Acceptance criteria:** Matrix filled from real tests. **Testing:** native-speaker sessions.

#### GS-024 · No visible monitoring
- **Evidence:** S/U (I saw only start-up lines in a 25-line window).
- **Proposed solution:** Request-id logs without document content, uptime check on `/health`, provider-error counter. **Effort:** S. **Dependencies:** none.
- **Acceptance criteria:** Alert reaches you when the service is down. **Testing:** simulated outage.

#### GS-025 · Regions: Singapore backend, Tokyo database
- **Evidence:** V. **Proposed solution:** Measure first; moving Supabase region means a new project, so decide after the demo unless latency is bad. **Effort:** S (decide) / M (move). **Dependencies:** GS-020.
- **Acceptance criteria:** Decision recorded with numbers. **Testing:** timed calls.

#### GS-026 · Repo drift
- **Evidence:** V. `render-gemini-saathi/package.json` start points to a missing `src/`; `.env.example` lacks OpenAI and Supabase variable names; README describes removed features.
- **Proposed solution:** Fix scripts, regenerate `.env.example` (names only), rewrite README. **Effort:** S. **Dependencies:** GS-001.
- **Acceptance criteria:** `npm start` works inside the folder; README matches `/health`. **Testing:** fresh clone run.

#### GS-027 · Frontend load on low-end phones unmeasured
- **Evidence:** U. **Proposed solution:** Throttled Lighthouse run; compress images; split code. **Effort:** M. **Dependencies:** GS-001.
- **Acceptance criteria:** Numbers recorded; main page usable on a throttled 3G profile. **Testing:** Lighthouse.

#### GS-028 · Document Rescue is browser-only
- **Evidence:** V. Quality score, enhance, annotate, download; its own text says no OCR or case save; no network calls.
- **Proposed solution:** Either feed the enhanced image into scan or keep it clearly labelled as a helper; don't pitch it as AI. **Effort:** S. **Dependencies:** GS-008.
- **Acceptance criteria:** Pitch wording matches behaviour. **Testing:** manual.

### P3 — Low

- **GS-029 · `/health` reveals provider and model** (V). Return `{ok:true}` publicly. **Effort:** S. **Acceptance:** public response has no model name.
- **GS-030 · Wix regional settings are Singapore/SGD** (V). Set to India if editable. **Effort:** S. **Acceptance:** settings show India/INR.
- **GS-031 · Older Render service is an idle duplicate** (V). Last deploy 11 Nov; no logs in the window since 21 Nov. Decide: repurpose as staging, or suspend after confirming no caller (I did not search every live script for its URL). **Needs your approval.** **Acceptance:** documented decision.
- **GS-032 · Folder named like a file on `main`** (V). `src/logic.mjs/logic.mjs` → `src/logic.mjs`. **Effort:** S. **Acceptance:** tests still pass.

---

## D. Tasks (not defects)

- **GS-101 Staging path.** Reuse the older Render service (or a new free one) from a `staging` branch, a separate Supabase project for test users, and a local build of the frontend pointed at it. Acceptance: a change can be tried end to end without touching live data.
- **GS-102 Confirm production configuration.** In the dashboards, record (without secret values): `AI_PROVIDER`, model, `CORS_ORIGIN`, which keys are present, Supabase Auth settings. Acceptance: a one-page configuration note.
- **GS-103 Source-of-truth workflow.** Repo is truth; CI builds; you upload that build to Wix; tag each release; no hand edits on Wix. Acceptance: written and followed.
- **GS-104 One reliable journey.** Sign up → create case → upload synthetic document → AI read → confirm → issues → roadmap → money → packet → sign out/in with data intact. Acceptance: three clean runs in a row on staging, then on live.
- **GS-105 Demo data kit and reset.** Synthetic documents, a demo account, a reset script; no real user data. Acceptance: reset to a known state in under a minute.
- **GS-106 Claims-versus-evidence table.** Every deck claim labelled Implemented / Tested / In progress / Planned / Proposed. Acceptance: no claim without evidence.
- **GS-107 Demo script.** 3–5 minute script, backup screen recording, slow-network plan, warm-up checklist. Acceptance: rehearsed twice, timed.
- **GS-108 Judge Q&A sheet.** Acceptance: every question in `HACKATHON_READINESS.md` has an honest answer drafted.
- **GS-109 Pilot plan.** Proposed measures only; no invented users or results. Acceptance: a plan you could start the week after.

---

## E. Top 10 tasks, in execution order

1. **GS-001 + GS-103** — Preserve the live files and fix the workflow.
2. **GS-102 + GS-101** — Confirm live configuration; create staging.
3. **GS-003** — Turn on leaked-password protection.
4. **GS-002** — CORS lock, per-IP limit, daily cap, provider spend limit.
5. **GS-013 + GS-012** — Two-user access test and bucket limits.
6. **GS-004 + GS-007 + GS-006** — Real chat memory, honest fallback, truthful labels.
7. **GS-104 + GS-008** — One end-to-end journey including document extraction saving.
8. **GS-016 + GS-017 + GS-018** — Official-source verification of PMAY-G and a citation pack.
9. **GS-015 + GS-020 + GS-005** — Streaming, measured speed, no cold start in the demo.
10. **GS-014 + GS-106 + GS-107** — Real tests, claims table, rehearsed demo.

---

## Addendum — Modernization dispositions (28 Nov 2026, proposal; see `MODERNIZATION_PLAN.md`)

Disposition key: **Remains** (still must be done as is) · **Resolved by migration** · **Different solution** · **Obsolete** · **Independent** (unaffected by architecture).
Nothing below is done yet; "Resolved by migration" means *will be resolved if the migration phase lands and its test passes*.

| ID | Disposition | How the modernization affects it |
|---|---|---|
| GS-001 | Remains (do first) | Needed before any migration; overlay files become `legacy-overlays/` in source, later removed |
| GS-002 | Resolved by migration | Fastify auth plugin, `trustProxy`, durable per-user/IP limits, daily AI cap. Interim fix on old server still advised for demo safety |
| GS-003 | Remains | Supabase dashboard setting; applies while Supabase Auth is kept |
| GS-004 | Resolved by migration | Assistant module stores/sends history and full case context |
| GS-005 | Remains | Hosting/plan issue (D4), unchanged by code |
| GS-006 | Resolved by migration | Provider/model reported from server config; UI label derived from `/health`-like endpoint |
| GS-007 | Resolved by migration | Explicit `degraded` flag and provider fallback chain |
| GS-008 | Resolved by migration | 8-step document pipeline with persisted extraction fields |
| GS-009 | Resolved by migration | Use the existing normalized tables; JSON only for flexible UI state |
| GS-010 | Resolved by migration | Central API client replaces `fetch`/`localStorage` patching |
| GS-011 | Resolved by migration | Single `/api/assistant` route; legacy routes removed after cutover |
| GS-012 | Remains | Bucket limits plus server-side validation in the upload route |
| GS-013 | Different solution | Cross-user tests at both RLS and API-authorization layers; required before cutover |
| GS-014 | Resolved by migration | Real test suite and CI replace stale workflow |
| GS-015 | Resolved by migration | Real streaming in assistant module |
| GS-016 | Independent | Needs official-source verification of instalments |
| GS-017 | Independent | Official PMAY-G rules verification; derive "hilly" from state |
| GS-018 | Resolved by migration (partly) | Grounding service built in migration; the knowledge content is still independent work |
| GS-019 | Remains | Consent table and delete-my-data endpoint are built in migration; policy text is independent |
| GS-020 | Remains | Measure after the new AI layer exists |
| GS-021 | Resolved by migration | One calculator service on the server, shared contract |
| GS-022 | Independent | UI accessibility |
| GS-023 | Independent | Language matrix and native-speaker review |
| GS-024 | Resolved by migration (partly) | Request ids and structured logs; uptime alerting still external |
| GS-025 | Independent | Region decision; a database move would be a separate approved migration |
| GS-026 | Obsolete (new repo) | Replaced by the new repository's structure; original repo stays untouched |
| GS-027 | Independent | Bundle performance |
| GS-028 | Independent | Document Rescue remains browser-only until wired to the pipeline |
| GS-029 | Resolved by migration | Minimal `/health`; detailed status behind admin auth |
| GS-030 | Independent | Wix regional setting; may become obsolete if Wix is retired |
| GS-031 | Remains (decision) | Becomes the candidate staging service |
| GS-032 | Obsolete (new repo) | Folder anomaly disappears in the new layout |

### New migration items

| ID | Priority | Item | Depends on |
|---|---|---|---|
| GS-201 | P0 | Pre-change backups: Wix file snapshot, Supabase export you control, repo tag; original repo/deployments untouched | GS-001 |
| GS-202 | P0 | Decide hosting/origin for cookies vs bearer (same-origin on Render recommended) | D1 |
| GS-203 | P1 | Fastify/TypeScript skeleton: config, error handler, request ids, redacted logs, graceful shutdown, health | GS-201 |
| GS-204 | P1 | Baseline SQL migration from live DDL/policies (no data), verified by diff | GS-201 |
| GS-205 | P0 | Supabase JWT verification plus RLS-aware DB transactions, least-privilege DB role | GS-203, GS-204 |
| GS-206 | P0 | Case-based authorization layer (owner, member roles) and cross-user test suite | GS-205 |
| GS-207 | P1 | Case JSON → tables: column-fit analysis, dry-run report, idempotent staged migration | GS-204 |
| GS-208 | P1 | Central typed API client; fold overlays into source; reproducible build | GS-203 |
| GS-209 | P1 | AI service layer: provider adapters, timeouts, retries, fallback, limits, usage log | GS-203 |
| GS-210 | P1 | Document pipeline with AI-extracted vs user-confirmed fields | GS-207, GS-209 |
| GS-211 | P1 | Staging and local-dev workflow (PGlite shim for `auth.uid()`), documented commands | GS-204 |
| GS-212 | P2 | Auth decision record: Supabase Auth retained now; custom-session path documented | GS-202 |
| GS-213 | P3 | If custom auth later: bcrypt→scrypt lazy migration, email provider | GS-212 |
| GS-214 | P0 | Production cutover and rollback plan; needs your explicit approval | all above |
| GS-215 | P2 | New private repo, secret scan, issues/labels/8 milestones, docs set | approval |
| GS-216 | P1 | Input schemas and size limits on every route | GS-203 |

### Findings added during inspection (28 Nov 2026, evidence-based)
| ID | Priority | Finding | Evidence | Status |
|---|---|---|---|---|
| GS-217 | P1 | `authenticated` role holds TRUNCATE, TRIGGER, REFERENCES on all 22 public tables (TRUNCATE ignores RLS; only exposed if some path allows raw SQL, but violates least privilege) | information_schema grants, verified | Open |
| GS-218 | P0 | Sign-out leaves case/chat in `localStorage`; next sign-in can upload that data into a different account without a cloud case (shared-device data bleed) | `persistence.js` code read; runtime NOT yet tested | Open (Suspected → test on staging) |
| GS-219 | P2 | Case `metadata` is free-form JSON bounded only by the 8 MB body cap; no per-field size/schema validation | `data.mjs` code read | Open |
| GS-220 | P1 | Render auto-deploys production on every commit to `render-gemini-saathi`; any push goes live | Render service settings, verified | Open — never push to that branch for work |
| GS-221 | P2 | supabase-js loaded from CDN without SRI; main bundle loaded by dynamic import from `persistence.js` | live `index.html` + code | Open |
| GS-222 | P2 | Provider/branding text hidden by DOM regex rather than corrected (see GS-006) | `persistence.js` | Folds into GS-006 |

Updated dispositions: GS-001 = **in progress** (hashes + index.html done; 12 file contents pending). GS-013 = **partly informed**: case routes already use a per-user client, so RLS applies; cross-user test still required. GS-102 = **partly done** (non-secret record in `docs/PRODUCTION_CONFIG.md`; env values unknown). GS-205 simplified: keep user-scoped supabase-js clients; direct `pg` only for migrations/admin.
