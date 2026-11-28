# Source of truth map — 2026-11-28
| Artifact | Authoritative source today | Evidence | Gap |
|---|---|---|---|
| Backend code (live) | Repo `gram-saathi-ask-saathi-backend`, branch `render-gemini-saathi` @ 6679f8b | Render live deploy commit = 6679f8b3e9c0 (**verified match**) | `main` is older/different (GS-026) |
| Backend env/config | Render dashboard | not readable | record via you (GS-102) |
| Database schema | Live Supabase | exported read-only | only 2 migrations in history; baseline file is a reconstruction |
| Frontend app bundle | Wix upload `assets/index-BfIyBlEu.js` (633,257 B, sha256 749fee31…2225) | hash recorded | not proven to equal any repo build; CI artifact build of branch `lovable-wix-static-export`/Lovable export needs hash comparison |
| Overlay scripts/styles | Wix upload only | hashes in MANIFEST | **contents not yet copied** (GS-001 open) |
| index.html | Wix upload | saved byte-exact, hash verified | — |
| Local Mac working files | Unknown | no folder connected | you decide (D6) |

How the page boots (verified from `persistence.js`): index.html loads supabase-js from jsDelivr, then overlay scripts; `persistence.js` signs in via Supabase, loads the case from the Render API, and **only then dynamically imports the main bundle**. So the bundle and `persistence.js` are a tightly coupled pair.

**Ways to finish the byte-exact copy (needs one action from you, pick one):**
1. Add your Mac folder in the Claude desktop app; I trigger browser downloads of all 13 files into it and verify hashes; or
2. In the Wix dashboard, export the headless site's files; or
3. I re-type each file from the browser (works for small files; error-prone for 76 KB `india-network.js`; hash-verified, expensive).
Recommended: 1.
