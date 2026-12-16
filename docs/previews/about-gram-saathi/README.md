# About Gram Saathi: isolated preview

`index.html` is a self-contained, static preview of a possible "About Gram Saathi" page. It is **not** part of the web app: no route, no navigation link, no build step, no dependency changes. Open it directly in a browser.

Fonts load from Google Fonts (same families as `apps/web`); without a network connection the page falls back to system fonts.

## Release this page describes
**`staging` @ 59029ff**, re-checked 16 Dec 2026:
- Render deploy record for the `gram-saathi-staging` service: deploy `dep-dcfb0k942hec7384kqc0`, commit 59029ff, status `live` since 13 Dec 2026 14:49 UTC. `render.yaml` defines one web service that builds and serves both the web app and the API, so this confirms both.
- The served web assets (`index-NJ4MqaVX.js`, `index-BwTDVxC3.css`) match a local rebuild of 59029ff.
- PRs #97 and #98 are open and unmerged. Their features are listed only as "In progress". **If anything else is deployed before publication, redo every check below and update the page.**

## Evidence behind the status labels
| Claim on the page | How it was checked |
|---|---|
| Deployed release = 59029ff (web and server) | See above. |
| WhatsApp connection today | **Pending.** The bot code is in 59029ff, but whether the Meta number and webhook answer today was not checked. |
| 305 software tests passed, 0 failed | Local `npm test` on 59029ff, 15 Dec 2026: domain 107, API 159 passed and 6 skipped (need Postgres), web 39. |
| CI passed | GitHub Actions `CI`: success on 59029ff (staging, 13 Dec) and d5b2c2e (main, 12 Dec). |
| Three synthetic live journeys, 29 Nov | `docs/evidence/JOURNEYS.md` (earlier release; commit not recorded there). |
| WhatsApp on a real phone, 12 Dec | `README.md`, `docs/WHATSAPP.md`; team-reported, no recording. |
| `112//5/2` misread 4 of 4 times | `docs/WHATSAPP.md`. |
| Real-document evaluation: no results | PR #97 states no real documents have been collected. |
| Privacy | The page quotes statements from `/privacy` and labels each with what has actually checked it (automated tests, or the one live deletion check on 29 Nov 2026). Repeating the policy is not presented as verification. The retention clean-up and the WhatsApp 24-hour removal have not been observed live. |
| HSLSA guide, page 126 | PDF downloaded and read (15 Dec; link re-checked 16 Dec): page 126 is the mutation (intkal) application with "Check List for Intkal"; page 127 is the Jamabandi/intkal copy request. File metadata: created 2015, modified 2017. |
| Mutation-status service, Certified-copy SOP | **Not checked from our environment.** revenueharyana.gov.in could not be reached from the cloud checking environment (15 and 16 Dec). This says nothing about the sources themselves; the team must open them and confirm their contents. |

## Must be resolved before publication
- **Contact email:** not yet supplied. The page shows a blocker in its place.
- **Team:** shown as "Team All Is Well". Add member names and roles if you want them listed.
- WhatsApp connection today.
- The two revenueharyana.gov.in sources: open them, confirm, and summarise.
- A feature-by-feature live re-check of the deployed release (the live journeys date from 29 Nov, on an earlier release).
