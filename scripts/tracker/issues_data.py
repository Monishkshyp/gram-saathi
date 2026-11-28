# Source of truth for the tracker. Run: python3 sync_issues.py --render (docs) | --create (GitHub, needs gh auth)
# fields: id, title, P (0-3), M (MUST/SHOULD/POST), ms (1-3), areas, deps, accept, verify, eng (engineering days), ev (evidence), note
I = []
def add(id, title, P, M, ms, areas, deps, accept, verify, eng, ev, note=""):
    I.append(dict(id=id, title=title, P=P, M=M, ms=ms, areas=areas, deps=deps, accept=accept, verify=verify, eng=eng, ev=ev, note=note))

# ---------- Foundation and recovery ----------
add("GS-001","Recover live Wix files into legacy/ and verify hashes",0,"MUST",1,["frontend","infra","hackathon"],[],
 "All 13 served files (index.html, 2 bundles, 5 overlay JS, 5 CSS... see legacy/wix-live/MANIFEST.md) saved under legacy/wix-live with SHA-256 equal to the manifest.",
 "`sha256sum -c` output committed; manifest and files in git.",0.5,"Verified (hashes captured; contents pending file transfer)","Hashes and index.html done; 12 file bodies need transfer from the Mac Downloads folder.")
add("GS-201","Preserve the original production: backups, no changes",0,"MUST",1,["infra","security"],["GS-001"],
 "Original repo, Render services, Supabase project and Wix site unchanged; schema export and Wix files stored in this repo; no commit pushed to branch render-gemini-saathi.",
 "Render deploy ids before/after identical; Supabase migration list unchanged; written note in docs/inventory.",0.1,"Verified in progress")
add("GS-223","Monorepo scaffold, toolchain, CI and repository hygiene scan",0,"MUST",1,["infra","tests"],[],
 "Node 24, npm workspaces (apps/api, apps/web, packages/*), TypeScript strict, `npm ci`, `npm test`, `npm run build`, `npm run check:repo`; GitHub Actions with pinned action SHAs, least privilege permissions; check:repo fails on .env, key patterns, dumps, PDFs, non-synthetic seeds.",
 "CI green on main; deliberately planted fake key makes check:repo fail (test).",0.5,"Planned")
add("GS-211","Local development workflow on the Mac (PGlite default)",0,"MUST",1,["infra","docs"],["GS-223"],
 "A fresh clone runs `npm ci && npm run db:migrate && npm run db:seed && npm run dev` with no cloud account; docs/LOCAL_DEVELOPMENT.md lists every command and requirement.",
 "Run the doc verbatim on a clean directory; record output.",0.25,"Planned")
add("GS-101","Staging: new free Supabase project + Render service on a non-production branch",0,"MUST",1,["infra","security"],["GS-223"],
 "New Supabase project (free slot #2) with synthetic data only; Render free web service deploys from branch `staging` of this repo; production old services untouched; secrets set only in dashboards by MK.",
 "Staging /api/health returns 200; list of env var NAMES (no values) recorded.",0.5,"Planned","Needs MK: create Supabase project, Render service, set secrets.")
add("GS-229","Render same-origin deployment as code (render.yaml)",0,"MUST",1,["infra"],["GS-203","GS-227"],
 "One service serves built web + /api; security headers and CSP set; no CORS needed; HTTPS only; autoDeploy bound to `staging` branch, never `render-gemini-saathi`.",
 "curl -I shows headers; browser loads app and logs in on iOS Safari and Chrome (cookie persists across reload).",0.75,"Planned")
add("GS-220","Hazard: Render auto-deploys production on any commit to render-gemini-saathi",1,"MUST",1,["infra","security"],[],
 "Nothing in this project pushes to that branch; staging uses its own branch and service.",
 "Render deploy list for the old service shows no new deploy during the project.",0.1,"Verified","Process control, checked at cutover.")
# ---------- Backend core ----------
add("GS-203","Fastify + TypeScript API core",0,"MUST",1,["api","security"],["GS-223"],
 "config.ts fails fast in production; global error handler with {error,message,requestId}; request ids; redacted structured logs; helmet; graceful shutdown; /api/health minimal (no provider/secret details); 404/405 handled.",
 "Tests: missing required env → process exits non-zero; error shape asserted; logs contain no cookie/authorization values.",1.5,"Planned")
