# Where does `112//5/2` become `112/5/2`?

Checked 16 Dec 2026 on branch `eval/whatsapp-real-docs`. Reproduce with `node --import tsx apps/api/eval/trace-identifier.ts` (synthetic, no network). The test `eval.test.ts › identifier trace` runs the same steps.

## 1. The path a record number takes

| Stage | Code | Can it change the value? |
|---|---|---|
| Image → provider request | `src/ai/provider.ts` `OpenAIProvider.scan` (image as a base64 data URL, `detail: high`, prompt text) | No: the image bytes are sent unchanged |
| Prompt | `extract.ts` `buildWhatsAppScanPrompt` = shared scan prompt + rule 10 about `//` | Not a transform. Whether it changes the model's reading is **unmeasured** |
| Raw model response | `provider.ts:49-50` `OpenAIProvider.text` (joins `output_text` and trims the outer text) | No: only whitespace around the whole reply |
| Parsing | `src/ai/prompts.ts:104-107` `parseModelJson` (strips a code fence, then `JSON.parse`) | No: `JSON.parse` turns an escaped `\/` back into `/`; `//` stays `//` |
| Normalisation | `src/ai/prompts.ts:80-85` `normalizeDocumentScan` (`value.slice(0, 1000)`; empty or whitespace-only becomes null; a JSON number becomes null) | No slash, digit or zero changes. A number sent as a JSON number is dropped (its leading zeros are already lost) |
| Identifier clean-up (new) | `extract.ts` `cleanIdentifier`: removes whitespace at the very start and end only | Only outer whitespace; tested |
| Case state | `bot.ts` `applyScan`: copies the value; never overwrites a value the person typed or confirmed | No |
| Read-back and send | `bot.ts` `readBack`, then `cloud.ts:51-57` `clip()` (cuts only at 4096 characters), then `JSON.stringify` into the Cloud API body | No: a test checks the request body carries `112//5/2` byte for byte |
| Correction | `bot.ts` `parseCorrection`: kept exactly as typed; unclear input is asked about | No |
| Final checklist | `bot.ts` `basis()` | No |

No code in this path removes, adds or merges slashes. The only slash-related regex, in `parseOwners` (`bot.ts`), strips a trailing share such as `1/2` from **owner names**, never from record numbers.

## 2. Synthetic reproduction

| Stage | Case A: model reads `112//5/2` | Case B: model returns `112/5/2` |
|---|---|---|
| Paper | 112//5/2 | 112//5/2 |
| 1. raw model text | 112//5/2 | **112/5/2** ← changed here |
| 2. parseModelJson | 112//5/2 | 112/5/2 |
| 3. normalizeDocumentScan | 112//5/2 | 112/5/2 |
| 4. readWithProvider | 112//5/2 | 112/5/2 |
| 5. case after the photo | 112//5/2 | 112/5/2 |
| 6. read-back sent | 112//5/2 | 112/5/2 (flagged ⚠️) |
| 7. per-number check | 112//5/2 | 112/5/2 (the person is asked) |
| 8. after the person answers | 112//5/2 (confirmed) | 112//5/2 (typed by the person) |
| 9. final checklist | `112//5/2` — read from the photo, you checked it against the paper | `112//5/2` — you typed it (the photo was read as `112/5/2`) |

## 3. What is established and what is not

- **Established:** our application code preserves the value at every stage. It is tested with 11 formats: `112//5/2`, `112/5/2`, `0045`, `007//01`, `K-014`, `KH-022`, `45//12 मिन`, `१२३//४`, `12/1-2`, `33//7/1/2` and `5//7 min`. In the reproduction, the value changes only when the raw model text already holds the wrong value.
- **Not established:** the historical failure (12 Dec 2026, staging **web** scanner, 4 of 4 readings returned `112/5/2` at confidence 1.0) cannot be isolated with certainty. The provider is called with `store: false` and raw replies are not logged, so the raw text from those runs no longer exists. The web path (`ai/routes.ts` → Postgres → `Scan.tsx`) has no slash transform either, but it was not re-tested live here. The most likely cause is a model reading error. That is an inference, not a measurement.
- **Not claimed:** that the extra `//` prompt rule fixes anything. It has not been measured.

## 4. What changed so a reading error cannot slip through

- Every record number that was read is put to the person **one at a time** ("compare character by character … *1* = exactly the same, or type the correct number, *2* = I can't read it"), **whatever confidence the model reported**. A "1" on the general read-back no longer confirms record numbers.
- A bare value typed during that check is a correction to that number. Ambiguous input changes nothing and repeats the question.
- What the AI read is kept separately from the current value (`Session.readings`), so the checklist can say "you typed it (the photo was read as `112/5/2`)".
- A later reading, a re-delivered webhook or the same photo again cannot overwrite a typed value. A disagreeing record is shown side by side and changes nothing.

## 5. Measuring the reading itself

The evaluation runner reports `"//" read as "/"`, character errors and "wrong and shown without ⚠️" per record number, once permitted real documents exist. An optional, evaluation-only experiment (`--second-read`) asks the model a second time for the record numbers only, spelled character by character. It reports agreement and which reading was right. Disagreements are never resolved by code. It doubles the AI calls, and nothing may be claimed about it until a real run measures it.
