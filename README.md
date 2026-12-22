# Gram Saathi

**Help for rural Indian families with land records, inheritance and housing schemes, on WhatsApp and the web.**

Families often cannot tell whether their land papers are right, what to do after an owner dies, or whether they qualify for housing aid. Gram Saathi reads a photo of the land record, makes the person check every record number against the paper, flags problems in plain words, and says which office to visit and what to carry. It never decides who owns the land or who the heirs are.

> **Status, 22 December 2026: working prototype.** Team *All Is Well*. Built for the GAVS Hackathon, Agentic AI problem statements 1.2 (land records too unclear to sell, inherit or borrow against; main focus) and 1.1 (turning land into a home); shortlisted among 64 teams for the online jury round (19–20 Dec 2026). It runs on a staging service. It was built and tested with invented documents, and on 19–20 Dec 2026 the team tried it with one real Haryana Jamabandi from a team member's family, used with the family's agreement: every field the AI read matched the paper. One record is a first real-world check, not an accuracy figure. No family outside the team has used it, and no lawyer has reviewed its legal wording. See [What is checked and what is not](#what-is-checked-and-what-is-not).

**Try it:** [gram-saathi-staging.onrender.com](https://gram-saathi-staging.onrender.com). Choose **"Try the sample case"** to explore without an account. The free server sleeps when idle, so the first load can take up to a minute.

## What it does

### On WhatsApp (the main journey)
1. **Read the paper.** Send a photo of a Haryana Jamabandi. The bot reads it back: owner, village, khewat, khatauni, khasra, area.
2. **Check every record number.** The bot asks about each number one at a time ("Khewat (1 of 2): compare character by character"), whatever the AI's confidence. `//` and `/`, `0` and `O` are pointed out. A typed correction is kept exactly as typed and never overwritten by a later reading.
3. **Owners and family.** For each owner: alive or passed away. For a deceased owner: the family list and whether there is a will.
4. **Next steps.** A Haryana inheritance checklist in three groups:
   - documents listed in Haryana's published guide;
   - things useful to keep ready;
   - questions to confirm with the office.

   It says it has not checked any government record. Typing `sources` (or `स्रोत`) lists where each statement comes from and when it was checked.
5. **Share example, on request.** Type `shares` to see a conditional example under the Hindu Succession Act (ss. 8–10), in exact fractions. It covers one narrow supported case: a man who died after 9 Sep 2005, with no will, his own land and a simple Class I family. Every other case gets no numbers, with the reason labelled "not known yet" or "a limit of this tool". The example is numbered and withdrawn, with an explicit notice, if any fact it relies on changes.
6. **Privacy.** Conversations are kept encrypted for 24 hours after the last message, and they survive a server restart. Typing `delete` removes the conversation at once. Hindi and English.

### On the web
- **Scan** a land record (PDF or photo). AI proposes fields; nothing is saved until the person confirms each one. Unreadable pages are refused, not guessed. The same file uploaded twice is recognised.
- **Family, issues and family tree.** Flags problems such as a deceased owner still on record or mismatched names, each with plain next steps. The family tree shows the same conditional share example as WhatsApp, only when its conditions are answered.
- **Record check (Khewat Proof Engine).** Replays a holding's mutation chain with exact fractions against arithmetic rules and the Hindu Succession Act Class I rules. Each entry is marked consistent, inconsistent, needs expert review, or not enough data. It never says a record is legal or proven.
- **PMAY-G eligibility and money plan.** Rules from official PIB notices; budget, support and funding gap are computed by code, not by AI.
- **Sahayak**, a voice-enabled assistant that answers only from a verified source pack, with citations.
- **Saathi Mitra** helper mode for CSC operators and volunteers: many families from one account, each family's consent recorded and enforced by the server.
- **Case packet** to take to the office, and **delete my data** for a case or the whole account.

**Who decides what:** revenue officers decide whether to record a mutation, which only updates the record. Disputes about ownership, heirs or a will are decided by a civil court. The app says this wherever it talks about inheritance. Sources are in [INHERITANCE_SOURCES.md](docs/evaluation/whatsapp/INHERITANCE_SOURCES.md).

## What is checked and what is not
**Checked with one real record (team check, 19–20 Dec 2026, staging service):**
- One real Haryana Jamabandi from a team member's family, used with the family's agreement.
- On the website: AI reading and confirming every field, family details, record issues, the checklist, and the record check. On WhatsApp: the photo-to-checklist journey.
- The team compared every field the AI read with the paper. All matched; none needed correcting.
- The record is not in this repository, and no detail from it appears in these docs. One record cannot give an accuracy figure, and none is claimed.

**Checked live on the staging service, with invented documents:**
- Three complete web journeys, including a photo-style image, an unreadable page (refused) and a planted "ignore your instructions" line (ignored): [JOURNEYS.md](docs/evidence/JOURNEYS.md).
- WhatsApp on a real phone, 12 Dec 2026: record numbers, two owners, Hindi flow, delete, and the same-file check.
- WhatsApp on a real phone, 16 Dec 2026: a conversation continues after the server has slept; the full journey (photo, every record number, family, checklist, shares, delete) was recorded for the demo video.
- Account deletion, and sign-out after token expiry, verified on the server.
- 20-case Sahayak evaluation with real model calls: [sahayak-2026-11-29.json](docs/evaluation/sahayak-2026-11-29.json).

**Checked by automated tests (488 tests: API 274 with real Postgres, shared rules 164, web 50; CI on every change):**
- every WhatsApp step, corrections at each stage, withdrawal of stale share examples, and conversations surviving restarts;
- the share rules, against hand-worked fractions;
- database access rules (48 row-level security policies, no table without RLS);
- automated accessibility scans on every screen.

**Not done, said plainly:**
- **Accuracy on real documents is not yet measured.** One real record has been tried, and it was read correctly (above), but an accuracy figure needs many reviewed records across image qualities. The real-document evaluation, with family consent, is set up and ready but has not been run: [evaluation/whatsapp/](docs/evaluation/whatsapp/README.md).
- **No legal or privacy review.** The inheritance wording is a design preview from official sources, not approved by a lawyer ([issue #67](../../issues/67)).
- **Narrow share coverage.** The share example covers one simple case. Women's property, deaths before 2005, ancestral land, wills and complex families get no numbers.
- **Haryana only.** Only Haryana is covered in depth, and only PMAY-G among housing schemes.
- **WhatsApp test number.** The bot runs on Meta's test number, which only replies to registered phones, so judges cannot message it directly.

## How it is built
| Part | Choice |
|---|---|
| Web app | React + TypeScript + Vite |
| API | Fastify 5 + TypeScript (strict), same origin as the web app |
| Data | PostgreSQL on Supabase with row-level security; private storage for documents; WhatsApp chats encrypted (AES-256-GCM) |
| Auth | Supabase Auth, verified offline; cookie sessions with CSRF protection |
| AI | OpenAI (Responses API) behind a provider interface; daily per-user and global caps |
| Shared rules | `packages/domain`: share rules, Khewat Proof Engine, PMAY-G rules, money plan, issue rules |
| Messaging | WhatsApp Cloud API webhook (`apps/api/src/modules/whatsapp`) |
| Hosting | Render (deploys the `staging` branch); GitHub Actions CI with Postgres and browser checks |

```
apps/api        Fastify API, WhatsApp bot, evaluation tools (apps/api/eval), tests
apps/web        React app
packages/domain Deterministic rules and calculators
database        Forward-only SQL migrations
scripts         Demo accounts, fixtures, e2e helpers, repository hygiene scan
docs            Architecture, security, privacy, evaluation, demo material, evidence
legacy          Archived copy of the earlier Wix site (reference only)
```

## Run it locally (no cloud account needed)
Requires Node 24 (see `.nvmrc`).
```bash
npm ci
npm run dev:offline     # serves the app on http://localhost:3000 with a fake sign-in and a fake AI
# sign in as dev@example.test / dev-only-password-1
```
For real sign-in and AI, copy `.env.example` to `.env`, add your own Supabase and OpenAI values, and run `npm run dev`. See [LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md).

```bash
npm test                # API, shared rules and web tests
npm run check:repo      # secret and hygiene scan (also in CI)
npm run eval:demo       # WhatsApp reading evaluation on the synthetic fixture
```

## Documentation
Start at [docs/README.md](docs/README.md). For judges:
- [demo script and claims table](docs/DEMO.md)
- [judge Q&A](docs/DEMO_QA.md)
- [WhatsApp bot](docs/WHATSAPP.md)
- [WhatsApp evaluation and evidence](docs/evaluation/whatsapp/README.md)
- [inheritance sources](docs/evaluation/whatsapp/INHERITANCE_SOURCES.md)
- [security](docs/SECURITY.md)
- [privacy](docs/PRIVACY.md)
- [changelog](CHANGELOG.md)

## Data and safety
All development and test data is synthetic and labelled. Real documents are never committed: `eval-private/` is git-ignored and refused by `npm run check:repo` even if force-added. The repository and its history were scanned for keys and personal data before it was made public. Report security issues as described in [SECURITY.md](SECURITY.md).

## Branches
`main` is the released code and changes reach it only through `staging`, which the staging service runs. Feature work happens on short-lived branches.

## License
No license file yet: all rights are reserved by the authors.
