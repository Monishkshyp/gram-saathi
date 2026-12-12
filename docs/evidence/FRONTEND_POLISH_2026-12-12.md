# Frontend polish review — 12 December 2026

Branch: `codex/frontend-polish`, based on frozen staging `ed6b5ca`.
Local implementation only. No merge, push, deployment, migrations, backend changes, WhatsApp changes or paid AI calls.

## Changes and reasons

- `apps/web/src/components/home/earth/EarthHome.tsx`: a scroll/resize frame driver shared by HTML and photographic overlays, independent of WebGL readiness; reversible case-card reveal; measured navigation height; eager incoming imagery; short-screen Sahayak navigation launcher.
- `apps/web/src/components/home/earth/scene.ts`: camera follows actual scroll rather than a trailing interpolation; continuous mobile camera framing instead of altitude threshold jumps; reduced-motion removes camera travel and spin; only reveal the canvas after its first draw.
- `apps/web/src/components/home/earth/photoGround.ts`: incoming photograph is framed to its final sticky safe zone before becoming visible; one scroll-linked fade over the opaque outgoing scene (no source-over dip into black); image-readiness fade; reserve measured parcel-label height; no minimum scale that can overflow a tiny slot.
- `apps/web/src/components/home/earth/earth.css`: measured navigation clearance, separate rows for parcel/cards/attribution and room for Sahayak; opaque navigation prevents passing text showing through it. Short/landscape screens use normal document flow with every explanation visible, with Sahayak in a navigation slot instead of floating over paragraphs. Existing photographs, palette and story retained.
- `apps/web/src/components/app/SaathiGuide.tsx`: remove automatic speech effect and automatic-speech toggle. A saved guide preference does not authorize playback. Explicit Play/Stop in compact and expanded modes; cancel speech/listening when the screen or language changes or the guide unmounts.
- `apps/web/src/components/app/ui.tsx`, `apps/web/src/lib/case/speech.ts`: shared read-aloud buttons show Play/Stop state; completion/error/cancellation resets state; stale utterance callbacks cannot stop a newer reading; cleanup on unmount.
- Unit regressions: `photoGround.test.ts`, `speech.test.ts`.
- Browser regressions/evidence: new `scripts/e2e/frontend-polish.mjs`; update `scripts/e2e/voice.mjs` to assert silent entry and user-triggered Hindi playback; fix the pre-existing hard-coded /tmp fixture path in `scripts/e2e/ui.mjs` so it uses the actual OS temporary directory on macOS.

## Validation

- Clean lockfile installation (`npm ci --ignore-scripts`), full workspace type check, production web build: passed. No package manifests or lockfile changed.
- `npm test`: 107 domain tests passed; API 140 passed, 3 skipped; 33 web tests passed. The 3 skips are the real PostgreSQL pool/role tests in `pg-pool.test.ts` because no `TEST_DATABASE_URL` was supplied. Other local database tests use the repository's local test harness; no Supabase staging data was touched.
- Existing browser journey: 91 assertions passed against the real built frontend and local fake-auth/fake-AI server. Covers auth screens, consent, synthetic upload and extraction confirmation, PDF preview and its deliberate error path, Document Rescue, Sahayak streaming/history, case isolation/switching, India map and connection retry. Expected HTTP refusal/error-path console messages and the intentionally unreadable PDF warning were logged; no CSP assertion failed. This does not verify real email delivery, real OpenAI extraction, or live Supabase storage.
- Proof-checker browser journey: 42 assertions passed, including desktop/mobile, Hindi, exact fractions, omitted heirs, expert-review boundaries and partition-area examples.
- Voice browser journey: 10 assertions passed with recorded/stubbed speech APIs, including silent entry, explicit Hindi Play, chunking, mic failures and spoken navigation. This does not establish actual audio quality or real mic permissions on a phone.
- Frontend-specific browser sweep: 242 assertions passed (0 failed); see `.local/frontend-evidence/results.json`. Viewports: 1440×900, 1280×720, 1024×768, 768×1024, 390×844, 320×568, 844×390. Includes English/Hindi, reduced motion, simulated unavailable WebGL, forward/reverse story stages, fast wheel scrolling, no horizontal overflow, layout clearance, source-over composition, stable incoming-photo framing, silent login/mount/reload/navigation, Play/Stop/completion and route cleanup. Short-screen chat launcher verified without submitting a chat message.

## Before/after evidence

Generated locally from separate frozen-baseline and changed builds:

- `.local/frontend-evidence/before-desktop-hero.png`, `after-desktop-hero.png`
- `.local/frontend-evidence/before-desktop-story.png`, `after-desktop-story.png`
- `.local/frontend-evidence/before-mobile-hero.png`, `after-mobile-hero.png`
- `.local/frontend-evidence/before-mobile-story.png`, `after-mobile-story.png`
- Additional Hindi screenshots at desktop, narrow phone and landscape dimensions.

These files stay local (not committed); their absolute paths are supplied in the review handoff. No supplied screen recording was available in this checkout; the frozen build was used as the reproducible before reference.

## Reproduce

Use a separate baseline checkout at ed6b5ca, install its locked dependencies and build its web app. Run its local fake server with PORT=3112. In this checkout build the web app, then run the fake server with PORT=3111. Restart the server after rebuilding: it reads the built index at startup.

Use the Playwright version in CI (1.63.0) with its Chromium browser, then run:

```
node scripts/e2e/frontend-polish.mjs
BASE=http://localhost:3111 node scripts/e2e/voice.mjs
BASE=http://localhost:3111 node scripts/e2e/proof.mjs
```

Run `ui.mjs` against a freshly started fake server; its disposable account/consent state must be clean. `BASE`, `BEFORE` and `EVIDENCE` override the sweep's defaults.

## Remaining manual checks and release limits

- Physical iPhone Safari/Android scrolling, dynamic browser bars, actual Hindi speech/Play/Stop and microphone behavior remain unverified for this branch. Automated responsive Chromium is not physical-device verification.
- WebGL unavailability is simulated in browser tests; GPU/driver-specific failures require device checks.
- Owner should inspect the local before/after evidence and approve a staging deployment before this branch is merged or deployed. Frozen ed6b5ca remains unchanged.
