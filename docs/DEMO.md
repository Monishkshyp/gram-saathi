# Demo kit: script, claims table, cold-start plan

## 1. Before the demo (T-30 min)
1. Warm the server: open `https://gram-saathi-staging.onrender.com/api/health` until it answers quickly (first request after idle can take a while on hosting that sleeps; do this twice, 5 minutes apart).
2. Provision/reset synthetic accounts (needs your `.env`, runs only against the new project):
   `npm run demo:accounts -- --count 3` (dry run) then add `--apply`; reset between rehearsals with `npm run demo:accounts -- --reset --apply`. Passwords land in `.local/demo-accounts.json`, never printed.
3. Log in once in the demo browser so the AI notice is already accepted. Use only synthetic documents (`test-fixtures/synthetic/`, regenerate with `python3 scripts/make-fixtures.py`).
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

Rehearse twice. Do not show: AI chat for non-PMAY schemes (refused by design), unsupported languages beyond Hindi (labels only).

## 3. Claims table (what we may say, and what backs it)
| Claim | Evidence | Safe wording |
|---|---|---|
| Accounts and data are private to each user | RLS + cross-user and shared-device tests (`rls.test.ts`, `cases.test.ts`, `isolation.test.ts`) | "Each family's case is visible only to them." |
| Documents are stored privately | Private bucket, ownership check before each blob op, delete removes blobs (`documents.test.ts`); real-storage run NOT done (#11) | "Stored privately" (do not say "verified on production storage") |
| PMAY-G amounts and exclusions come from official pages | `docs/inventory/PMAY_FACTS.md`, PIB links | "Based on PIB announcements of Aug and Nov 2024" |
| Instalment split | NOT official: illustrative | "Illustrative plan; your State sets the stages" |
| Sahayak cites sources and refuses when unsure | `grounding.test.ts`; live-model eval pending (`npm run eval:sahayak`) | "Designed to answer only from official sources" until MK has run the eval |
| Costs are capped | Global + per-user AI caps tested | "Daily AI budget is capped" |
| 12 languages | Only English/Hindi fully; others navigation labels | "Hindi and English; more languages in progress" |
| Accessibility | Automated axe scan passes on 14 screens; no manual audit | "Automated accessibility checks pass" (not "accessible") |
| Works on iPhone/Safari | NOT verified | do not claim |

## 4. Cold-start / slow-network plan
Full procedure: `docs/DEPLOYMENT.md` ("Demo-day startup procedure"). Short form:
- T-30 and T-10 min: `npm run warm -- https://gram-saathi-staging.onrender.com`; during the session `… --keep 90`.
- If the app does not answer within 30 s at T-10 min, or the page hangs during the demo: switch to the original live site tab / the recording and narrate the same flow.
- If the server sleeps mid-demo the app shows a "server is waking" banner, keeps what was typed and retries by itself; say so rather than reloading (reloading loses unsaved edits).
- Bad Wi-Fi: use a phone hotspot; image processing is client-side so only the AI calls need the network.
