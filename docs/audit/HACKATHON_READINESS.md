# Gram Saathi — Hackathon Readiness

Date: 28 Nov 2026 · Perspective: a judge who sees many projects in a few minutes each.
Facts below come from the audit (`PROJECT_AUDIT.md`). Judgments about judges are **my assessment, not knowledge of the actual rubric**, which I haven't seen. Issue IDs refer to `MASTER_CHECKLIST.md`.

---

## 1. What makes the product stand out (assessment)

- **A real, specific problem.** Land records, inheritance and housing schemes for rural families is concrete and local, and two problem statements are joined into one workspace.
- **Sensible AI boundaries.** Calculations, eligibility screening and issue detection are deterministic code; the AI explains and reads documents. The prompt and UI repeatedly say "not a legal or official decision".
- **Honest data handling in the product.** Extracted fields carry provenance (empty, typed, AI-read, confirmed), and AI values don't silently become facts.
- **Substance behind the screens.** Real sign-in, a 22-table database with row-level security, a private document bucket, and data from a handful of real accounts (6 users, 5 cases, 23 uploaded files). Note: those may be test accounts; don't call them "users" in the pitch without checking.
- **Breadth in the right direction.** 9 modules, 12 interface languages for labels, voice input and output through the browser, family-tree and inheritance illustration with clear caveats.

## 2. What is missing

- A **single reliable journey** you can run in front of strangers (GS-104).
- **Document intelligence you can show:** a document goes in, extracted values come out, you confirm, and the case updates and survives a reload (GS-008).
- **Official grounding.** Scheme answers that cite an official source and refuse when unsure (GS-017, GS-018).
- **Evidence of accuracy.** No measured results yet on any document or question set. Don't invent numbers; run a small evaluation (GS-018, GS-020).
- **Real-user evidence.** None yet; a clearly labelled pilot plan is the honest substitute (GS-109).
- **Privacy answers** for sensitive land and ID documents (GS-019).

## 3. What could cause rejection

| Risk | Why a judge would care | Fix |
|---|---|---|
| First question hits the cold-start page | Looks broken in the first minute | GS-005 |
| UI says "Powered by Gemini" while OpenAI answers | A claim that doesn't match the system damages trust in everything else | GS-006 |
| Assistant "remembers" but ignores earlier turns | Easy to expose with one follow-up question | GS-004 |
| Canned answers pass as AI answers | Misleading when the provider fails | GS-007 |
| Empty database tables presented as a full data model | Fails a quick technical question | GS-009, GS-106 |
| Open paid endpoints | A single script could burn the budget mid-judging | GS-002 |
| Land and ID documents sent to an outside provider with no consent flow | Ethics and legal questions come up fast | GS-019 |
| Live site depends on files that exist only on Wix | "Where is the source code?" has no clean answer | GS-001 |
| Eligibility stated confidently from unverified rules | A wrong "you qualify" harms a family | GS-016, GS-017 |
| No tests that match the current system | Hard to defend reliability | GS-014 |

## 4. Highest-impact improvements (in order)

1. Preserve and rebuild the live site from the repo (GS-001, GS-103) so everything else is safe to change.
2. Fix the cold start and guard the endpoints (GS-005, GS-002, GS-003).
3. Make Ask Saathi actually use context, and fail honestly (GS-004, GS-007, GS-006).
4. One end-to-end journey with a synthetic document (GS-104, GS-008).
5. Official-source verification of PMAY-G and citations in answers (GS-016, GS-017, GS-018).
6. Claims-versus-evidence table so the deck says only what is true (GS-106).
7. A rehearsed demo with a backup recording (GS-107).

## 5. Unnecessary at this stage

- New modules or new schemes beyond PMAY-G until the journey and grounding are solid.
- Polishing Document Rescue or the India map; they don't change the story.
- Promising all 17 chat languages. Three well-tested languages beat seventeen untested ones (GS-023).
- Family sharing and collaboration; the schema supports it later.
- Google and phone-OTP login. Email login is enough for a demo; real OTP needs cost and compliance work.
- Rebuilding the frontend, or moving cloud providers. Nothing in the audit justifies it.
- A full retrieval system. A small, verified, cited knowledge pack gives most of the benefit.

