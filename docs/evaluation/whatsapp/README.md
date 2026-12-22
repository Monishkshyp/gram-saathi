# WhatsApp bot evaluation: reading, correcting, next steps

This folder holds the evaluation setup for the three things the mentor asked us to make reliable in the WhatsApp journey:

1. **Reading** a land document (Haryana Jamabandi first).
2. **Letting the person check and correct** what was read.
3. **Giving a next-step checklist** that fits what the person confirmed.

**Status on 16 Dec 2026:** the tools, tests and documents are built and run on **synthetic** examples only. **No real document has been evaluated yet.** Nothing here supports a claim about real-world accuracy.

**Update, 22 Dec 2026:** on 19–20 Dec 2026 the team tried one real Haryana Jamabandi from a team member's family, used with the family's agreement, on the website and on WhatsApp (staging). Every field the AI read matched the paper when the team compared them. This was an informal team check, not a run of this evaluation: no annotation, no second reviewer, and the record is not in the dataset or the repository. It is a first real-world signal, not an accuracy figure. What is needed next is listed in [What we need from you](#what-we-need-from-you).

| File | What it is |
|---|---|
| [BASELINE.md](BASELINE.md) | How the bot reads, checks and answers today: what works, what is tested, what is unverified, and what this work fixed |
| [DATA_GOVERNANCE.md](DATA_GOVERNANCE.md) | Permission, storage, AI-provider use, retention and deletion rules for real documents. Read before collecting anything |
| [ANNOTATION_GUIDE.md](ANNOTATION_GUIDE.md) | How reviewers record the ground truth for each document |
| [EXPERT_REVIEW_TEMPLATE.md](EXPERT_REVIEW_TEMPLATE.md) | How a qualified local reviewer judges the checklist advice |
| [CHECKLIST_REVIEW_PACK.md](CHECKLIST_REVIEW_PACK.md) | The bot's actual answers for 8 synthetic situations, ready for that reviewer (generated) |
| [RESULTS.md](RESULTS.md) | Baseline report. Real-document sections are empty until a real run happens |
| [FAILURES.md](FAILURES.md) | Observed failures, most serious first, with their evidence and status |
| [CLAIMS.md](CLAIMS.md) | What we can and cannot say, and the evidence for each |
| [IDENTIFIER_TRACE.md](IDENTIFIER_TRACE.md) | Where `112//5/2` could become `112/5/2`: stage-by-stage trace, what is established and what is not |
| [INHERITANCE_SOURCES.md](INHERITANCE_SOURCES.md) | The inheritance checklist and conditional share illustration: sources read, what is shown, what is calculated and what is not |
| [CHECKLIST_STATEMENTS.md](CHECKLIST_STATEMENTS.md) | The two checklist statements that needed review: before/after, triggers, sources |

## How the pieces fit

```
eval-private/whatsapp-jamabandi/        ← git-ignored; real data lives ONLY here (or outside the repository)
  manifest.json                          anonymous IDs, image quality, permission status (no names or record numbers)
  documents/HR-JB-0001.jpg               the photos, renamed to their anonymous ID
  annotations/HR-JB-0001.json            ground truth written by reviewers
  runs/<run_id>/                         results: run.json, predictions.jsonl, scores.json, summary.md, report.md, journey.md

test-fixtures/synthetic/eval-jamabandi/  ← committed; 8 invented, stamped pages in the same format, plus hand-written mock responses
apps/api/eval/                           ← the tools: schema.ts, score.ts, run.ts, journey.ts, checklist.ts, tools.ts, report.ts
apps/api/test/eval.test.ts               ← scorer, guards and runner tests (CI)
apps/api/test/whatsapp-journey.test.ts   ← correction journey and checklist tests (CI)
```

The evaluation reads documents with `readWithProvider()` in `apps/api/src/modules/whatsapp/extract.ts`, which is **the same function the bot uses** (same prompt, provider call and parsing). Every run records the prompt version, so a result is always tied to the exact prompt that produced it.

## Commands

Run all of these from the repository root.

### Safe anywhere (no AI calls, no real data)

```bash
npm run eval:demo                      # mock run on the synthetic fixture → eval-private/synthetic-demo/
npm run eval:validate -- --dataset test-fixtures/synthetic/eval-jamabandi
npm run eval:journey -- --dataset test-fixtures/synthetic/eval-jamabandi --run eval-private/synthetic-demo
npm run eval:checklist-pack            # regenerates CHECKLIST_REVIEW_PACK.md from the current bot
node --import tsx apps/api/eval/trace-identifier.ts   # follows one khasra value through every stage (IDENTIFIER_TRACE.md)
npm test -w apps/api                   # includes eval.test.ts and whatsapp-journey.test.ts
```

### Preparing the private set (no AI calls)

```bash
npm run eval:init                      # creates eval-private/whatsapp-jamabandi/ (git-ignored, owner-only permissions)
# copy each permitted photo to documents/HR-JB-0001.jpg …, add a manifest entry (template: apps/api/eval/templates/)
npm run eval:hash                      # fills in sha256 for every listed file
npm run eval:split                     # assigns dev / held-out by PAPER (all photos of one paper together; about 30% of papers held out)
npm run eval:validate                  # checks the manifest, annotations, permissions and second reviews
```

### A real run (only after DATA_GOVERNANCE.md is satisfied)

```bash
GS_EVAL_ALLOW_REAL=yes npm run eval:extract -- \
  --dataset eval-private/whatsapp-jamabandi --split dev --mode real --limit 10 --yes \
  --price-in-per-1m <USD> --price-out-per-1m <USD> --price-source "<provider price page, date checked>"
npm run eval:journey -- --dataset eval-private/whatsapp-jamabandi --run eval-private/whatsapp-jamabandi/runs/<run_id>
```

It uses the same `AI_PROVIDER`, `OPENAI_API_KEY` and `OPENAI_MODEL` settings as the bot (from `.env`). It **refuses to start** unless all of these hold:

- `GS_EVAL_ALLOW_REAL=yes` is set for that one command, and it is not running in CI;
- `--limit` is between 1 and 100, and `--yes` is given after reading the printed plan;
- `data_use.status` is `approved`, `ai_provider_processing_approved` is `true`, and `approved_provider` matches the provider configured;
- the retention date has not passed.

Documents whose own permission is not `granted`, or does not cover AI processing, are skipped and listed. Results can only be written to a git-ignored folder or a folder outside the repository. Raw model text is not kept unless `--keep-raw` is given.

**Optional experiment:** `--second-read` adds a second, record-numbers-only reading of each page (spelled character by character) and reports agreement and which reading was right. It doubles AI calls, is evaluation-only, and nothing may be claimed about it without a real run.

**Held-out set:** use `--split dev` while changing prompts or code. Run `--split heldout` only to measure a finished change. It needs `--heldout-reason "…"`, which is logged in `heldout-log.jsonl`, so repeated peeking is visible.

## What a run reports

- **Exact match per field**, always with its count, denominator, 95% interval and a sample-size label ("too few to estimate" under 10, "very small sample" under 30).
- A separate **normalised** match that only ignores letter case, extra spaces and Unicode form. It never ignores slashes, dashes, dots or digits, so `112/5/2` never counts as `112//5/2`.
- **Record numbers** (khewat, khatauni, khasra): exact match, character errors (substitutions, extra and missing characters), how often `//` became `/`, and how often a wrong number was shown **without** the ⚠️ "please check" mark. These are scored only after a second reviewer agrees on the ground truth.
- **Owner names** found exactly as written, names output that are not on the page, and whether the original script was kept.
- **Missed** readable values, **invented** values (not on the page), and **guessed** values for fields reviewers marked unreadable or ambiguous.
- **Readability decisions**: pages reviewers could not read but the bot accepted, and readable pages it refused.
- Results **by image-quality tag**, **latency**, and **token usage and cost** when the provider reports usage and prices are given.

There is deliberately **no single headline accuracy number**. "All record numbers on the page exactly right" is reported per page, because one wrong character points at different land.

`summary.md` contains no document values and can be shared once a real run has been reviewed. `report.md` adds a failure list with the values read and expected. It is private and must stay in `eval-private/`.

## The journey and checklist checks

- `whatsapp-journey.test.ts` drives the real bot through these cases: accepting a reading; correcting names, area and record numbers; several corrections and a correction to a correction; unclear corrections (two readings, a bare number) that must be asked about; the same photo after a correction; a different, conflicting record; carrying on to the result; starting a new case; and deleting.
- `eval:journey` replays every accepted real reading from a private run through the bot, typing the ground-truth value wherever the reading differed. It checks that each correction lands on the right field, stays there, appears in the final checklist marked "you typed it", and that sending the same photo again changes nothing.
- `checklist.ts` has 8 scenarios: a straightforward record, a deceased owner, missing family information, conflicting documents, unreadable record numbers, corrections, two owners, and Hindi. CI checks **software consistency** only. Whether the advice is **right** is a separate question for a qualified reviewer, using CHECKLIST_REVIEW_PACK.md.

## What we need from you

1. **Permission and a decision on AI processing.** Answer the questions in [DATA_GOVERNANCE.md §2](DATA_GOVERNANCE.md#2-before-the-first-document-questions-that-need-written-answers). Before any real run we need, in writing: who gives permission and how it is recorded, whether documents may be sent to OpenAI, and what that costs.
2. **50–100 real Haryana Jamabandi photos**, collected with that permission. Aim to cover the image-quality mix in [ANNOTATION_GUIDE.md §1](ANNOTATION_GUIDE.md#1-what-to-collect): at least 10 clear photos, and at least 5 each of faint print, handwriting, blur, glare, cropped and damaged.
3. **Two reviewers** for ground truth. The second checks every khewat, khatauni and khasra independently. This can be team members trained with the guide.
4. **The model in use.** Confirm the `OPENAI_MODEL` value set on Render, and its current price per million input and output tokens, with the date you checked.
5. **One qualified local reviewer** for the checklist advice: a patwari, retired revenue official, or a lawyer who handles mutations in Haryana. They fill in CHECKLIST_REVIEW_PACK.md.

Until then, the honest statement is: *"We have built and tested the evaluation and tried one real record, which was read correctly; we have not yet measured accuracy on real documents."*
