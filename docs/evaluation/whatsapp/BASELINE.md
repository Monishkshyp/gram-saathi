# Baseline: how the WhatsApp bot reads, checks and answers (16 Dec 2026)

> **Updated later on 16 Dec:** every record number is now checked by the person one by one, whatever the AI's confidence; what the AI read is kept apart from the current value; areas in kanal / marla or with no unit are never compared; the two checklist statements were reworded ([CHECKLIST_STATEMENTS.md](CHECKLIST_STATEMENTS.md)). The identifier trace is in [IDENTIFIER_TRACE.md](IDENTIFIER_TRACE.md). The tables below describe the state when this work started, with the first round of fixes.

Inspected on branch `eval/whatsapp-real-docs`, which starts from `staging` at `59029ff`. Staging's commits after the 12 Dec release changed only the web app; the WhatsApp code was the same as the release.

Evidence labels used below:
- **Live**: seen on the real staging service with a real phone and the real AI.
- **Mocked test**: an automated test with a fake AI response.
- **Code**: read in the source, not run.
- **Unverified**: nobody has checked it.

## 1. Reading a document

| Part | What it does | Where |
|---|---|---|
| Prompt | The shared web-app scan prompt (`buildDocumentScanPrompt('HR')`: copy characters exactly, null when unsure, never guess, the document is untrusted data), plus a WhatsApp-only rule 10 about `//` versus `/`. The state is always `HR` because a new WhatsApp case defaults to Haryana. | `src/ai/prompts.ts`, `src/modules/whatsapp/extract.ts` |
| Prompt version | `wa-scan-ad4f1889563e` (SHA-256 of the exact prompt text for HR). Changes whenever the prompt changes. | `whatsappPromptVersion()` |
| Model | OpenAI Responses API, model from `OPENAI_MODEL` (no default; the value on Render was not inspected in this work). Image sent at `detail: high`, `max_output_tokens: 3000`, 90-second timeout, `store: false`. Gemini is an optional alternative at temperature 0.1. | `src/ai/provider.ts` |
| Parsing | Model text → JSON (code fences stripped) → `normalizeDocumentScan`: unknown kinds become `other`; 13 fields, each with a value (string or null) and a confidence clamped to 0–1; missing confidence becomes 0.5; values are not trimmed or otherwise changed. | `src/ai/prompts.ts` |
| Readability | The bot refuses a reading ("send again") when the model says `readable: false`, or when it is a land record with fewer than two of owner, khewat, khasra and area. **Readability is the model's own judgement**; it has not been compared with human judgement. | `acceptedByBot()` in `extract.ts`, same rule as `bot.ts` |
| Not-present versus unreadable | The model returns null for both "not on the page" and "can't read it". The bot cannot tell them apart. The new ground truth can, so the evaluation measures both. | Code |
| Limits | 8 readings per chat, a global daily scan limit (`AI_GLOBAL_SCAN_DAILY_LIMIT`, default 100), 20 messages a minute per sender, 10 MB per file, JPEG/PNG/WebP/PDF only. | `routes.ts` |

**What is known about accuracy.** Only one thing, and it came from a live test (live, 12 Dec 2026): khasra `112//5/2` was read as `112/5/2` in 4 of 4 attempts, each at confidence 1.0, on synthetic documents. That is why model confidence is **not** used as an accuracy measure, and why every record number containing `/` is always flagged ⚠️. Whether the extra `//` rule changes the model's reading is **unverified**. Nothing else about reading accuracy has been measured on real documents. (22 Dec 2026: the team has since tried one real Haryana Jamabandi from a team member's family, used with the family's agreement; every field matched the paper. One informal check, not a measurement.)

## 2. Checking and correcting

