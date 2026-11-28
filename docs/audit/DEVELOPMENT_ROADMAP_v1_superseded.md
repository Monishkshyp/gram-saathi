# Gram Saathi — Development Roadmap

Baseline: audit of 28 Nov 2026. IDs refer to `MASTER_CHECKLIST.md`.
Tasks are ordered by **dependency**, not by category. I don't know the hackathon date, so there are no calendar dates: effort is sized S / M / L, and the plan has gates so you can stop at any gate with a working product.

## Working rules (apply to every phase)

1. **Never test on live.** Use the staging path from GS-101.
2. **One change at a time, with your approval,** then verify, then update the tracker.
3. **Live Wix is only updated from a tagged repo build** (GS-103). No hand edits on Wix.
4. **Every task ends with its acceptance test,** not with "code written".
5. **Keep a rollback:** before each live release, note the previous Wix upload and the previous Render deploy ID.
6. No secrets in chat, repo or frontend. Dashboards and keys stay with you.

## Decisions I need from you

| # | Decision | Why it matters | Blocks |
|---|---|---|---|
| D1 | Hackathon date and demo format (live, recorded, judges on their own devices?) | Sets how much of Phase 7 is essential | planning |
| D2 | AI provider to stand behind (OpenAI today) | Cost, latency, Indian-language quality, honesty of labels | GS-006 |
| D3 | Keep the JSON blob, or normalize tables? (recommended: keep, normalize only documents, extractions, land record) | Scope of Phase 2–3 | GS-008, GS-009 |
| D4 | Pay for an always-on Render instance for the demo window? | Cold-start fix | GS-005 |
| D5 | Which 3 languages to promise and test | Honest multilingual claim | GS-023 |
| D6 | Is the latest frontend work on your computer, in Lovable, or only on Wix? | Source of truth | GS-001 |

---

## Dependency map

```
GS-102 ─┐
GS-001 ─┼─> GS-103 ─> GS-101 (staging) ─┬─> GS-002, GS-013, GS-004 ─> GS-015
GS-003 ─┘                               ├─> GS-007, GS-006
                                        └─> GS-009 ─> GS-008 ─> GS-104 ─> GS-105 ─> GS-107
GS-016, GS-017 ─> GS-018 ───────────────────────────┘
GS-014 (tests) runs alongside from Phase 3 and finishes in Phase 6
```

---

## Phase 1 — Critical fixes and architectural reconciliation
*Goal: nothing is lost, nothing can be abused, we can change things safely.*

- [ ] **GS-102** Record live configuration (non-secret) — MK — S
- [ ] **GS-001** Snapshot all live Wix files into a repo branch with hashes; read each raw — Claude + MK — M
- [ ] **GS-103** Agree the workflow: repo → CI build → upload to Wix — MK + Claude — S
- [ ] **GS-003** Enable leaked-password protection; check password length and email confirmation — MK — S
- [ ] **GS-101** Staging: second backend service, separate Supabase test project, local frontend build — MK + Claude — M
- [ ] **GS-002** Lock CORS to the Wix origin; per-IP limit using forwarded IP; daily cap; provider spend limit — Claude + MK — M
- [ ] **GS-031** Decide whether the older Render service becomes staging — MK — S

**Gate 1:** a fresh clone rebuilds the live site's file set (hash match); staging works; spend limit and password protection are on.

## Phase 2 — Authentication and database integration
*Goal: knowing exactly how data moves and who can see it.*

- [ ] **GS-013** Two-user access test on staging — Claude + MK — M
- [ ] **GS-012** Bucket size and type limits — MK — S
- [ ] **GS-010** Review `persistence.js` raw: conflicts, offline, shared-device sign-out — Claude — M
- [ ] **GS-011** Identify the caller of `/api/ask` — Claude — S
- [ ] **GS-009** Decision D3 recorded — MK + Claude — M

**Gate 2:** written statement of how login, sync and access control behave, with the tests that prove it.

## Phase 3 — Core functionality and end-to-end workflows
*Goal: one journey that never breaks.*

- [ ] **GS-016** Source or label the instalment schedule — Claude — M
- [ ] **GS-017** Verify PMAY-G rules, derive "hilly" from the state — Claude — M
- [ ] **GS-021** One calculator — Claude — M
- [ ] **GS-014 (part 1)** Tests for calculator, PMAY screening, money plan, issue rules — Claude — M
- [ ] **GS-104 (part 1)** Journey without AI: sign up → case → manual entry → issues → roadmap → money → packet → sign out/in — Claude — M

**Gate 3:** the non-AI journey passes three times in a row on staging.

## Phase 4 — AI intelligence and document processing
*Goal: Ask Saathi and the scanner earn their place in the demo.*

