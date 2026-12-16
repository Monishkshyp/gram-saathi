# Guided land journey — 13 December 2026

Frontend-only change based on the approved connected-step preview. Base: staging d5b2c2e. No backend, WhatsApp, schema, authentication, or homepage logic changes.

## Behavior

- Land review has five connected steps with consistent page names, status labels, breadcrumbs and a single next action.
- Clicking a future step from the sidebar, timeline, footer, phone navigation or voice guide explains its first incomplete prerequisite in an accessible dialog. Deep links show a blocked page without mounting the later module.
- Documents use the existing confirmed/manual-field readiness check. Family additionally requires the applicant and named relatives. Later steps require explicit **Complete review and continue**; a generated result or page visit does not count as completion.
- A review being complete does not mean a legal issue was resolved or an office visit happened.
- Review acknowledgements use the existing case-scoped `checks` input, with no localStorage case data and no migration. A changed record/family invalidates affected reviews. Reload and cross-case separation are tested through the real API on the test server.
- Existing cases retain all data. The new review acknowledgements start incomplete; users review those steps once.
- Home planning remains independently accessible, with housing support, budget, value reference and agreement/download tools intact.
- English/Hindi labels and prerequisite messages; responsive layout. Guide remains opt-in and is placed in normal page flow instead of covering the timeline.
- Two pre-existing contrast problems exposed by populated Graph/Roadmap accessibility coverage were corrected.

## Validation

All local browser checks use the built frontend, fake-server authentication, mocked AI and synthetic documents. These are not paid-model or real-device tests.

- Type checks and production build pass.
- Domain: 107 tests passed. API: 159 passed, 6 skipped (require real PostgreSQL, covered by CI). Web: 39 passed.
- Main browser journey: 97 assertions, including authentication, consent, document confirmation, PDF rendering, duplicate uploads, Sahayak streaming, case isolation and account deletion.
- New journey browser: 23 checks, including gating, deep links, invalid family, persisted completion/reload, all five steps, invalidation, case switching, home tools, English/Hindi and widths 320/390/768/1440.
- Accessibility: 18 screens/states, zero serious or critical issues, including the prerequisite dialog and populated unlocked modules.
- Same-file browser checks pass; proof checker: 42 assertions; voice: 10 assertions.
- Repository hygiene check and git diff whitespace check pass.

`node scripts/e2e/journey.mjs` is included in CI after a fresh fake-server start. Playwright is a development-only runner, consistent with the existing browser scripts.

Local screenshots and logs (not committed): `.local/journey-evidence/`.
