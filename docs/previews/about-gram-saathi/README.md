# About Gram Saathi: isolated preview

`index.html` is a self-contained, static preview of a possible "About Gram Saathi" page. It is **not** part of the web app: no route, no navigation link, no build step, no dependency changes. Open it directly in a browser.

Fonts load from Google Fonts (same families as `apps/web`); without a network connection the page falls back to system fonts.

## Evidence behind the status labels (checked 15 Dec 2026)

| Claim on the page | How it was checked |
|---|---|
| Deployed web app = `staging @ 59029ff` | Built `origin/staging` (59029ff) locally with `npm ci && npm run build -w apps/web`; the asset names `index-NJ4MqaVX.js` and `index-BwTDVxC3.css` match exactly what https://gram-saathi-staging.onrender.com/ serves. |
| Server (API) version | **Pending.** `/api/health` answers `{"ok":true}` but exposes no version. Confirm with the Render deploy log. |
| 305 software tests passed, 0 failed | Local `npm test` on 59029ff, 15 Dec 2026: domain 107, API 159 passed and 6 skipped (need Postgres), web 39. |
| CI passed | GitHub Actions `CI`: success on 59029ff (staging, 13 Dec) and d5b2c2e (main, 12 Dec). |
| Three synthetic live journeys, 29 Nov | `docs/evidence/JOURNEYS.md` (commit not recorded there). |
| WhatsApp on a real phone, 12 Dec | `README.md` and `docs/WHATSAPP.md`; team-reported, no recording. |
| `112//5/2` misread 4 of 4 times | `docs/WHATSAPP.md`. |
| Real-document evaluation: no results | PR #97 (draft, unmerged) states no real documents have been collected. |
| Privacy summary | Paraphrases only statements already on `/privacy` (`apps/web/src/components/site/Privacy.tsx`). The live route renders in a browser (GET 200; note that a HEAD request returns 404). |
| HSLSA guide, page 126 | PDF downloaded: page 126 is the mutation (intkal) application with "Check List for Intkal"; page 127 is the Jamabandi/intkal copy request. File metadata: created 2015, modified 2017. |
| Mutation-status service, Certified-copy SOP | **Pending.** revenueharyana.gov.in reset the connection from the checking environment (likely regional blocking). Confirm from India. |

## Must be resolved before publication
- Team names and roles; a general contact address.
- Deployed server version, and whether the WhatsApp number is connected today.
- The two revenueharyana.gov.in links and a summary of their content.
- A feature-by-feature live re-check of the current release (the live journeys date from 29 Nov on an earlier release).