add("GS-216","Validation and size limits on every route (TypeBox)",0,"MUST",1,["api","security"],["GS-203"],
 "Every route has body/params/query/response schemas; JSON body limit 64 KB (uploads separate cap 10 MB); unknown fields rejected; JSON metadata size/depth bounded.",
 "Table-driven tests: invalid/oversized/extra-field payloads → 400/413 for every route; route inventory test fails if a route lacks a schema.",0.5,"Planned","Replaces GS-219.")
add("GS-002","Abuse protection: rate limits, trusted proxy, AI budgets",0,"MUST",1,["api","security","ai"],["GS-203"],
 "No unauthenticated AI/scan endpoint. Limits per user and per IP with distinct buckets (auth, AI, upload); trustProxy set to Render's exact hop count; per-user and global daily AI caps; limits persist in Postgres.",
 "Tests: spoofed X-Forwarded-For entries ignored; 31st AI call/min → 429; cap exceeded → 429 with Retry-After; limiter state survives restart.",0.75,"Verified (old system open) / rebuild")
add("GS-029","Minimal /api/health",2,"MUST",1,["api","security"],["GS-203"],"Returns {ok, version, db:true/false} only; no provider, model or config names.","Test asserts exact keys.",0.1,"Verified")
add("GS-014","Real automated tests and CI from the first commit",0,"MUST",1,["tests","infra"],["GS-223"],
 "Every MUST task ships with tests; CI runs check:repo, typecheck, unit/integration (PGlite), HTTP smoke; stale old workflows are not carried over.",
 "CI badge green; coverage report for api/src/auth, authz, documents ≥ 80% lines (measured).",0,"Verified (old)", "Effort included in each task.")
# ---------- Database and authorization ----------
add("GS-204","Schema v2 migrations (normalized core) with RLS and least-privilege grants",0,"MUST",1,["db","security"],["GS-223"],
 "Numbered forward-only SQL migrations create: profiles, cases, case_members, land_records, family_members, documents, document_extractions, extraction_fields, conversations, messages, ai_usage, consents, audit_log, rate_limits, case_inputs. FKs, CHECKs, indexes, updated_at triggers. RLS enabled on every table with native auth.uid() policies reusing the verified helper-function pattern (SECURITY DEFINER, search_path=''). Grants: anon none; authenticated only SELECT/INSERT/UPDATE/DELETE as needed (no TRUNCATE/TRIGGER/REFERENCES).",
 "Migration applies to empty PGlite and to staging Supabase; second run is a no-op; query of information_schema shows no excess privileges; policy count test.",1.5,"Planned","Resolves GS-009, 217, 219; reference: database/baseline/live_schema_export.sql.")
add("GS-205","RLS-preserving DB access: restricted role + transaction-scoped identity",0,"MUST",1,["db","security"],["GS-204","GS-203"],
 "Pool role gs_api: not owner, not superuser, no BYPASSRLS. Each request = one transaction with SET LOCAL ROLE authenticated and set_config('request.jwt.claims',…,true). Migrations use a separate owner role unreachable from handlers.",
 "Tests: identity gone after COMMIT/ROLLBACK; pool size 1 with 100 interleaved requests from two users never leaks; omitting the WHERE clause still returns only own rows; role attributes asserted via pg_roles.",0.75,"Planned","Decision D-2.")
add("GS-206","Case-based authorization and the cross-user test suite",0,"MUST",1,["security","api","tests"],["GS-205","GS-224"],
 "needAuth + needCase(caseId, minRole) on every protected route; users A and B cannot read, write, delete or sign URLs for each other's cases, documents, extractions, conversations or messages; non-members get 404 (no existence leak); admin-only routes unreachable to normal users.",
 "Generated test matrix: every route × {anonymous, other user, member, owner}; CI fails if a new route is missing from the matrix.",1.0,"Planned","Includes GS-013.")
