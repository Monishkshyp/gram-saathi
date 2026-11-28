# Gram Saathi — Project Audit

Date: 28 Nov 2026 · Auditor: Claude · Mode: read-only (no code, infrastructure or live-site changes)
Baseline: GitHub `render-gemini-saathi` @ `6679f8b`, `main` @ `56a82c9`; Render, Supabase and Wix as observed on 28 Nov 2026.
Issue IDs (GS-xxx) refer to `MASTER_CHECKLIST.md`.

**Evidence labels:** **V** verified by me · **S** suspected, needs a test · **U** unknown / not inspected.
Each section separates *Observed*, *Assumed* and *Recommended*.

---

## 1. Summary

1. **The live site is not what the repo builds.** Wix serves a React build plus five hand-added scripts and five stylesheets that are absent from GitHub. One of them (`persistence.js`) supplies the real email/password login, cloud sync and document upload. (GS-001)
2. **The product works further than the repo suggests.** 6 email users, 5 cases, 23 uploaded documents and 5 saved conversations exist; the private bucket and row-level security are in place.
3. **The AI layer does not do what the UI promises.** The live provider is OpenAI (the UI says Gemini); chat history is dropped; case context is cut to 160 characters; failures are hidden behind a canned reply. (GS-004, GS-006, GS-007)
4. **The document story stops halfway.** Uploads land in storage, but nothing is read, saved or confirmed (0 extraction rows). (GS-008)
5. **Demo risk is high and cheap to fix:** cold starts, unauthenticated paid endpoints, and no tests that cover current behaviour. (GS-002, GS-005, GS-014)

---

## 2. System map (verified)

| Layer | What it is | Evidence |
|---|---|---|
| Wix "Gram Saathi" | Published headless site, free plan, serves a static React bundle (`assets/index-BfIyBlEu.js`) plus overlay scripts | Wix site record; live page load, network list (V) |
| GitHub | Private repo, 3 branches: `main` (first slice), `render-gemini-saathi` (frontend + live backend), `lovable-wix-static-export` (not inspected) | git (V) |
| Render `gram-saathi-gemini-api` | Node web service, Singapore, free plan, branch `render-gemini-saathi`, last deploy 21 Nov | Render API, logs (V) |
| Render `gram-saathi-ask-saathi-backend` | Older service from `main`, Oregon, free plan, last deploy 11 Nov | Render API (V) |
| Supabase | Postgres 17, Tokyo, 22 public tables with RLS enabled, private bucket `case-documents`, no edge functions, 2 migrations | Supabase API, read-only SQL (V) |
| AI provider | OpenAI, model `gpt-6-luna` per live `/health`; startup logs agree | `/health` in a browser; Render logs (V) |

Data flow (as built): browser → Wix static files + overlay → (a) Supabase Auth and Storage directly with a publishable key, (b) Render API for cases, profile, document registration, chat and scan → Supabase (user-scoped client) and the AI provider.

---

## 3. Findings by area

### 3.1 Frontend architecture and functionality
- **Observed (V):** Vite/React/TypeScript, in-memory router for Wix, 9 workspace modules in `frontend/src/components/app/modules/`, deterministic rules in `lib/case/*` (issues, roadmap, pmay, schemes, money, value, shares, packet). No frontend test files exist.
- **Observed (V):** Repo source still has a demo login (code 123456) and browser-only storage (`gram-saathi-case-v1`). The live site layers real sign-in and cloud sync on top via `persistence.js`.
- **Observed (V):** Live overlay adds Document Rescue (browser-only image clean-up), guided record steps, an India map and homepage styling. According to my reading of them, the latter three make no network calls.
- **Limit:** I did not log in or click through the live modules, so module behaviour is from source. **Issues:** GS-001, GS-010, GS-028.

### 3.2 Backend architecture and endpoints
- **Observed (V):** Plain Node HTTP server. Public: `GET /health`, `POST /api/public/ask-saathi`, `/api/public/scan-record`, `/api/ask` (auth if Supabase configured), `/api/calculate/construction`. Authenticated: `/api/me*`, `/api/cases*` including documents, conversations and financial transactions.
- **Observed (V):** `/health` currently returns provider, model and three configuration booleans (`provider_configured`, `supabase_configured`, `persistence_configured`), all true.
- **Observed (V):** Rate limiter is an in-memory map keyed by socket address, 30 per minute. Body limit 8 MB.
- **Recommended:** Guard public routes, minimise `/health`. **Issues:** GS-002, GS-029.

