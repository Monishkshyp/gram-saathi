# Real documents for evaluation: permission, storage, AI use, retention and deletion

Land records name real people and their land, and are often linked to family disputes, inheritance and debt. A leaked or misused record can hurt a family. These rules apply to every real document used to evaluate Gram Saathi. They are a working process for a student team, **not legal advice**. The project has had no legal or privacy review (issue #67). Treat §2 as open until someone qualified has looked at it.

## 1. The short version

- No document is collected until §2 has written answers and MK has approved them.
- Each document comes with **permission from the person it belongs to**, recorded in a private permission log (never in Git).
- Documents and annotations live only in `eval-private/` on the collecting team member's own computer. That folder is git-ignored, and the repository check refuses it even if someone force-adds it. Nothing goes into Git, CI, chat apps, slides, issue trackers or shared drives.
- **No real document is sent to an AI service** until sending it is approved: `data_use.ai_provider_processing_approved = true` for one named provider. The runner enforces this, and per-document permission must also allow it.
- Every document is deleted on its retention date, or earlier if the person withdraws.

## 2. Before the first document: questions that need written answers

Record the answers in the private folder (`eval-private/whatsapp-jamabandi/DATA_USE.md`), then set `data_use` in the manifest. Do not set `status: approved` until every answer is written down.

| # | Question | Why it matters | Answer |
|---|---|---|---|
| 1 | Whose documents are these, and who may give permission: the recorded owner, an heir, or the person holding the paper? | A Jamabandi names several co-owners; one person's agreement may not cover the others' details. | |
| 2 | How is permission given and recorded (signed form, thumbprint, recorded verbal consent with a witness)? In which language? | It must be provable later and understood at the time. | |
| 3 | Exactly what is permission given for: storing the photo, team members reading it, sending it to a named AI provider, keeping annotations, quoting aggregate numbers? | Each use needs to be covered. "Research" is too vague. | |
| 4 | Can a copy downloaded from the official Jamabandi portal be used instead of a photo of the family's paper? Does the portal's terms of use allow this? | Public availability does not by itself permit reuse. Portal copies also lack real photo problems (blur, glare). | |
| 5 | **AI provider processing:** which provider and model, which account (personal, team or organisation), and what the provider's current API data terms say about retention, training use and storage location. With `store: false` set, what is still retained, and for how long? | Sending a photo to an AI service is the riskiest step. It needs its own yes. | |
| 6 | **Cost:** price per million input and output tokens for the chosen model (checked on the provider's price page, with the date), the expected tokens per page, and a budget cap for the whole evaluation. | The runner reports token use; it cannot know prices. | |
| 7 | Who may see the documents and annotations (names), and on which devices? | Access must be as small as possible. | |
| 8 | How long are they kept (a date), and who deletes them? | Data kept "for now" tends to be kept forever. | |
| 9 | What happens if someone withdraws, or if a document or result leaks? | You need a plan before it happens. | |
| 10 | Are any documents from minors, from disputed land, or involved in a court case? | These need extra care or exclusion. | |

## 3. Collecting

- Collect only documents covered by §2. Take or receive the photo the way a family would send it on WhatsApp (phone camera, as-is); that is what we need to measure.
- Rename the file to the next anonymous ID (`HR-JB-0001.jpg`) at once. Keep no copy under its original name, on a phone's gallery, or in a chat thread. Delete the original from the device that took it once it is copied into `eval-private/`.
- Note the permission in the **private permission log** (outside Git): anonymous ID, date, who gave permission, what for, whether AI processing is allowed, and the withdrawal contact. Put only the log's reference (`P-0001`) in the manifest.
- **The manifest holds no personal details:** no names, villages, khewat, khasra, phone numbers or original file names. Notes describe the image ("glare on the lower half"), not the people.

## 4. Storing and access

- `eval-private/` stays on the collector's own computer, under a user account with a password and full-disk encryption switched on. `npm run eval:init` creates it readable only by its owner.
- Do not sync it to a cloud drive, copy it to a USB stick, or share it over chat. If two reviewers need the same documents, sit together. If that is impossible, agree a method in §2 first.
- Run outputs (`predictions.jsonl`, `scores.json`, `report.md`, `journey.md`, any `raw/` folder) contain values from the documents. They stay in `eval-private/`. Only `summary.md`, which holds aggregates and no values, may be copied into `docs/` after a team member has read it and confirmed it holds no document values.
- CI never sees real data. It runs on `test-fixtures/synthetic/eval-jamabandi` with mock responses, and the real-run guard refuses to run under CI.

## 5. Sending documents to an AI provider

Allowed only when all of these are true. The runner checks the first three.

1. `data_use.status` is `approved` and `ai_provider_processing_approved` is `true`, for exactly the provider configured.
2. The document's own `permission.status` is `granted` and `permission.ai_provider_allowed` is `true`.
3. The run has an explicit `--limit` (at most 100), `--yes`, and `GS_EVAL_ALLOW_REAL=yes` set for that one command.
4. The person running it has checked the budget in §2 Q6 against the token use of the previous runs.

Raw model replies are not saved unless `--keep-raw` is given. Use it only to investigate a specific failure, and delete the `raw/` folder afterwards.

## 6. Retention and deletion

- On the retention date, or when someone withdraws: delete the document, its annotation, every run folder that includes it, and its manifest entry. Then note the deletion (ID and date, nothing else) in the permission log.
- Withdrawal after an aggregate number has been reported: the number stays (it holds no personal data), but mark that later reruns will differ.
- At the end of the evaluation, delete all of `eval-private/whatsapp-jamabandi/` except the shareable summaries already copied into `docs/`.

## 7. If something goes wrong

If a real document, annotation or report reaches Git, a chat, a slide or a shared drive:
1. Remove it there at once. For Git, tell MK. History may need rewriting, which needs MK's approval.
2. Tell MK the same day.
3. Write down what was exposed, to whom, and for how long.
4. Contact the person whose document it was if §2 says to.

## 8. Synthetic data

Everything under `test-fixtures/synthetic/eval-jamabandi/` is invented and stamped "SYNTHETIC SAMPLE · नमूना", and is generated by `scripts/make-eval-fixtures.py`. Its mock responses are hand-written to exercise the scorer. They are **not** model output, and synthetic results must never be presented as accuracy.