add("GS-013","Cross-user isolation proven by tests (RLS + API)",0,"MUST",1,["security","tests"],["GS-206"],"See GS-206 matrix plus a storage-path test: user B cannot obtain a signed URL for user A's object.","Test output in CI.",0,"Unknown (old)","Effort inside GS-206.")
add("GS-012","Private bucket with size/MIME limits on the new project",1,"MUST",1,["db","security"],["GS-101"],
 "Bucket case-documents private; file_size_limit 10 MB; allowed MIME pdf/jpeg/png/webp (+heic if supported); API also validates extension and magic bytes.",
 "Upload of .exe, oversized file and renamed file all rejected (tests).",0.25,"Verified (old bucket unlimited)")
add("GS-217","No excess table privileges for the authenticated role",1,"MUST",1,["db","security"],["GS-204"],"Covered by GS-204 grants; old project untouched.","Privilege query committed as test.",0,"Verified (old)","Effort inside GS-204.")
add("GS-219","Free-form case metadata without validation",2,"MUST",1,["api"],["GS-216"],"Replaced by typed tables and case_inputs with TypeBox schemas and size caps.","Test: oversized or unknown module input rejected.",0,"Verified (old)","Effort inside GS-216/225.")
add("GS-009","JSON blob instead of normalized tables",1,"MUST",1,["db"],["GS-204"],"Core entities persisted in relational tables; no authoritative case blob.","Schema review + reload test returns data from tables.",0,"Verified","Resolved by rebuild design; effort inside GS-204/226.")
add("GS-225","case_inputs: typed, versioned module inputs (money plan, scheme answers)",0,"MUST",1,["api","db"],["GS-204","GS-216"],
 "Table case_inputs(case_id, module, schema_version, data) with per-module TypeBox schemas; PUT/GET per module; optimistic concurrency (version/ETag) so two tabs cannot silently overwrite.",
 "Tests: reload returns saved inputs; stale write → 409; unknown module → 400.",0.75,"Planned")
# ---------- Authentication ----------
add("GS-224","Supabase Auth same-origin session bridge (signup, login, logout, recovery, verification)",0,"MUST",1,["auth","security","api"],["GS-203","GS-101"],
 "Tokens only in HttpOnly Secure SameSite=Lax cookies; refresh before expiry; logout revokes; email-confirm and recovery callbacks exchange token hash server-side; CSRF header + Origin check on mutating routes; JWT verified with jose against the project JWKS (issuer, audience, exp); generic errors (no account enumeration); auth endpoints rate limited.",
 "Tests with locally minted JWTs and a stub of the Supabase auth endpoints: tampered/expired/wrong-issuer JWT → 401; missing CSRF → 403; cookie flags asserted; staging manual test on iOS Safari + Chrome.",2.0,"Planned","Decision D-1. Never put Supabase tokens in JS-readable storage.")
add("GS-003","Auth hardening on the NEW Supabase project",0,"MUST",1,["auth","security"],["GS-101"],
 "Leaked-password protection on; minimum password length 10; email confirmation required; redirect URLs limited to the staging/prod origin; SMTP status recorded.",
 "get_advisors shows no auth warnings; settings recorded in docs/inventory (no secrets).",0.1,"Verified (old: off)","Old project not modified.")
add("GS-230","Demo/test account provisioning script (admin API, no committed secrets)",1,"MUST",1,["auth","tests"],["GS-101"],"Script creates N synthetic verified accounts using a service key read from the environment; refuses to run against a project not named in an allow-list.","Dry-run output; accounts exist in staging only.",0.25,"Planned")
add("GS-218","Shared-device data bleed (old: localStorage case survives sign-out)",0,"MUST",1,["frontend","security"],["GS-226"],
 "The new frontend keeps no authoritative case data in localStorage; sign-out clears all client caches; user B signing in after user A on the same browser sees nothing of A.",
 "E2E test with two accounts in one browser profile.",0.25,"Suspected (old; code read, not run)","Old site only gets an optional interim patch (GS-235).")
