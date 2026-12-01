# Legacy → rebuilt application: feature parity (2026-11-29)

Compared: the archived live Wix bundle (`legacy/wix-live/`, main bundle `assets/index-BfIyBlEu.js` + five overlay scripts) against `apps/web` + `packages/domain`.
Method: read each overlay script; searched the old bundle for module ids, scheme registry entries and feature keywords; checked each against the new source. Evidence column names the file or test that proves the new behaviour. "Not restored" means a deliberate decision, with the reason.

| Legacy feature | Where it lived | Now | Evidence |
|---|---|---|---|
| Record scan: AI reads every field, per-field provenance | main bundle | **Ported**, server-side, consent-gated, nothing written before review | `ui.mjs` "NOTHING written to the land record before confirmation" |
| Document Rescue (quality score, enhance, re-scan) | `document-rescue.js` (overlay) | **Ported** to React (`lib/rescue.ts`, `Rescue.tsx`) | `rescue.test.ts`; `ui.mjs` Rescue checks |
| Guided record review (step-by-step field check) | `guided-record.js` (overlay) | **Ported** (`GuidedReview.tsx`), nothing hidden permanently | `GuidedReview.test.ts`; `ui.mjs` guided-review checks |
| India state map | `india-network.js` (overlay, DOM injection with a MutationObserver) | **Ported** (`IndiaMap.tsx`): same 36 outlines, drawn by React, click or keyboard select, coverage taken from the state table. The hero now also carries the decorative network lines and Gस hub (`HeroMap.tsx`); lines are bright only for states the app has researched | `IndiaMap.test.ts`; `ui.mjs` map checks; `a11y.mjs` "home (with map)" |
| Family, ID-name mismatch, issues, ownership graph | main bundle | **Ported** (`Family`, `Issues`, `Graph`) | `golden.test.ts` |
| Roadmap, read aloud in Hindi | main bundle | **Ported** (`Roadmap.tsx`, `speech.ts`) | source |
| Money plan, land value (circle rate kept apart from market range) | main bundle | **Ported and corrected** (exact acre constant; instalments labelled illustrative) | `golden.test.ts`, `calc.test.ts` |
| Approve: consent checklist, case packet, print, WhatsApp | main bundle | **Ported** (`Approve.tsx`, `packet.ts`) | source |
| PMAY-G first look | main bundle | **Ported and corrected** to the official summary; hill/NE rate derived from state | `pmay.test.ts`, `PMAY_FACTS.md` |
| Ask Saathi (chat, streaming, voice in/out, memory) | main bundle; `sahayak-widget.css` (no JS ever deployed) | **Ported and strengthened**: server memory, genuine streaming, sources, refusal without official source, verified figures | `ai.test.ts`, `grounding.test.ts`, `calc.test.ts` |
| Case persistence | `persistence.js` (localStorage + whole-blob PATCH, last-write-wins, data stays after sign-out) | **Replaced** by the API with versioned writes and no case data in browser storage (intentional, #25, #36) | `isolation.test.ts`, `ui.mjs` "no case or chat data in browser storage" |
| "Clear your case from this device in one tap" (homepage card) | `homepage-refresh.js` | **Not needed**: nothing is stored on the device. Replaced by delete-case and delete-account | `privacy.test.ts` |
| Homepage look: cream page, deep-green hero, India map with network lines and hub, "India network" badge, Gस logo mark, green closing banner | `homepage-refresh.css`, `india-network.css` | **Ported** (`HeroMap.tsx`, `.paper`/`.hero-green` theme in `styles.css`). Deliberately not copied: the logo and Sahayak avatar images hosted on Wix (not downloadable here), the old "Land & housing" label (now PMAY-G), the claim-style hero stat | side-by-side screenshots in `docs/evidence/ui-parity/`; `a11y.mjs` home: 0 violations |
| Provider-label hiding, "Ask Saathi" renaming by DOM regex | `persistence.js` | **Dropped on purpose**: the real provider is named in the consent notice | `AiConsent.tsx` |
| **Scheme finder across 10 schemes** (PMAY-G, PMAY-U 2.0, SVAMITVA, Haryana Rural Awas Extension, Haryana Urban Awas, Haryana EWS housing, DILRMP, NAKSHA, Haryana Land Pooling, DDJAY), each with eligibility, documents, next step, source link | main bundle (`schemes` registry + `scheme_profile` inputs) | **NOT restored. Blocked on official sources.** Only PMAY-G is screened. | see below |

## Why the other nine schemes were not restored

The old registry states eligibility thresholds and amounts (for example an income limit for the Haryana rural plot scheme and a PMAY-G construction-assistance figure for Haryana that differs from the PIB figure now in `PMAY_FACTS.md`). None of those statements has been checked against the official page it cites, and the standing rule for this project is that scheme rules are not shown unless they trace to an official source. Re-adding the text would put unverified rules back in front of families.

To restore it safely, per scheme: (1) read the official source named in the registry, (2) record rule, value, jurisdiction, date and URL in a fact table like `PMAY_FACTS.md`, (3) add boundary tests, (4) add the entry to the Sahayak knowledge pack so answers are cited. The backend already accepts a `scheme_profile` module input (`MODULES` in `apps/api/src/modules/cases/routes.ts`); the web store does not load or save it yet. Tracked as a follow-up on #66.

## Overlay mechanics that were deliberately not reproduced

`india-network.js`, `homepage-refresh.js`, `guided-record.js` and `document-rescue.js` all worked by watching the page with a `MutationObserver` and editing React-owned DOM by class name and text. The rebuilt components render the same information from state, so a React re-render can no longer undo them.

## Media added 2 Dec 2026
- `apps/web/public/img/land-clarity.jpg`, `land-to-home.jpg`: the two card photos from the old Wix site, cropped from a screenshot MK supplied (the originals sit on Wix servers that the build environment cannot reach). They look AI-generated; MK to confirm he is happy to use them publicly.
- Hero animation (`HeroScene.tsx`): a 12-second looping SVG/CSS story drawn in code (unsure farmer, Sahayak arrives, paper scanned, fields appear, next step, GramSaathi mark). It follows the storyline of MK's AI-made film but contains none of its footage; the film itself is not on the site. All values in it are made-up sample data.
