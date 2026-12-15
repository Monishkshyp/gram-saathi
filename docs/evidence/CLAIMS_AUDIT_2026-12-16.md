# Website and WhatsApp claims audit — 16 December 2026

Scope: current Earth homepage, state map, sign-in, upload review, rule checker, housing screening, family packet, privacy and helper-consent notices; WhatsApp notices/results; shared issue, checklist and exported-packet text. Related dormant homepage copy was also corrected where identified. This is a product-wording audit against repository evidence, not legal certification or a real-document accuracy evaluation.

## Findings and corrections

| Previous wording / implication | Replacement and evidence boundary |
|---|---|
| AI “reads/extracts every field” | AI proposes readings that can omit or misread text. `normalizeDocumentScan` permits null values; no measured representative real-document accuracy result is available in this audit. |
| A percentage called confidence / a “confirmed” badge can imply accuracy or independent validation | Visible explanation: model confidence is not measured accuracy. Badge now says user confirmed. Acceptance records a user's review, not document authenticity or rights. The acceptance threshold and extraction prompts are unchanged. |
| Haryana “researched in depth” / state map implying verified rules | Initial Haryana workflow with local review needed. State names and field labels are implemented; that does not establish jurisdiction-wide procedural or legal validity. Coverage data and route behaviour unchanged. |
| Sample daughter's absence makes consent affidavit mandatory | Ask the revenue office how participation should work for the case. No universal affidavit requirement is asserted in the story, checklist or away-family issue. |
| “Nobody is left out” by illustrative shares | Illustrations depend on entered family information; missing information can change results. |
| Guaranteed one trip per office / works in any phone browser / every step read aloud | Prepare visits; designed for modern phone browsers; optional read-aloud controls where available. |
| Bot says it tells you what needs fixing | Proposed reading, possible issues and suggested preparation; compare against the original. |
| Bot says “everything” is deleted from the server | Clears this bot's active chat memory. Explicitly excludes provider-held copies, phone copies and separate website cases. Memory reset and route removal remain code-tested. |
| Bot promises 20–30 seconds | Timing can vary. No new latency benchmark is claimed. |
| Bot owner-status answer implies verified property rights | Described as reported alive/deceased and an office question about the recorded share. |
| Bot gives fixed Hindi opening hours | Confirm opening hours before visiting; English shared office contact matches. |
| “Likely eligible” / “an exclusion applies” | No exclusion flagged by the screening / an entry matches an app rule. Entries and modelled rules do not establish eligibility or approval. Screening calculations unchanged. Exported packet uses the same limitation. |
| Packet “approved” / verified legal consent | Review recorded; family responses entered by user. No signatures or legal consent are verified by checklist ticks. |
| Proof checker replays “every mutation” / automatically sends matters to an expert | Only entries provided, limited model, no complete official-record retrieval or legal-validity determination. Flags expert review; no arranged referral is promised. |
| “Saved securely”, “only you can open”, “only I can see” | Account permission checks and processing by the app/providers are described without an exclusivity or security guarantee. Authentication/storage tests are evidence for specific mechanisms, not an independent security audit. |
| Password is never seen by server | Sign-in credentials are processed through the server by the authentication provider. Auth routes receive credentials; the prior absolute was too broad. |
| Only language is stored in browser / sample never leaves device | Account case contents are not persisted in browser storage; language/guide preferences may be. Sample is not saved as an account case. AI use can send data after consent. |
| Privacy cleanup deadlines presented as guaranteed maxima | Periodic cleanup with default targets; actual settings or delayed/failed jobs can affect timing. Provider and backup copies have separate limits. |
| Privacy hardcodes the WhatsApp provider name | Configured AI provider and its separate data terms; avoids asserting deployment configuration from source defaults. |
| Delete-case record removal implies every file disappears immediately | Active records removed; queued file retries and backup limits stated at the action description. |
| Universal free online access / absolute loan/sale consequences / bank valuation requirement | Consult official portal and relevant office for availability, fees, consequences and accepted evidence. |
| Helpline numbers without current verification | Show the official contact pages rather than unverified phone numbers. |
| Rescue quality score can be mistaken for OCR accuracy | Described as an image-quality estimate, not reading accuracy. |
| Checklist timing numbers could appear validated | Explicitly called app planning assumptions, not locally validated deadlines. Timing inputs and calculations unchanged. |

The revised helper notice has version `family-2026-12-16`, so new consent records identify the revised disclosure. Existing consent history is retained; helpers may need to obtain fresh consent before further protected uploads. No database migration is required.

## Retained claims and their basis

- Case-scoped exact-file recognition: document/AI route tests and WhatsApp fingerprint/session tests. This is exact-file matching, not recognition of a new photo of the same paper.
- WhatsApp approximately 24-hour inactivity cleanup, checked every ten minutes: route TTL/sweeper and tests. Separate provider retention is explicitly outside this cleanup.
- Review and step-lock functionality: implemented case checkpoints and browser journeys. These are workflow checks, not measured extraction accuracy.
- Synthetic examples labelled synthetic: homepage story and scan indicators retained.
- Numerical code calculations: arithmetic and model tests support calculation behaviour for supplied inputs; they do not certify the inputs, ownership, eligibility or current local requirements.

## Still requires evidence / follow-up

1. Claude's real-document evaluation: extraction accuracy, uncertainty handling, correction effort and checklist usefulness. No accuracy, benchmark or representative-pilot claims added here.
2. Local expert validation of checklist requirements, inheritance applicability and timing assumptions. Linked source portals alone do not prove every case-specific action.
3. Deployment verification of retention settings/job execution, host backup duration, provider retention and operational access. Revised notices avoid guaranteeing those unverified details.
4. Source/prompt safeguards cannot guarantee every future AI-generated answer. Generated answers need evaluation and source review separately.
5. The dormant `Home.tsx` digitisation chart has a dated snapshot attribution but no archived source attached to this audit. It is not the current `/` route (`EarthHome` is). Its figures must be verified or removed before that chart is re-enabled; this audit does not substantiate those statistics.
6. Scheme registry entries and historical effective dates need ongoing source review. This change does not update or certify scheme rules, rates or eligibility logic.

## Coordination and validation

All work is on `codex/evidence-based-copy`, based on staging `59029ff`. Extraction prompts, model configuration, parsing, correction handling, scan thresholds, case-state schema and WhatsApp routing are unchanged. Shared domain edits change user-facing strings only. Helper notice version is the intentional compatibility change described above.

Validation results, review link and deployment state are reported with the completed change. Tests use synthetic data and mocked AI; no real documents were uploaded or real-document accuracy measured for this task.
