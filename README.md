# Gram Saathi

Land records, inheritance and housing-scheme assistant for rural Indian families. **Private repository.** This is the production-oriented rebuild (Fastify + TypeScript + PostgreSQL + Supabase Auth, one Render origin). The original hackathon prototype remains in `Monishkshyp/gram-saathi-ask-saathi-backend` and on its live Wix site, untouched, as the fallback.

**Status (28 Nov 2026):** planning and recovery. No new application code yet. Evidence-labelled audit in `docs/audit/`, decisions in `docs/adr/`, tracker in GitHub Issues (source: `scripts/tracker/issues.json`, rendered to `docs/MASTER_CHECKLIST.md`).

| Open | |
|---|---|
| Roadmap and milestones | [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) |
| Architecture decisions | [docs/adr/DECISIONS.md](docs/adr/DECISIONS.md) |
| Master checklist | [docs/MASTER_CHECKLIST.md](docs/MASTER_CHECKLIST.md) |
| Production config record (non-secret) | [docs/inventory/PRODUCTION_CONFIG.md](docs/inventory/PRODUCTION_CONFIG.md) |

Rules: synthetic data only in dev/tests; never commit `.env`, keys, dumps or real documents (`npm run check:repo` will enforce this once the toolchain lands); the old production project, accounts and documents are a read-only backup.
