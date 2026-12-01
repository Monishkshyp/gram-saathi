# Test coverage (measured 2026-11-29, commit 407afb8 plus this file)

Command: `TEST_DATABASE_URL=… npm run test:coverage -w apps/api` (Node's built-in coverage over `apps/api/src`; 125 tests, all passing).

| Area (issue #8 asks for ≥ 80 % lines) | Line % | Branch % |
|---|---|---|
| Authentication routes (`modules/auth/routes.ts`) | 96.4 | 84.2 |
| Session, CSRF and renewal (`plugins/session.ts`) | 100 | 88.5 |
| Rate limiter (`plugins/rate-limit.ts`) | 100 | 91.7 |
| Security headers (`plugins/security.ts`) | 100 | 96.7 |
| Authorization and cases (`modules/cases/routes.ts`) | 100 | 93.7 |
| Documents (`modules/documents/routes.ts`, `sniff.ts`) | 97.4 / 100 | 83.7 / 66.7 |
| Account deletion (`modules/account/routes.ts`) | 97.7 | 88.9 |
| Retention (`retention.ts`) | 96.2 | 81.6 |
| AI routes and grounding (`modules/ai/routes.ts`, `ai/knowledge.ts`) | 98.0 / 99.2 | 92.8 / 96.3 |
| **All API source** | **95.9** | **88.9** |

Honest gaps:
- `plugins/auth-provider.ts` (the real Supabase HTTP adapter) is only 50.9 % covered. Tests use a stand-in provider; this adapter is exercised by the live staging checks (login, renewal, logout, deletion), not by automated tests.
- `ai/prompts.ts` is 81.6 %.
- The web app and the domain package are not part of this number; they have their own unit tests and the browser journey runs in CI.
- Line coverage shows code was run, not that every behaviour is asserted.
