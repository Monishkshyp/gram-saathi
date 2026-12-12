# Homepage viewport correction — 12 December 2026

Branch: `codex/homepage-viewport-refinement`, based on staging `751224d` (includes Claude's WhatsApp fixes). No backend/WhatsApp changes. Not deployed by this change.

## Recording evidence

Reviewed the supplied 14.18-second iPhone recording visually (no audio analysis).
- Around 1.4 seconds: the scrolling hero's opaque gradient has a hard bottom edge across the Earth.
- Around 4.3 seconds and again near the footer: the light app/root background shows underneath the photographic scene and in Safari's bottom browser area.
- Initial mobile composition: the oversized globe competes with the large title and long stacked actions.

## Fix

- The homepage sets a dark root/body background and a matching temporary `theme-color`, restoring the prior theme on unmount. Workspace/privacy colors are not changed.
- Fixed visual layers use `100dvh`; the WebGL drawing buffer measures the canvas itself and observes its size plus visual-viewport resize. Photo framing measures its layer instead of assuming `innerHeight`.
- Move the hero's shading from a scrolling header rectangle to a fixed full-viewport scrim whose opacity follows chapter progress. The header has no background image, eliminating that hard moving edge.
- The header plus navigation fill one dynamic viewport. Mobile typography/actions are more compact, and the smaller globe has its own upper visual area. Small-screen primary action reads “Start my case” (Hindi equivalent supplied).
- Later informational sections have a consistent dark backdrop, retaining the Earth/India/farmland photographs and story. Existing opt-in voice behavior is unchanged.

Changed implementation files: `EarthHome.tsx`, `earth.css`, `photoGround.ts`, `scene.ts`, all under `apps/web/src/components/home/earth/`.

## Verification

Production web build, web TypeScript check, repository check and 33 frontend unit tests passed.

Existing local browser regressions: proof checker 42 assertions passed; voice 10 assertions passed. These use synthetic/fake services and do not retest real model calls, email or private cloud storage.

New `scripts/e2e/home-viewport.mjs` exercises widths 320, 390, 402, 768, 1280 and 1440, each with normal, Hindi, reduced-motion and unavailable-WebGL settings. It changes the viewport height repeatedly and scrolls forward/reverse through the whole page. Assertions check dark root/theme metadata, canvas coverage/no sideways overflow, first-screen fit where feasible, no scrolling hero background rectangle and no page errors. 492 assertions passed, zero failed. The results are in `.local/viewport-refinement/viewport-results.json`.

Evidence screenshots: `.local/viewport-refinement/finished-hero-{width}.png`.

The local changes were also visually inspected in the in-app desktop browser during scrolling. This establishes browser rendering and simulated viewport changes, not a physical iPhone Safari retest. Safari's native toolbar/rubber-band behavior still needs the owner to repeat the recorded journey after deployment; do not call that manually verified before it happens.

No main branch, production/Wix service, database, credentials or WhatsApp settings changed. A deployment requires approval under the existing operating instructions.
