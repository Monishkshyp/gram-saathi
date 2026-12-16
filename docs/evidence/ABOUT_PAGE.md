# About page (/about): evidence for every status

The About page (`apps/web/src/components/site/About.tsx`, facts in `about-data.ts`) was reviewed as a standalone preview first (branch `claude/happy-ride-hgrvwp`, `docs/previews/about-gram-saathi/`). This file records where each status on the page comes from. **The page itself adds no features**, so its statuses describe the release below, not the commit that adds this page.

## Release the statuses describe
**`staging` @ 59029ff**, re-checked 16 Dec 2026:
- Render deploy record for the `gram-saathi-staging` service: deploy `dep-dcfb0k942hec7384kqc0`, commit 59029ff, status `live` since 13 Dec 2026 14:49 UTC. `render.yaml` defines one web service that builds and serves both the web app and the API, so this confirms both.
- The served web assets (`index-NJ4MqaVX.js`, `index-BwTDVxC3.css`) match a local rebuild of 59029ff.
- PRs #97, #98 and #99 are open and unmerged (re-checked 16 Dec 2026, Render still live on 59029ff). Their features are listed only as "In progress". **If anything else is deployed before publication, redo every check below and update the page.**

## Evidence behind the status labels
| Claim on the page | How it was checked |
|---|---|
| Deployed release = 59029ff (web and server) | See above. |
| WhatsApp connection today | **Team-confirmed availability**: the team reported the number answering on 16 Dec 2026. That is not a fresh full photo-to-checklist journey, and it was not independently checked from this environment. |
| 305 software tests passed, 0 failed | Local `npm test` on 59029ff, 15 Dec 2026: domain 107, API 159 passed and 6 skipped (need Postgres), web 39. |
| CI passed | GitHub Actions `CI`: success on 59029ff (staging, 13 Dec) and d5b2c2e (main, 12 Dec). |
| Three synthetic live journeys, 29 Nov | `docs/evidence/JOURNEYS.md` (earlier release; commit not recorded there). |
| WhatsApp on a real phone, 12 Dec | `README.md`, `docs/WHATSAPP.md`; team-reported, no recording. |
| `112//5/2` misread 4 of 4 times | `docs/WHATSAPP.md`. |
| Real-document evaluation: no results | PR #97 states no real documents have been collected. |
| Privacy | The page quotes statements from `/privacy` and labels each with what has actually checked it (automated tests, or the one live deletion check on 29 Nov 2026). Repeating the policy is not presented as verification. The retention clean-up and the WhatsApp 24-hour removal have not been observed live. |
| HSLSA guide, page 126 | PDF downloaded and read (15 Dec; link re-checked 16 Dec): PDF page 126 (printed page 123) is the mutation (intkal) application with "Check List for Intkal"; page 127 is the Jamabandi/intkal copy request. File metadata: created 2015, modified 2017. |
| Mutation-status service | **Checked in team research** (reported by the team, 16 Dec 2026): a Haryana lookup; the page says displayed information is not a certified document for legal, judicial or official proceedings. Not rechecked from the cloud environment, which could not connect to revenueharyana.gov.in. |
| Certified-copy SOP | **Checked in team research**: describes obtaining certified Jamabandi, mutation, deed and Fard Badar copies; not an inheritance-application SOP. Not rechecked from the cloud environment (same reason). |

## Contact and team shown
- Team: **Team All Is Well** (supplied by the team). No member names are listed; none were supplied.
- Email: `grahmsathi@gmail.com`, supplied by the team on 16 Dec 2026 and kept exactly as typed.

## Integration checks (16 Dec 2026, branch `feat/about-page` on `staging` @ 59029ff, offline fake server)
- `npm test -w apps/web`: 46 passed (7 new in `About.test.tsx`). Typecheck and `npm run build -w apps/web` pass.
- `scripts/e2e/a11y.mjs` (now scans `/about`): every screen passes; `/about` has 0 findings. `scripts/e2e/ui.mjs`: passes.
- Rendered at 360, 390, 768 and 1440 px: no horizontal overflow, no clipped headings; "How it works" / "What we’ve tested" land below the sticky header; skip link and visible focus; reduced motion removes the card tilt; the floating Ask button does not cover footer links. Screenshots: `docs/evidence/about-page/`.

## Before each deploy
- If anything other than 59029ff's features is deployed (for example PRs #97-#99), update `RELEASE`, `FEATURES` and the tested counts in `about-data.ts` / `About.tsx`, and recheck every row above.
- A feature-by-feature live re-check of the deployed release is still pending; the page says "Partial" until then.