add("GS-236","Email delivery for verification/recovery (SMTP decision)",1,"SHOULD",2,["auth","infra"],["GS-224"],"Decision recorded: built-in sender limits vs custom SMTP; no purchase without approval; demo accounts pre-verified.","Documented test: a real signup mail arrives on staging.",0.25,"Unknown (limits unconfirmed)")
# ---------- Documents ----------
add("GS-008","Document pipeline: upload → validate → private store → extract → persist → confirm → apply",0,"MUST",1,["documents","ai","api"],["GS-206","GS-209","GS-012"],
 "Eight steps implemented: (1) consent shown (2) upload with limits (3) type/magic-byte validation + sha256 (4) private storage at case_id/uuid (5) AI vision extraction using existing scan prompt (6) each field stored with provenance ai|typed|confirmed and confidence (7) user confirms or edits fields (8) confirmed values update the land record; AI values never overwrite confirmed ones; failures set status=failed and are retryable.",
 "Integration test with a synthetic jamabandi and a scripted provider; reload shows confirmed data; cross-user fetch denied; document text never appears in logs.",2.5,"Verified gap (old pipeline stops after upload)")
add("GS-210","Pipeline hardening: retries, reprocess, status UI, per-field audit",2,"SHOULD",2,["documents"],["GS-008"],"Retry with backoff, manual reprocess, visible status per document, audit rows for each confirmation.","Tests for retry/idempotency.",1.0,"Planned")
add("GS-019","Privacy: consent before any scan/AI use; notice of what leaves the system",0,"MUST",1,["legal-privacy","documents"],["GS-008"],"consents row created before first upload/AI call; plain-language notice names the AI provider; refusing consent blocks scan but not manual entry.","Test: scan without consent → 403.",0.25,"Verified gap")
add("GS-232","Delete-my-data and retention",1,"SHOULD",2,["legal-privacy","db"],["GS-204"],"User can delete a case and all documents/extractions/messages; storage objects removed; audit keeps a non-identifying tombstone.","Test: after deletion no rows or objects remain.",1.0,"Planned")
# ---------- AI ----------
add("GS-209","AI service layer (Ask Saathi): history, case context, limits, provider config, degraded flag",0,"MUST",1,["ai","api"],["GS-206","GS-002"],
 "Server stores conversations/messages; each call sends bounded history + a context built server-side from the user's case; provider/model from config; timeouts and one retry; on provider failure returns degraded:true and the UI says so; ai_usage row per call (no content); reuse existing prompts and the deterministic calculators; documents treated as data, never instructions.",
 "Tests with a scripted provider: follow-up question uses earlier turns; failure → degraded flag; budget exceeded → 429; prompt-injection fixture does not change behaviour.",1.5,"Planned","Covers GS-004, 006, 007.")
