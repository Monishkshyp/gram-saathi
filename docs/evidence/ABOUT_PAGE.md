# About page (/about): evidence for every status

The About page (`apps/web/src/components/site/About.tsx`, facts in `about-data.ts`) was reviewed as a standalone preview first (branch `claude/happy-ride-hgrvwp`, `docs/previews/about-gram-saathi/`). This file records where each status on the page comes from. **The page itself adds no features**, so its statuses describe the release below, not the commit that adds this page.

## Release the statuses describe
**`staging` @ 73c06cc**, checked 16 Dec 2026 (it replaced 59029ff, which the first version of this page described):
- Render deploy record for the `gram-saathi-staging` service: deploy `dep-dch05sggtkqc73eoal3g`, commit 73c06cc, status `live`, finished 16 Dec 2026 03:20 UTC. `render.yaml` defines one web service that builds and serves both the web app and the API, so this confirms both.
- The served web assets (`index-CgethsKZ.js`, `index-vfuUEt3I.css`) match a local rebuild of 73c06cc. The served JavaScript does not contain the About page, so it is not deployed.
- 73c06cc includes PRs #97, #98 and #99 (merged 16 Dec 2026, 03:17–03:18 UTC). Their features are listed as in the release and tested before release, but **none of them has been checked live since the deploy**; the page says so for each one. PR #96 (claim wording) is open and not deployed. **If anything else is deployed before publication, redo every check below and update the page.**

## Evidence behind the status labels
| Claim on the page | How it was checked |
|---|---|
| Deployed release = 73c06cc (web and server) | See above. |
| WhatsApp connection | **Team-confirmed availability**: the team reported the number answering earlier on 16 Dec 2026, before 73c06cc went live. That is not a full photo-to-checklist journey, and it was not independently checked from this environment. Marked Pending for this release. |
| 464 software tests passed, 0 failed | Local `npm test` on 73c06cc, 16 Dec 2026: domain 164, API 257 passed and 6 skipped (need Postgres), web 43. |
| CI passed | GitHub Actions `CI` (`verify`): success on 73c06cc (staging, 16 Dec 2026 03:26 UTC). |
| WhatsApp corrections, per-number check, checklist with sources | `docs/evaluation/whatsapp/CLAIMS.md`, `RESULTS.md`: 29 of 29 journey tests; `eval:journey` 39 of 39 checks on 5 synthetic readings; 11 synthetic checklist scenarios pass. Checklist wording not reviewed by a qualified local expert. |
| Website share example only for one narrow case | `docs/evaluation/WEB_SHARES.md`: 12 synthetic cases and a local browser walk-through; "No numbers does not mean that anyone has no right to inherit." |
| Three synthetic live journeys, 29 Nov | `docs/evidence/JOURNEYS.md` (earlier release; commit not recorded there). |
| WhatsApp on a real phone, 12 Dec | `README.md`, `docs/WHATSAPP.md`; team-reported, no recording; earlier release. |
| `112//5/2` misread 4 of 4 times | `docs/WHATSAPP.md`, `docs/evaluation/whatsapp/RESULTS.md`. |
| Real-document evaluation: tools in release, no results | `RESULTS.md`: real readings "Not run"; the tools have run only on invented data. |
| "Revenue officers decide mutations" | Same wording as the release's home page and record check (73c06cc). |
| Privacy | The page quotes statements from `/privacy` (unchanged between 59029ff and 73c06cc) and labels each with what has actually checked it (automated tests, or the one live deletion check on 29 Nov 2026). Repeating the policy is not presented as verification. The retention clean-up and the WhatsApp 24-hour removal have not been observed live. |
| HSLSA guide, page 126 | PDF downloaded and read (15 Dec; link re-checked 16 Dec): PDF page 126 (printed page 123) is the mutation (intkal) application with "Check List for Intkal"; page 127 is the Jamabandi/intkal copy request. File metadata: created 2015, modified 2017. |
| Mutation-status service | **Checked in team research** (reported by the team, 16 Dec 2026): a Haryana lookup; the page says displayed information is not a certified document for legal, judicial or official proceedings. Not rechecked from the cloud environment, which could not connect to revenueharyana.gov.in. |
| Certified-copy SOP | **Checked in team research**: describes obtaining certified Jamabandi, mutation, deed and Fard Badar copies; not an inheritance-application SOP. Not rechecked from the cloud environment (same reason). |

## Contact and team shown
- Team: **Team All Is Well** (supplied by the team). No member names are listed; none were supplied.
- Email: `grahmsathi@gmail.com`, supplied by the team on 16 Dec 2026 and kept exactly as typed.

## Integration checks (16 Dec 2026, branch `feat/about-page` merged with `staging` @ 73c06cc, offline fake server)
- `npm test -w apps/web`: 50 passed (7 in `About.test.tsx`). Typecheck, `check:repo` and `npm run build -w apps/web` pass.
- `scripts/e2e/a11y.mjs` (scans `/about`): every screen passes; `/about` has 0 findings.
- Rendered at 360, 390, 768 and 1440 px: no horizontal overflow, no clipped headings; "How it works" / "What we’ve tested" land below the sticky header; skip link and visible focus; reduced motion removes the card tilt; the floating Ask button does not cover footer links. Screenshots: `docs/evidence/about-page/`.

## Before each deploy
- If a release other than 73c06cc is deployed, update `RELEASE`, `FEATURES` and the tested counts in `about-data.ts` / `About.tsx`, and recheck every row above.
- A feature-by-feature live re-check of the deployed release is still pending; the page says "Partial" until then.
