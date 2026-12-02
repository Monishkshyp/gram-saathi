# Changelog
## Unreleased
- 2026-12-01: Repository prepared for public release: README rewritten, SECURITY.md added, legacy note added, history and issues scanned for secrets (none found), merged branches removed.
- 2026-11-29: Staging release: auth logout hardening, deletion durability (migration 0007), PMAY-G rule corrections; live evidence in docs/evidence/.
- 2026-11-28: Repository created. Added audit, read-only live Supabase schema export, live Wix manifest and index.html, architecture decisions, roadmap v4, tracker source.

## Unreleased
- Saathi Mitra (helper mode): a CSC operator, SHG member or volunteer can run many families' cases from one account. New `/helper` page lists every family with its next step, blockers and consent; "Office trips" groups families whose next step is at the same office; "Send to family" shares the next step over WhatsApp (no IDs or phone numbers). Each family's consent is recorded on their behalf (who, relation, spoken/signed/thumbprint, notice version) and can be withdrawn but never edited; in helper mode the server refuses to store or AI-read a family's papers until it exists. Migration 0008 adds `profiles.helper_mode/helper_org` and `family_consents` with RLS. Guests see three sample families.
- Home page restyled to match the archived Wix site: cream page, deep-green hero with India map, network lines and Gस hub, green closing banner. Before/after screenshots in `docs/evidence/ui-parity/`.
- Guided navigation: homepage "What do you need today?" task cards and 3-step explainer; dashboard now leads with a "Your next step" card and two numbered paths (Understand my land / Plan my home) in plain questions; sidebar grouped with icons and ticks; Back/Next bar on every screen.
- Sahayak is a small helper that rests at the screen edge; no automatic pop-ups, one short hint on hover or keyboard focus, click to open the chat.
- Home: restored the two photos on the Land Clarity / Land to Home cards; new looping hero animation drawn in code (farmer, Sahayak, scanned paper, next step); cards slide up on scroll. Sahayak doodle redrawn smaller and more formal; after the close button it returns from the other side after 6-8 s.
