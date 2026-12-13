# Full land journey QA — 13 December 2026

Base: staging 513d41b. Scope: frontend fixes and regression coverage only. Backend, WhatsApp and main are unchanged.

## Findings and fixes

1. **Reload changed cases.** Startup chose the most recently updated case. Concurrent desktop/phone QA showed reload could select a different case. App links and reload now carry the active case ID in the URL. Startup accepts it only if it is in the signed-in user's own case list. No case data is stored in browser storage.
2. **Phone WebKit tree overflow.** The family tree expanded the outer grid beyond the 390px viewport. The grid now uses `minmax(0, 1fr)`, bounded panels and a labelled, keyboard-accessible internal scroll region. The initial position centers the tree, and phone users get a swipe hint.
3. **Ambiguous checklist actions.** A clicked action still said “Mark done.” Manual actions now expose `aria-pressed`, switch to “Mark not done,” and persist across reload. Items derived from case details say “Checked from your case” and cannot be falsely toggled off.
4. **No finished-state handoff.** The final screen still said to pick up where the user left off. It now confirms all five reviews are ready and offers “Open my checklist.” The last action says “Finish land review.” This does not claim that office visits happened or legal issues were resolved.
5. **Printing.** Added a print action with village/khasra context and a visible print area, using the existing print stylesheet. Print controls are excluded.
6. **Empty duplicate confirmation.** “Add 0 fields” could submit an empty selection against a previously confirmed reading. It is now disabled, selected counts reflect actual usable fields, and the UI explains that the saved record is unchanged.
7. **Privacy wording.** Removed “stays on this device” from the optional phone label: the existing account save flow persists that field.

## Validation

- Live staging before fixes: real uploads and AI readings of the synthetic Jamabandi returned 11 fields on both desktop Chromium and phone-sized WebKit. Dedicated QA cases were used, never existing user cases. Document confirmation, guided family entry and step prerequisite dialogs were exercised. Desktop reached the final checklist; phone exposed the tree overflow. Concurrent runs exposed the wrong-case reload.
- Post-fix local browser tests run the real built UI and API with fake authentication/AI and synthetic files. The canned AI proposes two fields, followed by manual confirmation of three additional values from the fixture.
- Full journey: 50 Chromium assertions (desktop + phone, including two populated print PDFs); 48 WebKit assertions (desktop + phone; WebKit does not provide Playwright PDF export).
- Covers upload, confirmation, invalid/valid family completion, guided member questions, each prerequisite, another case updated later, reload, issues, tree, checklist actions/undo, print, finished state and reopening the checklist.
- Existing browser journey: 98 assertions. Accessibility: 18 screens/states, zero serious or critical issues. Type checks/build and 39 web tests pass.
- CI adds the full journey at desktop and phone sizes to the existing browser job.

WebKit local HTTP fixture tests remove only `upgrade-insecure-requests` from the navigation response in the test harness, because WebKit otherwise upgrades HTTP loopback assets to nonexistent HTTPS endpoints. All other CSP rules remain. Production CSP is unchanged; live staging uses HTTPS.

Screenshots, local print PDFs, logs and private live-test scaffolding remain ignored under `.local/full-journey/`. Credentials are never written into tests, screenshots or reports.

This is browser-engine and viewport testing, not testing on a physical iPhone.
