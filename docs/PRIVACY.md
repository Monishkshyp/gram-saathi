# Privacy, deletion and retention — what the code does

Every statement on the in-app privacy page (`/privacy`) and the code/tests that back it. Status 2026-11-29. Not legal advice.

| Statement shown to users | Implementation | Evidence |
|---|---|---|
| We keep your sign-in (email, name), cases, documents and readings, conversations, consent record, a security log and AI counters | tables in DATABASE.md | — |
| Nothing about your case is kept in your browser except the language; the sample guest case never leaves the device | no browser storage of case data; guest case is in memory | `scripts/e2e/ui.mjs` ("no case or profile data in storage after sign-out") |
| Documents are in a private store only the server can open, after an ownership check | Supabase private bucket via server-side key; every blob read/delete is preceded by an RLS-checked lookup | `documents.test.ts` (memory storage; real Storage **not run**) |
| AI is used only after consent, only when asked; withdrawing stops it | `consents` table; AI routes check the latest consent | `ai.test.ts` |
| Cases, documents, conversations are kept until you delete them | no automatic expiry of user content | `privacy.test.ts` |
| Security log ≤ 400 days, AI counters ≤ 180 days, rate-limit counters about a day | `private.purge_operational` (never below 30 days), run every `RETENTION_INTERVAL_HOURS` (default 6) in-process; dry-run CLI `npm run retention`, `--apply` to run | `privacy.test.ts` |
| Host backups may keep deleted data until they expire | stated honestly; the app cannot reach backups | — |
| Delete one case: record, family, documents, readings, conversations removed immediately | `DELETE /api/cases/:id` (cascade) then files removed | `cases.test.ts`, `documents.test.ts` |
| Delete account: type password again and the word DELETE; irreversible | `POST /api/account/delete`: re-authenticate → inventory → **record every file key in `pending_blob_deletions` first** (if that fails nothing is deleted) → delete the Auth user (cascade removes all rows atomically) → revoke tokens → delete files, dropping each queue row once its file is gone (failures stay queued; a crash anywhere after the first step is finished by the retention job) → anonymise audit references → write an audit record | `privacy.test.ts` (fake Auth provider); UI: `scripts/e2e/ui.mjs` |
| If the file store is unreachable or the server stops mid-deletion, removal is queued and retried (daily once ten tries have failed, and reported); a file whose document still exists is never removed | `pending_blob_deletions`, `private.storage_key_in_use` | `privacy.test.ts` |
| Earlier security-log entries remain only without your account id | `private.erase_audit_references` | `privacy.test.ts` |

## Verified live, and what is still not
- **Verified live on staging, 2026-11-29:** deleting a disposable account removed the sign-in record, sessions, case, document rows and the stored file from the real private bucket; the retry queue stayed empty (`docs/evidence/JOURNEYS.md`, issue #52). Migrations 0001–0007 are applied to staging.
- **Not exercised live:** the retry of a file whose removal failed (code-tested only), and the retention purge against real staging data.
- **Not confirmed:** how long Supabase's own backups keep deleted data (set by the host; the free plan has no point-in-time restore).

## Operating it
- Dry run: `npm run retention` (counts only). Apply: `npm run retention -- --apply`. Environment: `RETENTION_AUDIT_DAYS` (400), `RETENTION_AI_USAGE_DAYS` (180), `RETENTION_INTERVAL_HOURS` (6).
- Tests use synthetic accounts only; no existing account or document is ever deleted by tooling.


## WhatsApp bot (added 12 Dec 2026)

| Statement on /privacy | Code |
|---|---|
| Photos are held in memory only and sent to the AI provider (OpenAI on staging) after the user replies 1 | `modules/whatsapp/routes.ts` `scan()`; `bot.ts` consent step |
| Chat state only in server memory, keyed by an HMAC of the number; number and text not logged | `routes.ts` `sessions`, `keyOf`, log calls |
| Removed about 24 h after the last message, checked every 10 minutes; lost on restart | `routes.ts` `sweep`, `SWEEP_EVERY_MS`, `TTL_MS`; test "chats are cleared about 24 hours…" |
| `delete` / `stop` / `mitao` / `मिटाओ` / `बंद` removes the chat at once | `bot.ts` delete branch; `routes.ts` drops the entry; test "delete removes the chat…" |
| Meta and the AI provider keep their own copies; we cannot delete them | Not code: WhatsApp terms and the provider's API data terms |
| Each document keeps its file fingerprint (SHA-256, already stored since 0001) to recognise the exact same file in the same case; never compared across cases or users; deleted with the document, case or account | `modules/documents/routes.ts` upload (case-scoped lookup under RLS); `documents.sha256` cascades; tests "same file …" in `documents.test.ts` / `ai.test.ts` |
| WhatsApp keeps a fingerprint of each usable photo in chat memory; cleared by `new`, `delete`, the 24-hour cleanup and restarts | `whatsapp/bot.ts` `seen`; test "same photo again …" |

## Wording correction — 16 December 2026

The historical table above is implementation evidence, not a list of current promises. The UI now describes account permission checks without “only the server/you can open” guarantees; sign-in credentials pass through the server; language and guide preferences may be persisted; AI use can transmit data after consent. Operational retention numbers are default cleanup targets, not guaranteed deletion deadlines. Bot deletion is scoped to active chat memory and excludes provider/phone copies and separate website accounts. Provider names are configuration-dependent. See `evidence/CLAIMS_AUDIT_2026-12-16.md` for remaining deployment verification needs. Helper notice version is now `family-2026-12-16`.