| Behaviour | Before this work | Now | Evidence |
|---|---|---|---|
| Read-back | Showed the **new photo's** values, even where the person had already typed a correction. | Shows what the **case** holds: typed values marked ✏️, and a note where this photo shows something different. | Mocked test |
| Record numbers | Monospace; ⚠️ if confidence < 0.9 or the value contains `/`. | Same; a record number that was **not read** is named ("— not read ⚠️ type it if you can see it") instead of being left out silently. | Mocked test |
| Correcting khewat / khatauni / khasra | `khasra 112//5/2`, kept exactly as typed, only while on the read-back question. | Same, and also possible during the later questions and after the result (the result is then refreshed). | Mocked test |
| Correcting owner, area, village, tehsil, share | **Not possible**: replied "Please type 1 or 2". The only option was a new photo. | `owner …`, `area 15 kanal 4 marla`, `village …` and so on, in English or Hindi. Owner names can be changed only before the owner questions; after that the bot asks the person to start again. | Mocked test |
| Unclear corrections | `khasra 112/5/2 or 112//5/2` was **stored as the khasra**, words and all. A bare `112//5/2` got "type 1 or 2". | Two readings, a trailing `?`, two numbers, a bare number, or a field word with no value → the bot asks, and nothing changes. | Mocked test |
| Correction to a correction | Last one wins (worked). | Last one wins; every change is kept as a list (from → to) and shown in the result. | Mocked test |
| Same photo again | Recognised by SHA-256; nothing changes (worked). | Unchanged. | Mocked test; the website flow was confirmed live by the team on 12 Dec |
| Different photo of the same page during the read-back | Typed values kept, but the read-back hid that. | Typed values kept, and the difference is shown. | Mocked test |
| Another record **after** the result | The questions **restarted** (owners reset), and the new record's different values were shown as if they were the case. The case silently kept the old confirmed values. | Never restarts or overwrites. If the new record disagrees with what was confirmed or typed, the bot shows both values, changes nothing, and suggests *new* (different land) or asking the patwari (same land). If it agrees, it is added as a supporting paper. | Mocked test |
| "Confirmed" versus "verified" | Values became `confirmed` when the person typed 1. Nothing distinguished typed values in the answer. | The result lists every value with how it got there: "you typed it", "read from the photo, you confirmed it", "not read". It says none of it was checked against the official record. Nothing is ever called verified. | Mocked test |

## 3. Session behaviour

- Kept in memory only, keyed by a keyed hash of the sender, and cleared 24 hours after the last message (swept every 10 minutes), on `delete`, on declining, and on a restart (code, mocked test). Corrections and conflicts are part of the session, so they are cleared the same way (mocked test).
- `new` starts a clean case in the same language (mocked test).
- A server restart loses every chat. This is acceptable for a pilot only if users are told; the welcome text says data is "kept only for this chat" (code).

## 4. The next-step checklist

- It is built from the shared domain rules (`detectIssues`, `buildRoadmap` in `packages/domain`), the same as the website, plus the WhatsApp text in `bot.ts`.
- **Added in this work:**
  - conflicting papers;
  - khewat or khasra not read;
  - "no family members were listed" when an owner has died and the family answer was `0`;
  - the "This list is based on" block, with each value's source and the list of corrections.
- **Already there:** the "What I checked / could not check" scope and the "guidance, not a legal decision; the patwari / tehsil decides" line.
- **Domain correctness is unverified.** The offices, documents and order of steps have not been reviewed by anyone qualified. Points a reviewer should look at (recorded in FAILURES.md):
  - The no-problem path says "Get a certified copy of the updated record" even when nothing was updated.
  - "Deceased owner still on the record" does not ask whether an inheritance mutation is already pending (for example a red-ink remark).
  - The area check only understands hectares, acres and square metres, so it never fires for kanal or marla.

## 5. What was tested before this work, and what is new

- **Before:**
  - `whatsapp.test.ts` had 22 tests, all with mocked AI responses: parsing, the whole Hindi journey, a blurred photo, the per-chat limit, delete, `//` display, per-owner questions, scope text, same-photo handling, webhook security and cleanup.
  - Live checks on 12 Dec: record numbers, two owners, Hindi flow, delete, and same-file detection.
- **New:**
  - `whatsapp-journey.test.ts`: 19 tests covering the correction cases, the 8 checklist scenarios and replays of the synthetic readings.
  - `eval.test.ts`: 15 tests covering the scorer, the guards and the runner.
  - The 8 checklist scenarios were also run against the **old** bot. 13 checks failed there, on exactly the problems listed in §2 and §4, which shows the tests detect them.
- **Not tested at all:**
  - reading accuracy on real documents;
  - real-world image quality;
  - whether people understand the read-back and can actually find and fix a wrong number;
  - the advice's legal or administrative correctness;
  - the new behaviour live on WhatsApp (this branch is not deployed).
