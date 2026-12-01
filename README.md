# Gram Saathi

**Land records, inheritance and housing-scheme help for rural Indian families.**

Families often can't tell whether their land papers are correct, what to do after an owner dies, or whether they qualify for housing aid and can afford to build. Gram Saathi reads the paper with AI, asks the person to confirm what it read, flags specific problems with plain next steps, and shows what a PMAY-G (rural housing) home would cost against the support available.

> **Hackathon status (December 2026): working prototype on a staging service.** It has been exercised with invented documents only. No real family has used it, it has had no legal or privacy review, and it is not a production service. See [What is real and what is not](#what-is-real-and-what-is-not).

## What it does
1. **Sign in** (managed Supabase Auth; sessions in HttpOnly cookies) and give consent before any AI is used.
2. **Scan a land record** (PDF or photo). AI proposes the fields; nothing is saved to the record until you confirm each one. Unreadable pages are refused instead of guessed.
3. **Family and issues.** Add the family; the app flags problems such as a deceased owner still on record or mismatched names, each with plain steps.
4. **PMAY-G eligibility and money plan.** Rules and amounts come from official PIB notices and are computed by deterministic code; the construction budget, support and funding gap are arithmetic, not AI.
5. **Ask Saathi (Sahayak).** A chat assistant that answers from a verified source pack with citations and says so when it has no source.
6. **Case packet** to take to the office, and a clear **delete my data** path (case or whole account).

Languages: English and Hindi are complete; other languages translate navigation only (beta).

## How it is built
| Part | Choice |
|---|---|
| Web app | React + TypeScript + Vite |
| API | Fastify 5 + TypeScript (strict); same origin as the web app |
| Data | PostgreSQL on Supabase with row-level security; private Storage for documents |
| Auth | Supabase Auth, verified offline against the project's signing keys; cookie sessions with CSRF protection |
| AI | OpenAI Responses API behind a provider interface; daily per-user and global caps |
| Shared logic | `packages/domain`: PMAY-G rules, money plan, issue rules (unit-tested) |
| Hosting | Render (staging), GitHub Actions CI |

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

**Not done, said plainly:**
- No real users; accuracy on real, messy documents is unknown.
- No legal or privacy review ([issue #67](../../issues/67)).
- Only PMAY-G is screened; other schemes need verified official sources first.
- Checks against wrong or removed rules are keyword-based, not a proof of correctness.
- A true cold start on the free hosting plan has not been measured.
- Leaked-password checking is not available on the free Supabase plan (accepted risk, with compensating controls in [docs/SECURITY.md](docs/SECURITY.md)).

## Documentation
Start at [docs/README.md](docs/README.md). Highlights: [architecture](docs/ARCHITECTURE.md), [security](docs/SECURITY.md), [privacy and deletion](docs/PRIVACY.md), [demo script and claims table](docs/DEMO.md), [judge Q&A](docs/DEMO_QA.md), [proposed pilot](docs/PILOT_PLAN.md).

## Data and safety
All development and test data is synthetic and labelled as such. Never commit `.env`, keys, database dumps or real documents; `npm run check:repo` enforces this in CI. Report security issues as described in [SECURITY.md](SECURITY.md).

## License
See [LICENSE](LICENSE) if present; until a license file is added, all rights are reserved by the authors.