### 3.3 Database structure and persistence
- **Observed (V):** 22 tables, RLS enabled on all, at least one policy on every table and on `storage.objects`. Rows: profiles 6, user_settings 6, cases 5, case_members 5, documents 23, ask_conversations 5, ask_messages 7. The other 15 tables are empty.
- **Observed (V, mechanism from a summarizer's reading of `persistence.js`):** The full case and chat state are saved as JSON inside `cases.metadata`.
- **Assumed:** Empty tables are unused rather than failing.
- **Recommended:** Decide deliberately between the blob and normalized tables. **Issues:** GS-009, GS-008.

### 3.4 Authentication and session management
- **Observed (V):** Supabase has 6 users, all email identities, none anonymous; no Google or phone identities. The overlay replaces `/login` with an email/password form and sends the session token as a Bearer header to Render.
- **Observed (V):** Supabase's security advisor reports leaked-password protection disabled.
- **U:** Email-confirmation setting, minimum password length, session lifetime, what sign-out does to locally stored case data on a shared phone.
- **Issues:** GS-003, GS-010, GS-001.

### 3.5 Frontend–backend–database integration
- **Observed (V):** The overlay calls Render for cases, profile and document registration; uploads go to the private bucket through signed URLs; the AI chat and scan use the public Render routes.
- **U:** Which client wrote the 5 conversations and 7 messages (the authenticated `/api/ask` path exists in server code).
- **Issues:** GS-010, GS-011.

### 3.6 Ask Saathi: intelligence, accuracy, speed, memory
- **Observed (V):** The system prompt is careful (no inventing eligibility or ownership, "data not instructions", separate facts from assumptions). But the public handler uses only the last user message, ignores history and cuts case context to 160 characters. The header says "remembers your profile & chat".
- **Observed (V):** Provider failures return a short canned reply without any flag. Responses are not streamed.
- **Observed (V):** The first request to a sleeping service shows a Render "waking up" page (HTTP 503).
- **U:** Answer quality and latency (never measured by me; handoff recalls ~50 s historically).
- **Issues:** GS-004, GS-006, GS-007, GS-015, GS-020, GS-005.

### 3.7 Document scanning and extraction
- **Observed (V):** The server validates MIME type, state code and 5 MB size, builds a jurisdiction-aware prompt and normalizes JSON from a vision-capable model. Extracted fields carry provenance labels in the UI.
- **Observed (V):** 23 documents exist, all `pending` and typed `other`; none has an extraction row.
- **Not exercised:** I did not run a scan (it would send a document to a paid provider and write to production).
- **Issues:** GS-008, GS-012, GS-019, GS-028.

### 3.8 Scheme eligibility and official-source grounding
- **Observed (V):** PMAY-G logic is deterministic in `pmay.ts` with a cited source label and date (9 Aug 2024). Amounts ₹1,20,000 and ₹1,30,000 match the official Cabinet release (PIB, 9 Aug 2024) and the PM India page.
- **Observed (V):** Those official pages name the higher amount for the North Eastern Region and hill states/UTs (Himachal Pradesh, Uttarakhand, Jammu & Kashmir, Ladakh); the code asks the user to tick "hilly".
- **Observed (V):** Neither official page describes the instalment schedule; the code assumes equal thirds.
- **Partially verified (S):** exclusion rules match one news summary of the Sept 2024 revision; I did not read the official criteria PDF. Government-employee and 5-acre unirrigated rules are unconfirmed.
- **Observed (V):** No retrieval layer: `sources: []` is passed to the model.
- **Not reviewed:** other schemes in `schemes.ts` (491 lines).
- **Issues:** GS-016, GS-017, GS-018.

### 3.9 Financial calculations and land valuation
- **Observed (V):** Two separate calculators exist (backend stage-share model; frontend thirds + MGNREGS + toilet + bridge-interest model). Valuation refuses a market estimate with fewer than 3 comparables and labels results indicative. Inheritance shares use exact fractions with an "illustration only" caveat.
- **Observed (V):** `main` has 6 passing unit tests for the older slice, including the funding-gap logic; the deployed branch's `npm test` runs syntax checks only.
- **Issues:** GS-021, GS-014, GS-016.

### 3.10 Security and privacy
- **Positive (V):** bucket is private; RLS enabled everywhere; code comments say documents and keys are not logged; the browser build uses a publishable key.
- **Concerns:** unauthenticated paid endpoints (GS-002); no bucket limits (GS-012); leaked passwords allowed (GS-003); cross-user isolation untested (GS-013); documents (possibly ID) go to an outside provider with unreviewed consent and retention (GS-019); `/health` discloses provider and model (GS-029).
- **Not read:** secret values (deliberately), policy text.

### 3.11 UI/UX and accessibility
- **Observed (V, source only):** `aria-` markers: Ask Saathi 9; Workspace 1; Family 2; Scan 2; Money, Roadmap, Schemes, Value, Home, HomeNav one each; Issues, Graph, Approve none. Two `alt` attributes.
- **Not tested:** contrast, keyboard use, screen reader, font sizes, low-literacy flows.
- **Issues:** GS-022.

### 3.12 Multilingual and voice support
- **Observed (V):** UI labels exist for 12 languages; sample module text (`Scan.tsx`) uses English/Hindi pairs; chat offers 17 languages including Hinglish, Haryanvi, Bhojpuri, Rajasthani and Urdu; speech uses browser APIs and maps dialects to Hindi locales.
- **U:** answer quality per language; voice availability for Odia and Assamese.
- **Issues:** GS-023.

### 3.13 Performance and scalability
- **Observed (V):** Backend Singapore, database Tokyo, users in India; free-tier sleeping; in-memory rate limiter resets on restart.
- **U:** bundle size, load on slow phones, chat and scan latency.
- **Issues:** GS-005, GS-020, GS-025, GS-027.

### 3.14 Error handling and edge cases
- **Observed (V):** Provider failures are swallowed (GS-007); scan errors return user-readable messages for blocked or unreadable files.
- **U:** behaviour with oversized bodies, malformed JSON, expired tokens, offline sync.

### 3.15 Testing and deployment infrastructure
- **Observed (V):** Render auto-deploys on commit to `render-gemini-saathi`, with `npm test` as build step (syntax check only). `wix-export.yml` builds the frontend and uploads an artifact for 14 days; it does not publish to Wix. `test-saathi-fallback.yml` expects fields and a model the current server doesn't return and calls the live service on each push. `server.test.mjs` covers removed features and isn't run. No frontend tests.
- **Issues:** GS-014, GS-026, GS-001.

### 3.16 Hackathon demonstration readiness
See `HACKATHON_READINESS.md`. Short version: strong idea and deterministic-plus-AI design; at risk from cold starts, claims that don't match behaviour, and a halfway document pipeline.

---

## 4. Handoff versus reality

| Handoff statement | What I found |
|---|---|
| Frontend uses local storage and demo login | True for repo source; **not true for the live site**, which adds real sign-in and cloud sync. |
| Provider must be confirmed | Confirmed: OpenAI, model `gpt-6-luna`. |
| 22 tables, RLS on, policies exist | Confirmed (policy text and cross-user behaviour untested). |
| Documents: 23 records | Confirmed; all pending, type `other`. |
| Older docs mention Cloudflare fallback | Absent from current `server.mjs`; stale tests and CI still expect it. |
| Public handler uses only the last message and truncates context | Confirmed in code. |
| Package start script mismatched | Confirmed: `render-gemini-saathi/package.json` points to a missing `src/`. |
| Wix workflow produces an artifact, not a deploy | Confirmed. |
| Wix reports Singapore / SGD | Confirmed. |
| Earlier "20 tables" in my first summary | **My error.** It is 22. |

---

## 5. Audit limitations

- I did not sign up, log in, scan a document or use Ask Saathi on the live app (account and AI calls would write to production and cost money).
- I did not read secret values: API keys, `CORS_ORIGIN` value, which keys exist.
- Descriptions of five live scripts come from a text summarizer, not a raw line-by-line read.
- I did not inspect the live main bundle (`index-BfIyBlEu.js`) or the `lovable-wix-static-export` branch contents.
- I did not read the policy definitions, Auth settings (confirmation, length, sessions) or Supabase logs.
- PMAY-G exclusion criteria were checked against a news summary, not the official criteria document; instalments were not found in official pages I read.
- Hackathon deadline, judging rubric and demo format are unknown to me.
- Latency, accessibility, language quality and mobile performance were not measured.

---

## 6. Evidence log

- GitHub: shallow clone of `main`; fetched `render-gemini-saathi`; listed remote branches; read server, logic, frontend files, workflows; ran `node --test` on `main` (6 passed).
- Render (read-only): workspace, services, deploy lists, logs for both services.
- Supabase (read-only): projects, table list with row counts, security advisor, migrations, edge functions, SELECT queries on policies, storage buckets, auth identities (aggregate counts only), document status counts.
- Wix: site list, site context; page load and network list in the built-in browser; five scripts fetched and summarized.
- Live backend: `/health` loaded in a browser (first load showed the cold-start page).
- Official sources: PIB release of 9 Aug 2024 and PM India Cabinet page (amounts, dates); a Business Today article for the Sept 2024 exclusion changes (secondary source).

---

## Addendum — Architecture modernization findings (28 Nov 2026)

- Hostel Mate was read at commit 27029ca. Verified: Fastify 5 + TypeScript, PGlite/Postgres adapter, numbered SQL migrations, scrypt password hashes, HMAC-hashed revocable session tokens, hashed OTPs with expiry and attempt limits, role pre-handlers, 25 `app.inject` tests, hygiene script, CI. Not present: schema validation library, `trustProxy`, durable rate limiting, real email, RLS, global error handler, typed shared contracts.
- Key compatibility finding: Hostel Mate's cookie sessions rely on same-origin hosting; Gram Saathi's Wix↔Render split makes HttpOnly cookies unreliable on Safari/Chrome (third-party cookie rules).
- The 22 existing Supabase tables already cover the target model; most are empty (GS-009).
- Limitation: the user's local Mac working files were not reachable (no folder connected), so "latest frontend" is still unverified.
- Full plan: `MODERNIZATION_PLAN.md`. Issue dispositions: see addendum in `MASTER_CHECKLIST.md`.