add("GS-004","Chat drops history and truncates case context to 160 chars",0,"MUST",1,["ai"],["GS-209"],"Fixed by GS-209.","Scripted multi-turn test.",0,"Verified (old)","Effort inside GS-209.")
add("GS-006","UI says Powered by Gemini while OpenAI answers",1,"MUST",1,["ai","frontend"],["GS-209"],"Provider label comes from server config via an endpoint; no DOM-regex hiding; no label if provider unknown.","Snapshot test of label for each provider value.",0,"Verified (old)","Effort inside GS-209.")
add("GS-007","Silent canned fallback presented as AI",1,"MUST",1,["ai"],["GS-209"],"Fallback replies are tagged degraded and styled differently.","Test: provider down → degraded:true.",0,"Verified (old)","Effort inside GS-209.")
add("GS-015","Real response streaming (SSE)",2,"SHOULD",2,["ai","api","frontend"],["GS-209"],"Tokens stream to the UI; client abort cancels the provider call; budgets count partial output.","Test: first byte < 2 s with scripted provider; abort stops provider.",1.0,"Verified gap (old)")
add("GS-018","Official-source grounding with citations; refuse when unsure",1,"SHOULD",2,["ai","legal-privacy"],["GS-016","GS-017","GS-209"],"Knowledge pack of verified PMAY-G rules with URL + retrieval date; answers cite or decline; 20-question evaluation set with 0 uncited rule claims.","Evaluation report committed.",2.0,"Verified gap")
add("GS-020","Measure chat and scan latency",2,"SHOULD",2,["ai","tests"],["GS-209","GS-008"],"p50/p95 for chat first token and scan on staging, 20 runs each, recorded.","Report in docs.",0.25,"Unknown")
# ---------- Domain / facts ----------
add("GS-016","PMAY-G instalment schedule: verify or label unverified",1,"MUST",1,["legal-privacy","hackathon"],[],"Instalment split sourced from an official document with URL and date, or the UI states it is an assumption.","Source recorded in docs/inventory/facts.md.",0.5,"Verified gap (assumed equal thirds)")
add("GS-017","PMAY-G eligibility rules and 'hilly' derivation verified",1,"MUST",1,["legal-privacy","hackathon"],[],"Each rule has an official source; hilly derived from state, not asked free-form; code and UI text match the source.","Fact table + unit tests for each rule.",0.5,"Verified gap (partly matched)")
add("GS-228","Extract deterministic logic to packages/domain (shared by server and web)",2,"SHOULD",2,["frontend","api","tests"],["GS-223"],"pmay, money, value, shares, issues, roadmap, schemes moved without behaviour change; unit tests lock current outputs; one calculator implementation (GS-021).","Golden-output tests pass before and after the move.",1.5,"Planned")
add("GS-021","Duplicate construction/funding calculators",2,"SHOULD",2,["api","frontend"],["GS-228"],"One implementation, used by server and UI.","Golden tests.",0,"Verified (old)","Effort inside GS-228.")
# ---------- Frontend ----------
add("GS-227","Recover frontend source and prove the build reproduces the live app",0,"MUST",1,["frontend"],["GS-001"],"Source of the live bundle identified (frontend/ on branch render-gemini-saathi or Lovable export); `npm run build` output compared with the recovered live bundle (string/route/module comparison; exact hash match not required but differences listed); overlays moved to apps/web/src/legacy-overlays unchanged.","Comparison report in docs/inventory; app screenshot parity on 5 key screens.",1.0,"Unknown")
add("GS-208","Central typed API client; remove fetch/localStorage monkey patching",0,"MUST",1,["frontend"],["GS-203"],"One api client (credentials same-origin, CSRF header, ApiError); no patched globals; supabase-js CDN script removed.","grep test: no Storage.prototype/window.fetch overrides; E2E works.",0.75,"Verified (old)")
add("GS-010","persistence.js: last-write-wins sync and global patching",1,"MUST",1,["frontend"],["GS-226"],"File is not carried over; replaced by server-authoritative state with versioned writes.","Concurrent-tab test → 409 handled in UI.",0,"Verified (old)","Effort inside GS-226.")
add("GS-226","Rewire the existing UI to the new API (server-authoritative state, React auth screens)",0,"MUST",1,["frontend","api"],["GS-208","GS-224","GS-225","GS-206"],
 "Existing screens/design unchanged; store.tsx loads/saves applicant, land record, family, documents, chat, case_inputs through the API (React Query); login/signup/recovery screens in React matching the current look; no case data authority in localStorage.",
 "E2E: sign up → create case → edit → reload → data identical; visual parity check on 5 screens.",3.0,"Planned","Largest single task; M1 covers core entities, M2 the remaining modules.")
