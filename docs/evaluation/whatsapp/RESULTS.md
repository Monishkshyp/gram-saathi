# WhatsApp evaluation: baseline report

This report is filled in only with results that were actually obtained. Empty sections stay empty until a real run produces numbers.

| | |
|---|---|
| Last updated | 16 Dec 2026 |
| Branch / commit | `eval/whatsapp-real-docs` (see the pull request for the commit) |
| Prompt version | `wa-scan-ad4f1889563e` (Haryana, WhatsApp) |
| Model | `OPENAI_MODEL` on Render, not yet recorded by a run |

## 1. Reading accuracy on real documents

**Not run.** No real documents have been collected, permission and AI-processing use are not established (see [DATA_GOVERNANCE.md](DATA_GOVERNANCE.md)), and no real-provider run has been made.

When a run exists, copy its `summary.md` (no document values) below, with its run ID, and keep these sections:

| Section | Source |
|---|---|
| Record numbers: exact match per field, character errors, `//`→`/` count, wrong shown without ⚠️, pending second review | `summary.md` |
| Every field: exact and normalised match, missed, misread, invented, abstained or guessed on unreadable / ambiguous | `summary.md` |
| Owner names in the original script | `summary.md` |
| Readability: accepted versus refused, compared with reviewers | `summary.md` |
| By image-quality tag | `summary.md` |
| Latency, tokens, cost (with price source and date) | `summary.md` |
| Correction-journey replay on the real readings | `journey.md` (pass/fail only) |

Rules for quoting any number: give the count and denominator, the split (dev or held-out), the model and the prompt version, and the sample label printed next to it. Never quote one "accuracy" figure on its own.

### Known before any evaluation (live observation, not a measurement)

On 12 Dec 2026 the staging scanner, which uses the same prompt family, read a **synthetic** Jamabandi with khasra `112//5/2` four times. It returned `112/5/2` every time, at confidence 1.0. This shows the failure exists. It does not tell us how often it happens on real documents.

## 2. Correction journey

| Evidence | Result |
|---|---|
| Automated tests on synthetic readings (`whatsapp-journey.test.ts`) | 29 of 29 pass (record numbers stage by stage, per-number check, corrections at every stage, in-flight readings, webhook re-delivery, new/delete, 11 checklist scenarios, replays) |
| Replay of the 5 accepted synthetic readings with ground-truth corrections (`eval:journey`) | 39 of 39 checks pass |
| The 8 checklist scenarios run against the bot **before** this work | 13 checks failed (ambiguous corrections stored, no name or area correction, conflicting record not reported, unread record numbers not mentioned, corrections missing from the result). All 13 pass now. |
| Real readings | **Not run** |
| Real people using the correction step | **Not run.** Nobody has yet watched a real user find and fix a wrong number. |

## 3. Next-step checklist

| Evidence | Result |
|---|---|
| Software consistency, 11 synthetic scenarios (`checklist.ts`) | All checks pass |
| Domain correctness (qualified local reviewer) | **Not reviewed.** Review pack ready: [CHECKLIST_REVIEW_PACK.md](CHECKLIST_REVIEW_PACK.md) |

## 4. Tool check on the synthetic fixture (not accuracy)

`npm run eval:demo` runs the scorer on 8 invented pages with **hand-written** mock responses that contain planted mistakes. It shows that the tools detect each kind of mistake. It says nothing about the AI.

| Planted in the mock response | Reported by the scorer |
|---|---|
| `112//5/2` returned as `112/5/2` at confidence 1.0 | Yes: "`//` collapsed to `/`", severity 2 (the bot does show ⚠️ for it) |
| khewat `77` returned as `71` at 0.95 (no slash, so no ⚠️) | Yes: severity 1, "shown WITHOUT the ⚠️ check mark" |
| A name given for an illegible handwritten owner | Yes: "value given for an unreadable field", severity 1 |
| One of two defensible khatauni readings picked at 0.95 | Yes: "one reading chosen for an ambiguous field" |
| A remark (रहन बैंक, i.e. a mortgage) invented where the column is empty | Yes: "value invented", severity 1 |
| A blurred page reported unreadable | Yes: counted as correctly refused |
| A provider timeout | Yes: listed as a failed page, kept out of field denominators |
| Record numbers with no agreed second review | Yes: not scored, counted as pending |
| A death certificate | Yes: recognised as another paper, not counted as a wrong land record |
