# What we can and cannot say about the WhatsApp journey

Use this before any pitch, form or conversation with a mentor, judge, office or family. If a claim is not in the "can say" rows, don't make it.

Evidence types:
- **Live**: real staging service, real phone, real AI.
- **Mocked test**: automated, fake AI responses.
- **Synthetic**: invented documents.
- **Real-doc eval**: the evaluation in this folder run on permitted real documents. None exists yet.

| Claim | Can we say it? | Evidence | What would change it |
|---|---|---|---|
| The bot reads a Jamabandi photo and reads back owner, share, village, tehsil, khewat, khatauni, khasra, area and year | **Yes**, as a description of what it does | Live (12 Dec, synthetic page); mocked tests | — |
| The bot reads land records **accurately** / "X% accurate" | **No** | None. One live observation shows a confident error (`112//5/2` → `112/5/2`, 4 of 4) | A real-document run with reviewed ground truth, quoted per field with sample size |
| AI confidence tells us whether a value is right | **No.** It is contradicted | Live: wrong at confidence 1.0 | — |
| Every record number that was read is put to the person to check, one at a time, whatever the AI's confidence | **Yes, in tests.** Not yet live | Mocked tests (branch not deployed) | Live check |
| Our code never changes a record number's characters | **Yes, for the stages and formats tested** | Stage-by-stage tests with 11 formats; [IDENTIFIER_TRACE.md](IDENTIFIER_TRACE.md) | — |
| The `112//5/2` → `112/5/2` failure was caused by the AI | **Likely, not proven.** The raw replies from 12 Dec were not kept | Code trace and synthetic reproduction | A real run showing the raw reply |
| A re-read or prompt change fixes slash loss | **No.** Not measured | — | A `--second-read` or prompt comparison on real documents |
| The person can correct record numbers, owner name, area, village, tehsil and share by typing, in Hindi or English | **Yes, in tests.** Not yet live | Mocked tests (branch not deployed) | Deploy, then a live phone check |
| Unclear corrections are asked about, never guessed | **Yes, in tests** | Mocked tests | Live check |
| A correction is kept: a repeated photo, a later photo or confirming cannot overwrite it | **Yes, in tests** | Mocked tests; replay of synthetic readings | Replay of real readings (`eval:journey`) |
| Conflicting papers are reported, and the case is not changed | **Yes, in tests** | Mocked tests | Live check |
| The final checklist shows what it is based on, including corrections, and says none of it was checked against the official record | **Yes, in tests** | Mocked tests | Live check |
| Typed or confirmed values are **verified** | **No.** They are "confirmed by the person", nothing more | — | Never. Only the official record or office can verify |
| The checklist never states ownership, heirship, a completed mutation or eligibility | **Yes, for the scenarios tested** | Mocked tests check a list of forbidden phrasings in English and Hindi | More scenarios, and expert review |
| The next steps (office, documents, order) are **correct** for Haryana | **No.** Not reviewed | — | A qualified local review (CHECKLIST_REVIEW_PACK.md), per district |
| The bot tells you **who the legal heirs are**, or that a mutation is complete | **No, and it must never** | Design rule; forbidden-phrase checks | — |
| The inheritance checklist separates the Haryana published guide, preparation advice and what to confirm with the office | **Yes, in tests.** Wording is a design preview, not legally approved | [INHERITANCE_SOURCES.md](INHERITANCE_SOURCES.md); `whatsapp-inheritance.test.ts` | Expert review |
| The bot calculates inheritance shares | **Only a conditional illustration**, for one narrow stated case (male Hindu intestate after 9 Sep 2005, separate interest, complete simple Class I family), never stored, recomputed or withdrawn when answers change | `hsa-illustration.test.ts`, `whatsapp-inheritance.test.ts` | — |
| The share illustration is a legal entitlement | **No** | — | Never |
| It works on handwriting, faint, blurred, glare or damaged pages | **No.** Unmeasured | — | Results by image-quality tag from a real run |
| Areas in kanal / marla are compared or converted | **No, deliberately.** They are shown exactly as written and never compared | Scenarios C9, C11 | — |
| The bot refuses unreadable photos | **Partly.** It refuses when the AI says unreadable or reads fewer than two key fields; whether this matches people's judgement is unmeasured | Mocked tests | The readability table from a real run |
| Data is deleted on request and after about 24 hours | **Yes, for Gram Saathi's server** (memory only). WhatsApp (Meta) and the AI provider keep data under their own terms | Code, mocked tests; delete confirmed live on 12 Dec | Provider terms review (DATA_GOVERNANCE.md §2 Q5) |
| Ready for real families / a pilot | **No** | — | Real-doc eval results, expert review, legal and privacy review (#67), live retest |
| We have a repeatable way to measure reading, correction and checklist quality | **Yes** | This folder; CI runs it on synthetic data | — |

Suggested wording for now: *"Families send a photo on WhatsApp; the bot reads it back, flags record numbers to check character by character, lets them correct anything, and gives a next-step checklist that shows what it is based on. We have built a repeatable evaluation and are collecting permitted real documents. We have not yet measured accuracy on real documents, and the checklist advice has not yet been reviewed by a revenue expert."*
