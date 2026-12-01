# Old production baseline (recorded 2026-11-29, read-only)

Purpose (issue #14): prove, from now on, that the original production was not changed by the rebuild, and keep a record of what "unchanged" means. Nothing below was modified; everything was read through the Render and Supabase read APIs.

## Render (workspace tea-dbpkcd67bikc73cmjghg)
| Service | Branch | Region | Last deploy (live) | Commit | Service last updated |
|---|---|---|---|---|---|
| `gram-saathi-gemini-api` (the live API behind the Wix site) | `render-gemini-saathi` (autoDeploy on commit) | Singapore | `dep-dc0ur6e417fc73b0j6r0` | `6679f8b` "Use the configured AI provider for document vision scans", 2026-11-21 19:14 UTC | 2026-11-21 |
| `gram-saathi-ask-saathi-backend` (older service) | `main` | Oregon | `dep-dbq78me7bikc738mrjq0` | `56a82c9` "Fix Ask Saathi provider timeouts and preserve profile context", 2026-11-11 13:57 UTC | 2026-11-11 |

The rebuild's own service is a separate one: `gram-saathi-staging` (branch `staging`, repo `Monishkshyp/gram-saathi`, created 2026-11-28 22:51 UTC).

## Supabase
| Project | Ref | Created | Migrations |
|---|---|---|---|
| Old production | `qoaxheusmnizypafihfb` | 2026-11-15 | `20261115055249 initial_gram_saathi_schema`, `20261115055341 index_initial_gram_saathi_foreign_keys` (2 only) |
| New (rebuild) | `ijulntuscdgmtgvwtbwi` (gram-saathi-v2) | 2026-11-28 | 0001–0007 in the repo ledger |

## What this proves, and what it cannot
- The old services have no deploy after 2026-11-21, which is before the rebuild started (2026-11-28 23:16 UTC first commit). The old Supabase project still has exactly its two original migrations. No commit was pushed by this work to `render-gemini-saathi` (the old backend repo is a different repository and was never given access in this work).
- It cannot prove the absence of non-deploy changes (environment variables, dashboard settings, data rows) on the old services, because no "before" snapshot existed. From this point it is a baseline: compare any later listing with this table.
- The old production project's data was not read or written by this work.
