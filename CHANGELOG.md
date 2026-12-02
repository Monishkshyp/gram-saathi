# Changelog
## Unreleased
- 2026-12-01: Repository prepared for public release: README rewritten, SECURITY.md added, legacy note added, history and issues scanned for secrets (none found), merged branches removed.
- 2026-11-29: Staging release: auth logout hardening, deletion durability (migration 0007), PMAY-G rule corrections; live evidence in docs/evidence/.
- 2026-11-28: Repository created. Added audit, read-only live Supabase schema export, live Wix manifest and index.html, architecture decisions, roadmap v4, tracker source.

## Unreleased
- Home page restyled to match the archived Wix site: cream page, deep-green hero with India map, network lines and Gस hub, green closing banner. Before/after screenshots in `docs/evidence/ui-parity/`.
- Guided navigation: homepage "What do you need today?" task cards and 3-step explainer; dashboard now leads with a "Your next step" card and two numbered paths (Understand my land / Plan my home) in plain questions; sidebar grouped with icons and ticks; Back/Next bar on every screen.
- Sahayak is a small helper that rests at the screen edge; no automatic pop-ups, one short hint on hover or keyboard focus, click to open the chat.
- Home: restored the two photos on the Land Clarity / Land to Home cards; new looping hero animation drawn in code (farmer, Sahayak, scanned paper, next step); cards slide up on scroll. Sahayak doodle redrawn smaller and more formal; after the close button it returns from the other side after 6-8 s.
- Simple mode at /simple: Hindi first, no sign-in, four big situation buttons, three steps with where/how long/what to carry, tick-off list, read-aloud and WhatsApp share, helplines. Uses the same tested roadmap rules as the full app on a generic example case; nothing is saved. Linked from the home hero and the Start section.
