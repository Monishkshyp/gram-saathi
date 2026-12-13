# Mobile navigation follow-up — 13 December 2026

The user's physical iPhone screenshots exposed uneven bottom-tab icon/label alignment and inline expansion of More and Menu. Both controls now use accessible modal bottom panels over the current page, with a backdrop, a large close target, focus containment and focus restoration. Dismissal works by close button, outside click and Escape. Resizing to desktop closes the panel and restores desktop settings.

The bottom bar has five equal columns with separate fixed icon and label rows, shorter visible names and full accessible names. More separates land review from home planning. Locked links close More before opening the prerequisite explanation, and cancel returns focus to More. The Ask button clears the safe area and tab bar.

Frontend only: no API, database, authentication logic, WhatsApp or speech changes.

Validation:
- Type checking, production build, repository and whitespace checks pass; 39 web unit tests pass.
- `scripts/e2e/mobile-navigation.mjs`: 24 assertions each in Chromium and WebKit, including widths 320, 390, 430 and 768, English/Hindi, keyboard focus, reduced motion, viewport containment, URL/scroll preservation and prerequisite behavior.
- `scripts/e2e/full-journey.mjs`: 48 assertions across desktop and phone, synthetic upload through final checklist, against the local test server with mocked AI.
- Screenshots retained locally under `.local/mobile-navigation/` (More and Menu, both browser engines).

The browser checks use phone-sized Chromium and Safari's WebKit engine. They are not a physical iPhone test. Final deployment and live smoke results are reported in the chat.