add("GS-242","Fold overlays (india-network, guided-record, homepage-refresh, document-rescue) into source unchanged",2,"SHOULD",2,["frontend"],["GS-227","GS-226"],"Overlays load as modules in the built app, same behaviour; no inline innerHTML auth.","Visual parity on homepage and map.",1.0,"Planned")
add("GS-028","Document Rescue is browser-only and not wired to the pipeline",2,"POST",3,["frontend","documents"],["GS-008"],"Either wired to upload or labelled as a standalone tool.","Decision recorded.",0.5,"Verified")
add("GS-022","Accessibility audit (keyboard, contrast, screen reader, touch)",2,"SHOULD",2,["frontend"],["GS-226"],"Axe scan has 0 serious violations on 6 key screens; keyboard path through the journey.","Axe report.",1.0,"Unknown")
add("GS-023","Language and voice matrix limited to 3 tested languages",2,"SHOULD",2,["frontend","ai"],["GS-209"],"Three languages chosen by MK; each tested by a native speaker on the journey; others hidden or labelled experimental.","Test sheet signed off.",0.5,"Unknown")
add("GS-027","Bundle performance on a throttled phone",3,"POST",3,["frontend"],["GS-227"],"Initial JS ≤ target agreed after measurement; code splitting by module.","Lighthouse report.",1.0,"Verified (633 KB main bundle)")
# ---------- Release, demo and operations ----------
add("GS-104","One complete end-to-end user journey",0,"MUST",1,["tests","hackathon"],["GS-226","GS-008","GS-209"],"Sign up (verified) → consent → create case → upload synthetic jamabandi → extract → confirm → issues shown → Ask Saathi follow-up uses context → money plan → packet → sign out/in → data present. Passes 3 consecutive runs on staging.","Run log with timestamps; Playwright run if available.",0.75,"Planned")
add("GS-105","Synthetic data kit and one-click reset",1,"MUST",1,["hackathon","tests"],["GS-230"],"Synthetic jamabandi image/PDF, demo accounts, reset script limited to staging.","Reset completes in < 60 s; refuses to run on production.",0.5,"Planned")
add("GS-005","Cold-start 503 'waking up' page on free Render",0,"MUST",1,["infra","hackathon"],["GS-229"],"Demo-day warm-up routine (pings + checklist) or paid always-on decision by MK; first request time measured.","Timings recorded; MK decision logged.",0.1,"Verified")
add("GS-233","Security review against a checklist (OWASP ASVS L1 subset) and dependency audit",0,"MUST",1,["security"],["GS-206","GS-224"],"Checklist covers auth, sessions, CSRF, headers/CSP, upload handling, SSRF, logging, rate limits, secrets; `npm audit` high/critical = 0 in CI.","Completed checklist with evidence links.",0.75,"Planned")
add("GS-106","Claims-versus-evidence table for the pitch",0,"MUST",1,["hackathon"],["GS-104"],"Every slide claim mapped to Implemented/Tested/In progress/Planned with evidence; provider named matches config.","Table reviewed by MK.",0.25,"Planned")
add("GS-107","Demo script, backup recording, slow-network plan",0,"MUST",1,["hackathon"],["GS-104"],"3–5 minute script; screen recording of a passing run; fallback to old site documented.","Two rehearsals logged.",0.5,"Planned")
add("GS-214","Cutover and rollback plan (needs MK approval)",0,"MUST",1,["infra"],["GS-229","GS-104"],"Written steps and criteria; rollback = old Wix site and old Render services remain live; no change to production without approval.","MK approval recorded in the issue.",0.25,"Planned")
add("GS-235","Optional interim hardening of the OLD live site (fallback only)",2,"SHOULD",2,["frontend","security"],["GS-214"],"Only if MK approves: clear localStorage on sign-out (GS-218), warm-up, GS-003 on old project. No other change.","Before/after hashes and deploy ids recorded.",0.5,"Planned","Needs explicit approval; touches production.")
add("GS-108","Judge Q&A sheet",2,"SHOULD",2,["hackathon"],["GS-106"],"Answers match evidence table.","Review by MK.",0.25,"Planned")
add("GS-109","Pilot plan (clearly labelled proposed)",2,"SHOULD",2,["hackathon"],[],"One page: partner, scope, measures, consent.","Review by MK.",0.5,"Planned")
add("GS-234","Browser E2E tests (Playwright) for the journey",1,"SHOULD",2,["tests"],["GS-104"],"Journey and two-user isolation run headless in CI against PGlite-backed API.","CI artifact.",1.5,"Planned")
add("GS-102","Record old production configuration (non-secret) for the fallback",2,"SHOULD",2,["infra"],[],"docs/inventory/PRODUCTION_CONFIG.md completed with values MK can read from dashboards (CORS origin etc.).","File updated.",0.25,"Partly done")
add("GS-103","Source-of-truth workflow",1,"MUST",1,["infra","docs"],["GS-223"],"This repo is the only source; deploys come from tagged builds; no hand edits on any host.","docs/DEPLOYMENT.md reviewed.",0.1,"Planned")
add("GS-024","Observability: request ids, structured logs, uptime check",2,"POST",3,["infra"],["GS-203"],"Request ids and logs are in GS-203; uptime monitor and alerts here.","Alert fires in a drill.",0.5,"Unknown")
# ---------- Obsolete / post ----------
add("GS-011","Who calls the old /api/ask?",3,"POST",3,["api"],[],"Obsolete: old API is not carried over. Close when GS-209 ships.","—",0,"Unknown","Obsolete by rebuild.")
add("GS-025","Region/latency decision (Tokyo DB vs Mumbai)",3,"POST",3,["infra"],[],"Measure latency from India on the new project; decide region before real users.","Measurements.",0.5,"Unknown")
add("GS-026","Old repo drift (main vs deployed branch)",3,"POST",3,["docs"],[],"Obsolete: new repo is the source of truth; old repo left intact.","—",0,"Verified","Obsolete.")
add("GS-030","Wix regional settings (SGD)",3,"POST",3,["infra"],[],"Obsolete after cutover; otherwise update Wix settings.","—",0,"Verified","Obsolete after cutover.")
add("GS-031","Older Render service gram-saathi-ask-saathi-backend",3,"POST",3,["infra"],["GS-214"],"After cutover MK decides to suspend or keep; not touched before.","MK decision.",0,"Verified")
add("GS-032","Odd folder src/logic.mjs/logic.mjs in old repo",3,"POST",3,["docs"],[],"Obsolete: old code not carried over.","—",0,"Verified","Obsolete.")
add("GS-207","Migrate old JSON cases into tables",3,"POST",3,["db"],[],"Obsolete: MK confirmed no data migration.","—",0,"Verified","Obsolete by decision.")
add("GS-212","Auth decision record",3,"MUST",1,["auth","docs"],[],"Done: docs/adr/DECISIONS.md D-1.","Document exists.",0,"Done")
add("GS-213","Custom-auth migration path",3,"POST",3,["auth"],[],"Obsolete: Supabase Auth retained.","—",0,"Verified","Obsolete.")
add("GS-202","Hosting/origin decision",3,"MUST",1,["infra","docs"],[],"Done: docs/adr/DECISIONS.md D-3.","Document exists.",0,"Done")
add("GS-215","Create private repo, issues, labels, milestones, docs",0,"MUST",1,["infra","docs"],[],"Repo private; every issue here created with labels/milestone/AC; README, ARCHITECTURE, DATABASE, API_REFERENCE, SECURITY, AUTHENTICATION, LOCAL_DEVELOPMENT, DEPLOYMENT, CHANGELOG exist.","Repo settings show Private; issue count equals tracker rows.",0.5,"In progress")
add("GS-221","CDN script without SRI / dynamic bundle import",2,"MUST",1,["frontend","security"],["GS-208"],"No third-party script loaded at runtime without integrity; supabase-js bundled only if used.","CSP forbids unlisted script origins.",0,"Verified (old)","Resolved by rebuild.")
add("GS-222","Provider text hidden by DOM regex",2,"MUST",1,["frontend"],["GS-006"],"Removed by GS-006.","—",0,"Verified (old)","Resolved by rebuild.")
# ---------- Post-hackathon ----------
add("GS-237","Google and phone-number login (rural users often lack email)",2,"POST",3,["auth"],["GS-224"],"Provider decision, SMS cost approval, OTP abuse limits.","Design doc.",3.0,"Planned")
add("GS-238","Family sharing via case_members",2,"POST",3,["api","db"],["GS-206"],"Invitation flow, roles owner/member/advisor, consent, tests.","Cross-user matrix extended.",3.0,"Planned")
add("GS-239","Durable observability and cost dashboards, alerting",3,"POST",3,["infra"],["GS-024"],"Dashboards for errors, latency, AI spend.","Drill.",1.5,"Planned")
add("GS-240","Normalize remaining derived records where history matters (packets, approvals, transactions)",3,"POST",3,["db"],["GS-204"],"Only if a feature needs history.","Design note.",3.0,"Planned")
add("GS-241","Legal and privacy review before real-user launch",1,"POST",3,["legal-privacy"],[],"Reviewed privacy notice, retention, data-processing terms for AI provider.","Written sign-off.",0,"Planned","External dependency.")
