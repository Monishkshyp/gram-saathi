# Observed failures, most serious first

Every entry says how it was observed. Nothing here comes from real-document evaluation, because none has been run yet. Live entries come from the 12 Dec 2026 phone and website tests, which used synthetic documents.

Status: **Fixed** (on branch `eval/whatsapp-real-docs`, not yet deployed or retested live), **Open**, or **Needs review** (a qualified person must decide).

| # | Severity | Failure | How observed | Status |
|---|---|---|---|---|
| 1 | High | **Record numbers lose characters at full confidence**: `112//5/2` read as `112/5/2`, 4 of 4 times, confidence 1.0. | Live, staging, 12 Dec (synthetic page) | **Open** (a reading problem). Mitigated: every number containing `/` is always shown with ⚠️ and can be corrected. How often this happens on real pages is unknown until the evaluation runs. |
| 2 | High | **A wrong record number with no slash is shown without any warning** when the model is confident (e.g. `77` → `71` at 0.95). | Code (the ⚠️ rule is "contains `/` or confidence < 0.9"); shown with a synthetic mock | **Open.** The evaluation's "wrong and shown without ⚠️" column will measure it. Options once real data exists: flag every record number, or show the photo crop beside it. |
| 3 | High | **An ambiguous correction was stored as the value**: `khasra 112/5/2 or 112//5/2` became the khasra, words and all. | Probe of the bot | **Fixed.** Asks the person to type the one value they can see. Test: "ambiguous corrections are asked about and change nothing". |
| 4 | High | **A later record that disagrees was silently ignored**, and its values were shown as if they were the case. After the result, it also restarted the owner questions. | Probe | **Fixed.** Shows both values, changes nothing, does not restart, suggests *new* or asking the patwari. Test plus scenario C4. |
| 5 | High | **Unread khewat or khasra gave "I did not find a problem"**, and the read-back left the missing numbers out. | Probe | **Fixed.** Named in the read-back and the result, with "type it or ask the patwari". Scenario C5. |
| 6 | Medium | **Owner names and area could not be corrected**: the only option was a new photo. | Probe | **Fixed.** `owner …`, `area …`, `village …` and so on. Owner names are locked after the owner questions, with a clear message. |
| 7 | Medium | **The read-back after a second photo showed the photo's values, not the case's** (e.g. `112/5/2` while the case held the typed `112//5/2`). | Probe | **Fixed.** Shows the case with ✏️ on typed values and lists the differences. |
| 8 | Medium | **Corrections did not appear in the final checklist**, and nothing showed which values were typed, confirmed or not read. | Probe | **Fixed.** "This list is based on" block, with the source of each value and the list of corrections. |
| 9 | Medium | **Deceased owner with no family listed** (answer `0`) gave no warning that every heir is needed. | Probe | **Fixed.** Scenario C3. |
| 10 | Medium | **Not-on-the-page and can't-read are the same null**, so the bot cannot tell "this page has no remark" from "the remark is unreadable". | Code (`normalizeDocumentScan`) | **Open.** Measured by the evaluation (invented / abstained / guessed). A prompt or schema change should wait for real data. |
| 11 | Medium | **Readability is only the model's own judgement**: it has not been compared with people. | Code | **Open.** Measured by the readability table. |
| 12 | Medium | **Mixed-up pages are not detected**: a photo with two records is read as one ("extract only the primary"). | Code (prompt rule 6) | **Open.** Include such pages in the dataset. |
| 13 | Low | **The area check never works for Haryana units**: kanal and marla are not converted, so "area differs between documents" never fires. | Code (`toHectares`) | **Open.** Pending domain review; out of scope for this task. |
| 14 | Needs review | "Get a certified copy of the **updated** record" is the next step even when nothing needed updating. | Probe, scenario C1 | **Needs review** (expert template Q1). |
| 15 | Needs review | "Deceased owner still on the record → inheritance mutation needed" does not ask whether one is already pending (red-ink remark). | Code, scenario C2 | **Needs review** (expert template Q2). |
| 16 | Low | A death certificate sent before the land record marks the owner deceased before any owner is known. | Code (`applyScan`) | **Open**, untested. |
| 17 | Low | Chats live in memory, so a server restart or redeploy loses every conversation mid-flow. | Code | **Open.** Accepted for the demo; users are told data is kept only for this chat. |

## How new failures are added

- From a real run: copy the failure **type** and counts from `report.md` (never the values) into a new row, with the run ID.
- From the expert review: one row per "no" or "partly", with the reviewer's source.
- A fix is marked Fixed only with a regression test. It is marked "Fixed and verified" only after a rerun on the **dev** split shows the change, and a single logged held-out run confirms it.
