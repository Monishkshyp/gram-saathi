# Gram Saathi

**Land records, inheritance and housing-scheme help for rural Indian families.**

Families often can't tell whether their land papers are correct, what to do after an owner dies, or whether they qualify for housing aid and can afford to build. Gram Saathi reads the paper with AI, asks the person to confirm what it read, flags specific problems with plain next steps, and shows what a PMAY-G (rural housing) home would cost against the support available.

> **Hackathon status (13 December 2026): working prototype.** `main` is the released code and matches the `staging` branch, which runs on a staging service. It has been exercised with invented documents only. No real family has used it, it has had no legal or privacy review, and it is not a production service. See [What is real and what is not](#what-is-real-and-what-is-not).

## What it does
1. **Sign in** (managed Supabase Auth; sessions in HttpOnly cookies) and give consent before any AI is used.
2. **Scan a land record** (PDF or photo). AI proposes the fields; nothing is saved to the record until you confirm each one. Unreadable pages are refused instead of guessed. The exact same file uploaded again to the same case is recognised and the earlier reading is reused, unless you ask for a fresh AI read.
3. **Family and issues.** Add the family; the app flags problems such as a deceased owner still on record or mismatched names, each with plain steps.
4. **Record check (Khewat Proof Engine).** Replays a holding's mutation chain with exact fractions and checks each entry against arithmetic rules and the Hindu Succession Act, 1956 (ss. 8-10, Class I). Every entry is marked consistent, inconsistent, needs expert review, or not enough data. It never says a record is legal or proven, and it does not decide who the heirs are.
5. **PMAY-G eligibility and money plan.** Rules and amounts come from official PIB notices and are computed by deterministic code; the construction budget, support and funding gap are arithmetic, not AI.
6. **Ask Saathi (Sahayak)** with voice. A chat assistant that answers from a verified source pack with citations and says so when it has no source. Read-aloud and voice input use the phone's own speech engine.
7. **WhatsApp bot.** Send a photo of a land record; the bot reads it back, asks you to correct any record number, asks about each owner, then lists problems and the next office visit (Hindi or English). Delete with one message.
8. **Saathi Mitra (helper mode)** for CSC operators and volunteers: many families from one account, family consent recorded and enforced by the server, trips grouped by office.
9. **Case packet** to take to the office, and a clear **delete my data** path (case or whole account).

Languages: English and Hindi are complete; other languages translate navigation only (beta).

## How it is built
| Part | Choice |
|---|---|
| Web app | React + TypeScript + Vite |
| API | Fastify 5 + TypeScript (strict); same origin as the web app |
| Data | PostgreSQL on Supabase with row-level security; private Storage for documents |
| Auth | Supabase Auth, verified offline against the project's signing keys; cookie sessions with CSRF protection |
| AI | OpenAI Responses API behind a provider interface; daily per-user and global caps, per-minute scan limit |
| Shared logic | `packages/domain`: Khewat Proof Engine, PMAY-G rules, money plan, issue rules (unit-tested) |
| Messaging | WhatsApp Cloud API webhook (`apps/api/src/modules/whatsapp`); short-lived in-memory sessions |
| Hosting | Render (auto-deploys the `staging` branch); GitHub Actions CI with real Postgres and browser checks |

```
apps/api        Fastify API, migrations runner, tests
apps/web        React app
packages/domain Deterministic rules and calculators
database        Forward-only SQL migrations and checks
scripts         Demo accounts, evaluation, e2e helpers, repo hygiene scan
docs            Architecture, security, privacy, demo material, evidence
legacy          Archived copy of the earlier Wix site (reference only)
```

## Try it locally (no cloud account needed)
Requires Node 24 (see `.nvmrc`).
```bash
npm ci
npm run dev:offline     # builds the web app and serves it on http://localhost:3000
# sign in as dev@example.test / dev-only-password-1
```
`dev:offline` uses an in-memory fake sign-in and a fake AI, so answers are canned and nothing leaves your machine. For real login and real AI, copy `.env.example` to `.env`, fill in your own Supabase and OpenAI values, and run `npm run dev`. Details: [docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md).

```bash
npm test                # API, domain and web tests
npm run check:repo      # secret and hygiene scan
npm run test:coverage -w apps/api
```

## What is real and what is not
**Checked on the real staging service (Render + Supabase + OpenAI), with invented documents:**
- Three complete journeys, timestamped, including a photo-style image, an unreadable page (refused), a death certificate, and a document with a planted "ignore your instructions" line (ignored): [docs/evidence/JOURNEYS.md](docs/evidence/JOURNEYS.md)
- Logout after the access token expired really ends the session on the server; account deletion removed the sign-in record, data and stored file.
- 20-case assistant evaluation (20 real model calls): [docs/evaluation/sahayak-2026-11-29.json](docs/evaluation/sahayak-2026-11-29.json). It covers those 20 cases only.
- API test coverage 95.9% of lines: [docs/evidence/COVERAGE.md](docs/evidence/COVERAGE.md).
- WhatsApp bot on a real phone (12 Dec 2026): record numbers, two owners, Hindi flow, delete. The same-file check on the website and in WhatsApp was confirmed working by the team the same day.
- Same-file check under load, on real Postgres: 10 simultaneous uploads of one file make 1 document; 4 simultaneous reads make 1 AI call (CI runs this on every change).

**Checked with mocks only (not yet live):** the scan wait-timeout and "Try again" button, the failed re-read message, and a stale reading finishing late.

**Not done, said plainly:**
- No real users; accuracy on real, messy documents is unknown.
- No legal or privacy review ([issue #67](../../issues/67)).
- The Record check models Class I heirs under the Hindu Succession Act only; anything else is sent to expert review.
- The AI sometimes misreads record numbers with "//" (seen live), so every record number containing "/" is always shown for the person to check.
- Only PMAY-G is screened; other schemes need verified official sources first.
- Checks against wrong or removed rules are keyword-based, not a proof of correctness.
- A true cold start on the free hosting plan has not been measured.
- Leaked-password checking is not available on the free Supabase plan (accepted risk, with compensating controls in [docs/SECURITY.md](docs/SECURITY.md)).

## Documentation
Start at [docs/README.md](docs/README.md). Highlights: [architecture](docs/ARCHITECTURE.md), [security](docs/SECURITY.md), [privacy and deletion](docs/PRIVACY.md), [WhatsApp setup](docs/WHATSAPP.md), [demo script and claims table](docs/DEMO.md), [judge Q&A](docs/DEMO_QA.md), [proposed pilot](docs/PILOT_PLAN.md).

## Branches
- `main`: released code. Changes reach it only through `staging`.
- `staging`: what the Render staging service runs; every push is deployed after CI.
- Feature work happens on short-lived `feat/…` or `fix/…` branches that are deleted after they are merged.

## Data and safety
All development and test data is synthetic and labelled as such. Never commit `.env`, keys, database dumps or real documents; `npm run check:repo` enforces this in CI. Report security issues as described in [SECURITY.md](SECURITY.md).

## License
See [LICENSE](LICENSE) if present; until a license file is added, all rights are reserved by the authors.
