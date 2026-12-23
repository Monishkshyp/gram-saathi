# Demo kit: script, claims table, cold-start plan

## 1. Before the demo (T-30 min)
1. Warm the server: open `https://gram-saathi-staging.onrender.com/api/health` until it answers quickly (first request after idle can take a while on hosting that sleeps; do this twice, 5 minutes apart).
2. Provision/reset synthetic accounts (needs your `.env`, runs only against the new project):
   `npm run demo:accounts -- --count 3` (dry run) then add `--apply`; reset between rehearsals with `npm run demo:accounts -- --reset --apply`. Passwords land in `.local/demo-accounts.json`, never printed.
3. Log in once in the demo browser so the AI notice is already accepted. (Demo passwords are set by the engineer on request; they are not stored in the repository.) Use only synthetic documents (`test-fixtures/synthetic/`, regenerate with `python3 scripts/make-fixtures.py`).
4. Fallback: keep the original live site open in a second tab and a screen recording ready (record it yourself after two rehearsals: not yet done).

## 2. Four-minute script
| Min | Say | Do | Proves |
|---|---|---|---|
| 0:00 | "Rural families lose time and money because land papers and housing schemes are confusing." | Home page, switch language to Hindi | Hindi UI |
| 0:30 | "Everything is saved to my own account." | Sign in as demo01 | Real auth, private data |
| 1:00 | "Upload a land record; AI reads it, I confirm." | Scan: upload synthetic jamabandi, show confidence, edit a shaky field, use Guided review | Human-in-the-loop extraction, provenance |
| 2:00 | "If the photo is poor, rescue it first." | Document Rescue overlay | Image enhancement |
| 2:30 | "Is this family eligible for PMAY-G?" | Schemes: enter facts; show exclusion list and the state-derived ₹1.20/1.30 lakh; point at the source link | Deterministic rules with sources |
| 3:15 | "Can they afford to build?" | Money: stages vs instalments (labelled illustrative), funding gap | Deterministic funding plan |
| 3:40 | "Ask Saathi only answers from official sources." | Ask a PMAY question (cited answer); ask about another scheme (refusal) | Grounding and refusal |
| 4:00 | Close | Sign out; sign in as demo02: no data from demo01 | Isolation |

### WhatsApp journey (the mentor's focus), about three minutes
Warm the server first (send "hi" 2 minutes before). Use a synthetic Jamabandi photo from `test-fixtures/synthetic/eval-jamabandi/`.

| Say | Do | Proves |
|---|---|---|
| "A family sends a photo on WhatsApp." | `hi`, English, `1` (consent), send the photo | Reading in about 30 s, read-back of every field |
| "Every record number is checked by the person, whatever the AI's confidence." | Answer `1` for khewat; type `khasra 112//5/2` to correct one | Per-number check; a typed correction kept exactly ("you typed it") |
| "The owner has died. What now?" | `2` (passed away), family `Meera wife, Raju son, Sita daughter, Kamla mother`, will `1` | Haryana checklist in three groups; "I have not checked any government record" |
| "Can it tell shares?" | `shares`, answer the questions (1,1,1,1,1,`1/2`,1) | Numbered conditional example, 1/8 of the khewat each, every condition shown |
| "If a fact changes, old numbers are withdrawn." | `share 1/3` | "Share example 1 is withdrawn", the old figures never shown again |
| "Where does this come from?" | `sources` | Publisher, page and check date for each statement |

Rehearse twice. Do not show: AI chat for non-PMAY schemes (refused by design), unsupported languages beyond Hindi (labels only).

## 3. Claims table (what we may say, and what backs it)
Updated 2026-11-29 with the live staging evidence; WhatsApp rows added 2026-12-16. "Live" means checked on the real staging service (Render + Supabase + OpenAI) with synthetic data; evidence files are in `docs/evidence/`.