- [ ] **GS-004** Use history and full case context — Claude — M
- [ ] **GS-007** Flag degraded answers — Claude — S
- [ ] **GS-006** Truthful provider labels (after D2) — MK + Claude — S
- [ ] **GS-015** Real streaming — Claude — M
- [ ] **GS-008** Save extraction, set type and status, confirm into the case — Claude — L
- [ ] **GS-018** Official-source knowledge pack with citations — Claude — L
- [ ] **GS-020** Measure latency (chat and scan) — Claude — S
- [ ] **GS-104 (part 2)** Add upload → AI read → confirm to the journey — Claude — M

**Gate 4:** full journey with a synthetic jamabandi works end to end on staging; a 20-question evaluation set gives cited or refused answers.

## Phase 5 — UI/UX, accessibility and performance

- [ ] **GS-022** Accessibility audit and fixes — Claude + MK — M
- [ ] **GS-023** Language and voice matrix, tested by native speakers (D5) — MK + ChatGPT — M
- [ ] **GS-027** Load test on a throttled phone profile — Claude — M
- [ ] **GS-028** Wire or relabel Document Rescue — MK — S
- [ ] **GS-025** Region decision with measured numbers — MK — S

**Gate 5:** accessibility and speed numbers recorded; unsupported languages hidden.

## Phase 6 — Security, testing and reliability

- [ ] **GS-014 (part 2)** Handler tests with mocked providers, scan tests, CI that runs everything; delete the stale workflow — Claude — L
- [ ] **GS-019** Privacy notice, consent before scan, delete-my-data, retention — MK + Claude — M
- [ ] **GS-024** Uptime check and request-id logging — Claude + MK — S
- [ ] **GS-026** Fix package scripts, README, `.env.example` — Claude — S
- [ ] **GS-029** Minimal `/health` — Claude — S
- [ ] **GS-032 / GS-030** Rename folder on `main`; set Wix regional settings — Claude / MK — S

**Gate 6:** CI is green on real tests; delete-my-data works; alerts reach you.

## Phase 7 — Hackathon demonstration and presentation

- [ ] **GS-005** Cold-start fix: paid always-on instance, or warm-up checklist plus "waking up" message (D4) — MK — S
- [ ] **GS-105** Demo data kit and one-click reset — Claude — M
- [ ] **GS-106** Claims-versus-evidence table for the deck — MK + Claude — S
- [ ] **GS-107** Demo script, backup recording, slow-network plan; rehearse twice — MK — M
- [ ] **GS-108** Judge Q&A sheet — MK + Claude — S
- [ ] **GS-109** Pilot plan, labelled "proposed" — MK — M
- [ ] Release freeze: no new features in the last days; only fixes with a rollback ready

**Gate 7:** two clean rehearsals on the real device and network you will use.

## Phase 8 — Post-hackathon scalability and future development

- Move to a Mumbai-region database if latency matters (new project and migration).
- Real retrieval over official documents, with change monitoring for scheme rules.
- Normalize more tables; family sharing using the existing membership model.
- Google and phone-OTP login, designed for low-literacy users.
- Offline-friendly mode, WhatsApp or voice-call access for users without smartphones.
- State-by-state land-record terminology packs, reviewed by people who know each state.
- Legal and privacy review before any real-user launch; partnership with an NGO, panchayat or Common Service Centre for a supervised pilot.
- Durable rate limiting and abuse protection; cost dashboards.

---

## If time runs short

Do these in this order and stop wherever you must: **GS-001 → GS-003 → GS-002 → GS-005 → GS-004 → GS-106 → GS-107.** That gives you a safe, honest, rehearsed demo even without the document pipeline.

---

## Addendum — Modernization overlay (proposal, 28 Nov 2026)

Two tracks; details and estimates in `MODERNIZATION_PLAN.md`.

- **Track 1, demo safety (≈ 7–10 days)** on the existing system: GS-001 → 003 → 002 → 005 → 004/007/006 → 106 → 107. Unchanged from "If time runs short".
- **Track 2, strangler migration (≈ 39–51 working days in total):**
  - M0 backups, staging, baseline migration (GS-201, 204, 211) — 4–6 d
  - M1 Fastify/TS skeleton (GS-203, 216) — 3–4 d
  - M2 auth verification, authorization, cross-user tests (GS-205, 206) — 5–6 d
  - M3 normalized persistence, client, wiring (GS-207, 208) — 8–10 d
  - M4 AI service layer (GS-209) — 5–7 d
  - M5 document pipeline (GS-210) — 6–8 d
  - M6 same-origin hosting, cutover rehearsal and approved cutover (GS-202, 214) — 4–5 d
  - M7 tests, docs, new private repo (GS-215) — 4–5 d
- Gate rule: no production change before staging verification and your explicit approval; originals stay intact until then.
- New decisions: D7 auth (keep Supabase Auth), D8 hosting/origin, D9 track order. D3 is now answered: use the normalized tables.
