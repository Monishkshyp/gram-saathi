# Floating phone navigation — 13 December 2026

The follow-up physical iPhone screenshots showed that fixed-size browser emulation had missed clipping when Safari's visible viewport differs from the layout viewport. The five-item edge-to-edge bar was also too crowded, and floating Ask covered the active journey card.

Changes:
- A compact floating four-item dock (Home, Documents, Family, More), with a selected pill, clear labels and equal targets. The office checklist remains in the journey and is also listed in More.
- The dock renders in a body portal, outside page transforms/stacking contexts. Its containing layer tracks `visualViewport.height` and `offsetTop` on resize and scroll, with a window-size fallback.
- Menu and More use bounded modal windows. Only the body scrolls; title, close and Done controls stay outside that scrolling body. State and language have visible labels, and selects use 16px text to avoid iOS focus zoom.
- Ask is available in the mobile header instead of covering the case. Its existing chat window also fits the visible viewport. Voice remains opt-in.
- Prerequisite dialogs follow the visible viewport too. Existing prerequisite rules, saved cases and desktop navigation are retained.

Validation before release:
- Production build, typecheck, 39 web unit tests and repository/whitespace checks.
- `mobile-navigation.mjs`: 29 assertions each in Chromium and WebKit: modal behavior, focus, locks, labels, accessibility, reduced motion, Sahayak and responsive navigation.
- `phone-viewport.mjs`: 46 assertions each in Chromium and WebKit. Actual viewport sizes 320x568, 390x844, 430x932 and 844x390, forward/reverse scrolling, and a test-only visible-viewport model for browser chrome and keyboard/panning (layout viewport deliberately unchanged). Tests cover resizing an open menu, reaching its last action and visible close/Done controls.
- Existing full upload-to-checklist, general browser and accessibility suites run separately and in CI.

The simulated viewport model is test-only and is not a physical iPhone run. No API, database or WhatsApp changes. Screenshots and logs are kept locally in `.local/floating-navigation/`. Deployment and live smoke results are reported in the chat.

CI caught a transient 320px overflow from the desktop state selector before React handled the breakpoint event. CSS now hides the inline desktop controls immediately at the mobile breakpoint and constrains their intrinsic width. The viewport regression deliberately delays that event to assert containment before React updates.