## 6. What would make the live demonstration compelling

A 3–5 minute story with one family:

1. A woman opens the site on a phone in Hindi and talks to Saathi by voice.
2. She uploads a synthetic land record. The system reads it and shows what it understood, field by field, with her confirming each one.
3. The **Issues** screen flags that the owner is deceased and a name is spelled differently, each with a plain next step.
4. The **Graph** shows heirs, with an "illustration only" label.
5. The **Schemes** screen screens for PMAY-G with a cited source and says "likely eligible, ask the panchayat", never "approved".
6. The **Money** screen shows the funding gap and the month when cash runs out.
7. She closes the page; reopens it; the case is still there.
8. The packet is ready for the tehsil office.

Make it reliable: warm service, fixed demo account, one-click reset, a recorded backup, and a slow-network plan.

## 7. Technical questions judges could ask, and honest answers

| Question | Answer based on the audit |
|---|---|
| Why not let the AI decide eligibility? | Eligibility and calculations are rules in code that can be audited; AI only explains and reads documents. |
| How do you stop the AI inventing facts? | The prompt forbids it and treats documents as data. We are adding a cited knowledge pack and refusal behaviour (GS-018); until done, say it is in progress. |
| How accurate is document reading? | Not measured yet. Say so, and show the confirm-every-field design. Measure on a small synthetic set before the demo. |
| What happens to uploaded documents? | Stored in a private bucket, per case, with row-level security. Sent to the AI provider for reading. Consent and delete flows are in progress (GS-019). |
| Which AI model do you use? | OpenAI today (confirmed from the live service). Don't say Gemini. |
| What if the AI is down? | Today the user gets a basic local answer without a warning; we are adding a visible "basic answer" notice (GS-007). |
| How does it scale? | Today: free-tier hosting for a demo. Honest answer: the architecture is stateless, so it scales horizontally; the demo runs on small plans. Don't claim load numbers. |
| Why Wix? | It hosts the static frontend; logic lives in a separate backend. The frontend can be hosted anywhere. |
| How do you handle many states and languages? | Jurisdiction-aware prompts and state-specific terms in the scanner; languages are being tested (GS-023). Claim only what is tested. |
| What about users without smartphones or internet? | Not covered yet; a future direction (voice call or WhatsApp, offline mode). |
| Who is liable if the information is wrong? | The product states it is not legal advice and points to the tehsil, panchayat or lawyers. A formal review comes before real-user launch. |
| How would it reach real villages? | Through partners such as panchayats, NGOs or Common Service Centres, as a supervised pilot (GS-109). |
| Is the database really used? | Yes for accounts, cases (as a saved case record), documents and chat; most other tables are reserved for later. Say that plainly. |

## 8. Pitch honesty checklist

- [ ] Every feature on a slide is labelled Implemented / Tested / In progress / Planned / Proposed pilot measure.
- [ ] No user counts, accuracy figures, partnerships or impact numbers that you cannot show evidence for.
- [ ] Provider name on every slide matches `/health`.
- [ ] "Tested" is used only where an automated test exists and passes (today: the funding-gap calculator tests on `main`; nothing in the frontend).
- [ ] Synthetic documents are called synthetic.
- [ ] The word "approval" appears only in "we do not approve; the government does".

---

## Addendum — Does modernization help or hurt the demo? (28 Nov 2026)

- Judges see the product, not the folder structure. A half-finished rewrite is a bigger rejection risk than the old architecture.
- Do Track 1 first. Land migration phases only behind staging and a rollback.
- Pitch language: "Fastify/TypeScript API with server-side case authorization and tested migrations: in progress", not "migrated", until the cutover is verified (labels: Implemented / Tested / In progress / Planned).
- Technical Q&A upgrade once done: "Why not just RLS?" → "RLS plus server checks, tested with cross-user tests."
- Clash: your Hostel Mate demo is 16 Dec 2026; plan the schedule so one project doesn't starve the other.
