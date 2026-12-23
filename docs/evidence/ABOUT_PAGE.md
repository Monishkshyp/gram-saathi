# About page (/about): evidence for every status

The About page (`apps/web/src/components/site/About.tsx`, facts in `about-data.ts`) was reviewed as a standalone preview first (branch `claude/happy-ride-hgrvwp`, `docs/previews/about-gram-saathi/`). This file records where each status on the page comes from. **The page itself adds no features**, so its statuses describe the release below, not the commit that adds this page.

## Release the statuses describe
**`staging` @ 98fc3ed**, checked 16 Dec 2026 (earlier versions of this page described 59029ff, then 73c06cc):
- Render deploy record for the `gram-saathi-staging` service: deploy `dep-dch92cek1f9s73bmo8u0`, commit 98fc3ed, status `live`, finished 16 Dec 2026 13:26 UTC. `render.yaml` defines one web service that builds and serves both the web app and the API, so this confirms both.
- The served web assets (`index-By4JkRRq.js`, `index-D5T-UX-l.css`) match a local rebuild of 98fc3ed (checked 14:4x UTC).
- 98fc3ed contains PRs #97–#99 (via 73c06cc), #100 (this About page, 0f5a9d9) and #101 (WhatsApp chats kept encrypted in the database so they survive a restart). The website share example was checked live (below). **The WhatsApp features have not been checked live**; the page says so. PR #96 (claim wording) is open and not deployed. **If anything else is deployed before publication, redo every check below and update the page.**

## Live check of the website share example (16 Dec 2026, staging @ 98fc3ed)
Run with a headless browser against https://gram-saathi-staging.onrender.com, 14:44–14:45 UTC (an identical run earlier the same day, on the previous deploy, gave the same results; the share code did not change between them). Guest mode ("Sample data · not saved"): no account, and the browser sent no write requests to the server apart from the sign-in token refresh. No page errors. Sample family: Aarav Kumar (died 4 Jan 2025, share of the khewat ½ from the checked record), wife Meera, son Rohan, daughter Sia; the sample already answers man / no will / own land.

| Scenario | Live result |
|---|---|
| 1. Act, mother and family-completeness not answered | No numbers; three reasons, each "not known yet" |
| 2. Act applies, mother not alive, list complete | Conditional illustration: each ⅓ of his share = 1/6 of the khewat; "not a verified entitlement or mutation order" |
| 3. Land changed to ancestral | No numbers (s. 6(3), a limit of this tool); back to own land restores 2 |
| 4. A will | No numbers (s. 30) |
| 5. Deceased a woman | No numbers (ss. 15–16) |
| 6. Mother alive | Each ¼ of his share = 1/8 of the khewat, mother included |
| 7. Family list not complete | No numbers |
| 8. Act does not apply | No numbers |
| 9. Date of death changed to 1 Jun 2004 | No numbers; "That does not mean the heirs have no rights" |
| 10. A family member added | Family tree step locked until earlier steps were re-confirmed; then the "earlier answers were cleared" notice and no numbers |

Every no-numbers result showed "No numbers does not mean that anyone has no right to inherit"; no fraction appeared outside the result panel. The homepage sample showed the stated conditions, "¼ each of Ramesh's share, on paper, only if the conditions hold. Not a verified entitlement or mutation order", and the heirs'-list next step, with none of the removed claims ("consent affidavit", "tehsil decides", "quarter").

**WhatsApp, from the cloud environment:** only that the webhook is live (wrong verify token refused with 403, unsigned message refused with 401). No phone journey was run; signed test messages were not sent because the bot would reply to a real number.

## Team checks after the submission (added 22 Dec 2026, same release)
No code changed; the release is still the one above. These are **team-run** checks (status label *Team-confirmed*), not independent ones.
- **WhatsApp on a real phone, 16 Dec 2026 (after 98fc3ed went live), invented record:** hi, English, consent, photo, read-back, every record number (khewat 1 of 3, khatauni 2 of 3, khasra 3 of 3), owner passed away, family list, no will, Haryana checklist, `shares` (a complication was answered, so no numbers, labelled a limit of the tool), `delete`. Screen recording used in the demo video.
- **One real record, 19–20 Dec 2026: one real Haryana Jamabandi from a team member's family, used with the family's agreement, on the staging service. Website: AI reading and confirming every field, family details, record issues, checklist, record check. WhatsApp: the photo-to-checklist journey. Team-reported: every field the AI read matched the paper; none needed correcting. The Render request log shows WhatsApp webhook traffic on 20 Dec 2026 13:07–13:11 UTC and a case created on 19 Dec 2026 10:39 UTC (paths and times only; no content was read). The record is not stored in the repository, and no detail from it appears in these docs.

## Evidence behind the status labels
| Claim on the page | How it was checked |
|---|---|
| Deployed release = 98fc3ed (web and server) | See above. |
| WhatsApp connection | **Team-confirmed availability**: the team reported the number answering earlier on 16 Dec 2026, before 73c06cc and 98fc3ed went live. #101's changelog also records a team report from staging on 16 Dec (a reply after 17 minutes got the welcome again because the server had slept); #101 fixes this in tests, not yet checked live. That is not a full photo-to-checklist journey, and it was not independently checked from this environment. Marked Pending for this release. |
| 482 software tests passed, 0 failed | Local `npm test` on 98fc3ed, 16 Dec 2026: domain 164, API 268 passed and 6 skipped (need Postgres), web 50. |
| CI passed | GitHub Actions `CI` (`verify`): success on 98fc3ed (staging, 16 Dec 2026 13:33 UTC). |
| WhatsApp corrections, per-number check, checklist with sources | `docs/evaluation/whatsapp/CLAIMS.md`, `RESULTS.md`: 29 of 29 journey tests; `eval:journey` 39 of 39 checks on 5 synthetic readings; 11 synthetic checklist scenarios pass. Checklist wording not reviewed by a qualified local expert. |
| Website share example only for one narrow case | `docs/evaluation/WEB_SHARES.md`: 12 synthetic cases and a local browser walk-through; live check above. |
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

## Integration checks (16 Dec 2026, branch `docs/about-live-web-check` on `staging` @ 98fc3ed, offline fake server)
- `npm test -w apps/web`: 50 passed (7 in `About.test.tsx`). Typecheck, `check:repo` and `npm run build -w apps/web` pass.
- `scripts/e2e/a11y.mjs` (scans `/about`): every screen passes; `/about` has 0 findings.
- Rendered at 360, 390, 768 and 1440 px: no horizontal overflow, no clipped headings; "How it works" / "What we’ve tested" land below the sticky header; skip link and visible focus; reduced motion removes the card tilt; the floating Ask button does not cover footer links. Screenshots: `docs/evidence/about-page/`.

## Before each deploy
- If a release other than 98fc3ed is deployed, update `RELEASE`, `FEATURES` and the tested counts in `about-data.ts` / `About.tsx`, and recheck every row above.
- The WhatsApp live phone check is still pending; the page says "Partial" until then.
