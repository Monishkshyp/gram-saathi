# legacy/

Archived, read-only copy of the earlier **Wix-hosted** Gram Saathi site (the bundle that was live before the rebuild), kept for reference and for the parity comparison in `docs/inventory/LEGACY_PARITY.md`. It is not part of the new application and is not built or tested here.

- `wix-live/SHA256SUMS` lists the recovered files with checksums.
- The scripts contain the old site's *public* client configuration (a Supabase project URL and publishable key and an API URL). Those values were already visible to anyone opening the old live site and are not secrets; the rebuild uses a different Supabase project.
