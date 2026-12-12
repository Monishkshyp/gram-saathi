# API reference

Describes the implemented HTTP API as of 2026-11-29 (generated from the route schemas, then checked against `route-matrix.test.ts`). Base path `/api`, same origin as the web app.

## Conventions
- JSON in, JSON out. Body limit **64 KB** (413 `too_large`); uploads are multipart, capped by `UPLOAD_MAX_BYTES` (10 MB). Unknown body fields → 400.
- Auth: HttpOnly cookies (AUTHENTICATION.md). **Every non-GET request** needs `Origin` = the app origin and `x-csrf-token` = the `gs_csrf` cookie value.
- Errors always `{ "error": code, "message": text, "requestId": uuid }`; the same id is in the `x-request-id` header and server logs. Validation → 400 `invalid_request`; no/invalid session → 401; CSRF/origin/RLS refusal → 403; unknown route or not-your-case → 404; stale version → 409 `version_conflict`; limits → 429 (+`Retry-After`); provider/DB trouble → 5xx without details.
- API responses are `Cache-Control: no-store`.
- Ids are UUIDs. A case you do not own and are not a member of answers 404 (single reads/writes) or an empty list (collection reads) — never a hint that it exists.
- "Owner" below means the case owner; a read-only member (not creatable through the API yet) may use only the routes marked *member read*.

## Health
| Route | Notes |
|---|---|
| `GET /api/health` | public; `200 {"ok":true}` or `503 {"ok":false}` — nothing else is disclosed |

## Auth (public unless noted) — details in AUTHENTICATION.md
| Route | Body / query | Result |
|---|---|---|
| `POST /api/auth/signup` | `email`, `password` (≤128), `fullName?` | 202 `{ verified:false, … }` identical for new and existing addresses (verification email sent); 201 only if the provider returns a session immediately |
| `POST /api/auth/login` | `email`, `password` | sets cookies; no tokens in body |
| `POST /api/auth/refresh` | none (refresh cookie) | new cookies |
| `POST /api/auth/logout` | CSRF proof (access token optional) | always clears cookies; `{ ok, localCleared, revoked, limited? }` |
| `POST /api/auth/recover` | `email` | always 202 |
| `GET /api/auth/callback` | query `token_hash`, `type` = `signup\|recovery\|email` | exchanges the one-time token, sets cookies, redirects to `/auth/verified`, `/auth/reset` or `/auth/invalid` |
| `POST /api/auth/password` | `password` — **signed in** | changes password (5/hour) |

## Account (signed in)
| Route | Body | Notes |
|---|---|---|
| `GET /api/me` | — | `{ id, email, profile }` |
| `POST /api/account/delete` | `password`, `confirm: "DELETE"` | irreversible; re-authenticates; 403 `reauth_failed` if the password is wrong (nothing deleted); 5 attempts/hour |
| `GET /api/consents/ai` | — | `{ purpose, granted, noticeVersion, provider }` |
| `PUT /api/consents/ai` | `granted`, `noticeVersion` (must equal the current notice, `2026-11-v1`) | records consent / withdrawal |

## Cases (signed in)
| Route | Body | Notes |
|---|---|---|
| `GET /api/cases` | — | `{ cases: [...] }` the caller's cases (max 100) |
| `POST /api/cases` | `name` (1–200), `jurisdictionState` (2 capital letters), `primaryLanguage?`, `applicantName?`, `ownerDeceased?` | 201 with the case row |
| `GET /api/cases/:id` | — | member read |
| `PATCH /api/cases/:id` | `version` + any of `name, jurisdictionState, status, applicantName, applicantIdName, applicantRelation, applicantPhone, ownerDeceased, deceasedName, deathDate` | owner; stale `version` → 409 |
| `DELETE /api/cases/:id` | — | owner; 204; removes the case, its rows and stored files; audited |
| `GET /api/cases/:id/land` | — | member read; `{ fields: [...] }` |
| `PUT /api/cases/:id/land/:key` | `value` (≤1000), `source` = `self\|extracted\|confirmed`, `confidence?` | owner; `key` ∈ village, tehsil, district, year, khewat, khatauni, khasra, area, unit, owner, share, landUse, remarks |
| `GET /api/cases/:id/family` | — | member read; `{ members: [...] }` |
| `POST /api/cases/:id/family` | `name`, `relation`, `alive?`, `away?`, `docStatus?` (`missing\|have\|verified`), `claimant?`, `phone?`, `parentId?`, `id?` | owner; 201 |
| `PUT /api/cases/:id/family/:fid` | same as above (no `id`) | owner |
| `DELETE /api/cases/:id/family/:fid` | — | owner; 204 |
| `GET /api/cases/:id/inputs/:module` | — | member read; `{ data, version, schema_version }`; `version` 0 = never saved |
| `PUT /api/cases/:id/inputs/:module` | `version` (the version you read), `data` (object, ≤64 KB) | owner; `module` ∈ housing, pmay, scheme_profile, money, value, consents, checks (else 400); stale version → 409 `version_conflict`; success returns the new `version` |

## Documents and AI reading (signed in; all AI routes need consent)
| Route | Body | Notes |
|---|---|---|
| `GET /api/cases/:id/documents` | — | member read |
| `POST /api/cases/:id/documents` | multipart: `file`, `kind`, `title` | owner; 30/hour; type decided by file content (PDF/JPEG/PNG/WebP); 201, or 200 with `duplicate: true` and the existing document when the exact same file is already in this case (never matched across cases or users) |
| `GET /api/cases/:id/documents/:did/file` | — | member read; `Content-Disposition: attachment`, `nosniff`, `no-store` |
| `DELETE /api/cases/:id/documents/:did` | — | owner; 204; removes the stored file |
| `POST /api/cases/:id/documents/:did/extract` | — | owner; AI reading, 4/min (`AI_SCAN_PER_MINUTE`) plus daily caps (`AI_SCAN_DAILY_LIMIT`, global cap); one reading per document at a time (409 `already_processing`); a reading replaced after 5 minutes finishes as 409 `superseded` |
| `GET /api/cases/:id/documents/:did/extraction` | `?completed=1` (optional) | member read; latest reading attempt, or with `completed=1` the latest successful one |
| `GET /api/cases/:id/extractions/:eid` | — | member read |
| `POST /api/cases/:id/extractions/:eid/confirm` | `accept: [{key,value}]`, `reject: [key]` | owner; writes accepted values to the land record with provenance `confirmed` |

## Sahayak (Ask Saathi) (signed in; consent required)
| Route | Body | Notes |
|---|---|---|
| `POST /api/cases/:id/chat` | `message` (≤4000), `language?` = `auto\|hi\|en\|hinglish`, `conversationId?` | 10/min plus daily caps. Returns `{ conversationId, messageId, answer, degraded, language, grounding, citations, calculated }`. Every number about estimates, shares, land value or eligibility comes from the shared deterministic code (`packages/domain`) and is listed in `calculated`; the grounding check flags other figures |
| `POST /api/cases/:id/chat/stream` | same | Server-sent events (over POST); same content as above, streamed |
| `GET /api/cases/:id/conversations` | — | the caller's own conversations only |
| `GET /api/cases/:id/conversations/:cid/messages` | — | the caller's own conversation only (not visible to other members) |

## Not in the API (yet)
Adding case members, admin functions, data export, webhook endpoints, versioned `/v1` paths. OpenAPI is not generated; this page and the TypeBox schemas in `apps/api/src/modules/*/routes.ts` are the contract.