| Claim | Evidence | Safe wording |
|---|---|---|
| Accounts and data are private to each user | RLS plus cross-user and shared-device tests (`rls.test.ts`, `cases.test.ts`, `isolation.test.ts`); 48 policies, no excess privileges and no table without RLS, queried live on staging (16 Dec 2026) | "Each family's case is visible only to them." |
| Documents are stored privately | Private bucket, ownership check before each file operation; live: uploaded, read by AI, downloaded only through the server, and removed on account deletion (`JOURNEYS.md`, deletion check 29 Nov) | "Stored privately." |
| Deleting your account removes your data | Live on staging, 29 Nov: sign-in record, sessions, case, document rows and the stored file all gone; crash-safe by design (queue of files, daily retry). The retry of a failed file removal is tested in code only | "Delete my account removes your case and files." Do not claim the failed-removal retry is live-proven |
| Signing out really ends the session | Live: logout after the access token expired returned revoked and left 0 sessions in Supabase (#27); the app tells you honestly if it could not confirm | "Signing out ends your session on our server too." |
| Three full journeys work end to end | `docs/evidence/JOURNEYS.md`: three timestamped runs (clean PDF, photo-style image with an unreadable page refused, death certificate plus a planted instruction ignored), steps driven through the API of the signed-in browser session | "Verified on our staging service with invented documents." Not "tested with real families" |
| AI reading needs your confirmation | Nothing reaches the land record before confirm (checked live in all three journeys) | "AI proposes, you confirm." |
| PMAY-G amounts and exclusions come from official pages | `docs/inventory/PMAY_FACTS.md` with PIB links; removed criteria cannot reappear (tests, English and Hindi) | "Based on the official PIB notices linked in the app." The guard is keyword-based, so do not say "never wrong" |
| Instalment split | NOT official: illustrative | "Illustrative plan; your State sets the stages" |
| Sahayak cites sources and refuses when unsure | `grounding.test.ts`; live evaluation 29 Nov: 20 of 20 cases pass after review, 20 real model calls (`docs/evaluation/sahayak-2026-11-29.json`); semantic review covers those 20 outcomes only | "Answers from official sources, and says when it has none." Do not quote an accuracy percentage |
| Costs are capped | Global and per-user AI caps, tested incl. concurrency | "Daily AI budget is capped." |
| Works on iPhone/Safari | Sign-in, staying signed in and sign-out checked on a real iPhone by the owner, 29 Nov (reported, not recorded) | "Works on iPhone Safari" is fine; say "checked by hand" if asked |
| 12 languages | Only English and Hindi fully; others are navigation labels | "Hindi and English; more languages in progress" |
| Accessibility | Automated axe scan passes on every screen in CI; no manual audit | "Automated accessibility checks pass" (not "accessible") |
| Fast first load | NOT measured: Render's free plan sleeps and a true cold start has not been timed (the health check keeps it awake) | Do not give a number; use the warm-up procedure |
| Every WhatsApp record number is checked by the person | Bot asks per number regardless of confidence; typed corrections kept exactly and never overwritten (`whatsapp-journey.test.ts`; the `112//5/2` trace in `docs/evaluation/whatsapp/IDENTIFIER_TRACE.md`) | "You check every number against your paper." Do not claim the AI reads numbers correctly |
| WhatsApp inheritance checklist is from official Haryana sources | Sources, pages and check date in `INHERITANCE_SOURCES.md`; tests for every route | "Based on Haryana's published guide; not legally reviewed." Never "legally verified" or "complete" |
| Share example | One narrow supported case under HSA ss. 8–10, exact fractions, withdrawn when facts change (`hsa-illustration.test.ts`, `shares.test.ts`, `whatsapp-inheritance.test.ts`) | "A conditional example, not an entitlement." Never "your share is…" |
| WhatsApp chats survive a restart | Encrypted in the database for 24 h (`whatsapp-sessions.test.ts`); confirmed on a real phone after the server slept, 16 Dec | "Your chat continues if you come back later the same day." |
| Reading accuracy on real documents | NOT measured. One real record tried by the team (19–20 Dec 2026, family's agreement): every field read matched the paper. Consent process ready | "One real record so far, read correctly; a real accuracy figure needs many more, with family consent. That is our next step." |
| Production-ready / launched | NO: staging only, no legal and privacy review (#67) | "Working prototype on a staging service" |

## 4. Cold-start / slow-network plan
Full procedure: `docs/DEPLOYMENT.md` ("Demo-day startup procedure"). Short form:
- T-30 and T-10 min: `npm run warm -- https://gram-saathi-staging.onrender.com`; during the session `… --keep 90`.
- If the app does not answer within 30 s at T-10 min, or the page hangs during the demo: switch to the original live site tab / the recording and narrate the same flow.
- If the server sleeps mid-demo the app shows a "server is waking" banner, keeps what was typed and retries by itself; say so rather than reloading (reloading loses unsaved edits).
- Bad Wi-Fi: use a phone hotspot; image processing is client-side so only the AI calls need the network.
