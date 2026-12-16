# Gram Saathi on WhatsApp

A family member sends a photo of their land record on WhatsApp and gets back, in Hindi (or English):
what was read; a check of every record number against the paper, one at a time; questions about each owner, the family and any will; the problems found; a Haryana inheritance checklist (published guide / keep ready / confirm with the office); and, on request, a conditional share example. See "What the bot does today".

> **Status (12 Dec 2026, evening):**
> - **Verified live, once (by MK, staging `ed6b5ca`, Meta test number):** a real phone got replies; one synthetic two-owner Jamabandi went through the English flow end to end (consent → photo → AI reading → confirm → owner question → next office).
> - **Problems that live test found:** khasra `112//5/2` shown as `112/5/2`; one "alive?" question for two owners; an over-sure "no major problem" result; WhatsApp missing from /privacy. Fixed on branch `fix/whatsapp-live` (mocked tests only until deployed and re-tested).
> - **Not verified live:** the Hindi flow, the two-owner mixed answer, `delete`, the 24-hour cleanup, PDFs, more than one paper, reading accuracy in general.
> - Setup problems met on the way: the Meta app was unpublished (webhooks blocked); the app was not in the WhatsApp Business Account's subscribed apps; the temporary token expired (code 190, subcode 463).

### Record numbers: what the live check showed

On 12 Dec 2026 the staging web scanner (same prompt as WhatsApp, OpenAI) read a synthetic Jamabandi with khasra `112//5/2` four times (two clean, two tilted on cream paper). **All four came back `112/5/2` with confidence 1.0**, although the prompt already says "copy … slashes … exactly". Our own code (prompt, `normalizeDocumentScan`, read-back, Cloud API send) does not touch slashes; the unit test sends `112//5/2` through the webhook and Meta's request body carries it unchanged. So the AI's reading is the cause, and its confidence cannot be trusted for record numbers.
What the bot did after that (12 Dec): showed khewat / khatauni / khasra in monospace, **always** marked a number containing `/` with ⚠️ "please check", asks the person to compare it character by character, and accepts a correction such as `khasra 112//5/2` (kept exactly as typed). WhatsApp also adds an extra prompt rule about `//`; whether that changes the AI's reading is **not yet verified**.

Code: `apps/api/src/modules/whatsapp/` (`bot.ts` = conversation, `cloud.ts` = Meta Graph API client, `routes.ts` = webhook).
Tests: `apps/api/test/whatsapp*.test.ts` (journey, inheritance, saved chats). Since 16 Dec every record number is checked by the person one at a time, whatever its content or confidence (trace: `docs/evaluation/whatsapp/IDENTIFIER_TRACE.md`). Self-test for a live setup: `apps/api/scripts/whatsapp-selftest.mts`.

## What the bot does today

- Hindi by default, English on request (`English` / `हिंदी`). Asks for consent before reading any photo.
- Photo or PDF of a Jamabandi / mutation → reads it with the same AI prompt and validation as the web app → reads back owner, share, village, tehsil, khewat, khasra, area, year (marks unsure values) → `1` correct / `2` send again.
- Then every record number (khewat, khatauni, khasra) is checked one at a time, "(1 of n)", whatever the AI's confidence: `1` = same as the paper, a typed value = correction (kept exactly, provenance "you typed it"), `2` = can't read it (left unchecked and said so).
- Asks if each owner is alive; if one has died: the family list (`मीरा पत्नी, राजू बेटा, सीता बेटी`) and whether there is a will (no / yes / disputed / not sure) → the problems found, the record numbers with their provenance, and a Haryana inheritance checklist in three groups (listed in the published guide / useful to keep ready / confirm with the office). It says it has not checked any government record.
- `shares` / `हिस्से` (after a death): questions, then a numbered conditional example under HSA ss. 8–10 for one narrow supported case, or no numbers with the reason ("not known yet" / "a limit of this tool"). Any later change to the family, record owner or share, deceased or state, or answering again, sends "⚠️ Share example N is withdrawn — <why>" first and the old figures never reappear. `family` / `परिवार` replaces the family list. `sources` / `स्रोत` lists the sources and check date. Details: `docs/evaluation/whatsapp/INHERITANCE_SOURCES.md`.
- More papers later (e.g. a death certificate) are added to the case. `नया` / `new` starts again. `मिटाओ` / `delete` / `stop` / `बंद` removes the stored chat at once; otherwise a timer (every 10 minutes) removes it about 24 hours after its last message, and any restart loses it earlier. Meta and the AI provider keep their own copies under their own rules.
- Same photo twice for the current case (identical file, by SHA-256 of the downloaded bytes): "already in your case, nothing changed", then the question the person is on is repeated. No AI call, no "Reading…", no use of the photo limit, no change to the case or the step (a typed correction is kept; the result step is not restarted). Photos sent during the owner and family questions are never read or taken as answers. Forgotten on `new`, `delete`, the 24-hour cleanup and restarts; a photo that could not be read is not remembered. A new photo of the same paper is a different file and is read normally.
- **Corrections** (branch `eval/whatsapp-real-docs`, mocked tests only until deployed): type `khasra 112//5/2`, `owner …`, `area 15 kanal 4 marla`, `village …`, `tehsil …`, `share …` (or the Hindi words). They are kept exactly as typed, and later photos never overwrite them. Record numbers can be corrected at any point after the reading; owner names only before the owner questions. Unclear corrections (two readings, a bare number, `?`) are asked about and change nothing. A later land record that disagrees with the confirmed one is reported side by side and changes nothing. The result lists every value it used and how it got there ("you typed it" / "you confirmed it" / "not read"), and says none of it was checked against the official record. How we evaluate this: [evaluation/whatsapp/](evaluation/whatsapp/README.md).
- Two or more owners: each is asked about separately; the result lists each owner's own status. If more than one has passed away, the chat covers the first and says to type `new` for the others.
- The result lists what was checked (deceased owner still named, age of the copy, remarks column, area across papers) and what was not (latest record, pending mutations, loans, court cases, boundaries).
- Voice notes: not understood; it asks the user to type or send a photo. Reactions and system notices get no reply.
- Limits: 8 photos per chat, the global daily scan cap (`AI_GLOBAL_SCAN_DAILY_LIMIT`), 20 messages a minute per sender.
- Photo reading needs the server's AI to be configured (`AI_PROVIDER` + key). Without it the bot answers "could not read it right now".
- Logs: only message types, counts and Meta error codes. Never the phone number, the text or the token.

## What the tests prove (no network; Meta is faked)

| Test in `whatsapp.test.ts` | Shows |
|---|---|
| `webhook: verify handshake, refuses unsigned posts, …` | `GET ?hub.mode=subscribe&hub.verify_token=…&hub.challenge=42` returns `42`; wrong token → 403; unsigned POST → 401 and nothing sent; a Meta retry of the same message id is handled once; image → `GET /{media-id}` → download with the bearer token → AI read → reply; the token only goes to Meta hosts; two senders have separate chats |
| `signature check` | `X-Hub-Signature-256: sha256=<HMAC-SHA256(app secret, raw body)>`; wrong secret / missing / malformed header refused |
| `Cloud API client: …` | exact `POST /{phone-number-id}/messages` text body; reply to a username user by BSUID (`recipient`); Meta errors reported with their code and a hint (131030, 131047, …), phone numbers masked; 4096-character cap without splitting an emoji |
| `media download: …` | lookup is `GET /{media-id}?phone_number_id=…`; token never sent to a non-Meta host; size cap |
| `webhook: username users (BSUID only), …` | messages without `from` (WhatsApp usernames) are answered; reactions and status reports get no reply; a `failed` status is logged with its error code; a webhook for another phone number id is ignored with a hint; `application/json; charset=utf-8` accepted; no number, BSUID or token in the logs |
| `webhook: a failed reply is logged …` | when Meta refuses a reply the log says `code 131030 … API Setup`; the webhook still returns 200; bad verify token / bad signature leave a hint in the log |
| journey tests | the whole Hindi conversation, English, blurry photo, wrong read-back, per-chat limit, delete, AI failure |
| `partly configured …` | the API refuses to start if only some `WHATSAPP_*` variables are set |

## Setup, step by step (about 45 minutes)

Who: the **owner of the Meta account and the Render service** does steps 1-7. **Never paste a token or the app secret into chat, an issue, a commit or a screenshot.** They go only into Meta's pages, Render's Environment page, and your own `.env` if you run the self-test.

### 1. Meta developer account and app

1. Go to https://developers.facebook.com, log in with Facebook, and register as a developer (verify your phone / email if asked).
2. **My Apps → Create app.** Choose the use case **"Connect with customers through WhatsApp"** (older dashboards ask for app type: pick **Business**). Give a name (e.g. `Gram Saathi Staging`) and contact email, pick or create a **business portfolio**, then **Create app**.
3. If WhatsApp is not already added, find **WhatsApp** in the app's products and click **Set up**.

### 2. Test number and Phone number ID

1. Open **WhatsApp → API Setup** (in newer dashboards: Use cases → Customize → API Setup).
2. Meta has created a free **test business phone number**. Under **From**, note the **Phone number ID** (a long number such as `106540352242922`). This is `WHATSAPP_PHONE_NUMBER_ID`. Do **not** use the "WhatsApp Business Account ID" or the phone number itself.
3. Under **To → Manage phone number list**, add each phone that will test the bot (yours, teammates', the judges'). Each gets a confirmation code in WhatsApp; enter it. **The test number can message at most 5 recipient numbers**, and only those. Anyone else gets nothing (Meta error 131030).
4. Optional check: click **Send message** to send the `hello_world` template to your phone. If it arrives, the Meta side works.

### 3. Access token

- The token shown on API Setup is a **temporary user token**. It expires within hours (Meta: "expire quickly"; regenerate it every few hours). Fine for step 2.4, **not** for the server: the bot would stop answering when it expires (error 190; MK saw code 190 subcode 463 = expired on 12 Dec 2026).
- Make a **System User token** for the server:
  1. Open **business.facebook.com → Settings (Business settings) → Users → System users → + Add**. Name `gram-saathi-bot`, role **Admin** (an Employee also works, but must be given access to the WhatsApp account explicitly).
  2. Select the system user → **Assign assets** → **Apps** → your app → **Manage app** (full control) → Save. Also assign the **WhatsApp account** of the test number if it is offered.
  3. **Generate token** → choose your app → expiry: **Never** (if offered) → permissions `whatsapp_business_messaging`, `whatsapp_business_management` (and `business_management`) → Generate.
  4. Copy it once, straight into Render (step 6). Meta does not show it again. This is `WHATSAPP_TOKEN`. If it leaks, revoke it on the same page and make a new one.
- **"Never" is not a promise.** A System User token set to never expire still stops working if it is revoked or regenerated, if the system user loses access to the app or the WhatsApp account, if permissions are removed, if the app secret is reset, or if Meta invalidates it (for example after a security event). Check it before every demo.
- **Changing the token or permissions is MK's job, not the code's.** The branch changes nothing in Meta or Render.

### Before every demo: is the token still good? (2 minutes)

1. Meta's **Access Token Debugger** (developers.facebook.com/tools/debug/accesstoken): paste the token *in your own browser only*. Check *Valid: True*, the *Expires* line, and that the scopes include `whatsapp_business_messaging`. Do not screenshot it.
2. Or from a laptop with the values in `.env`: `node --env-file-if-exists=.env apps/api/scripts/whatsapp-selftest.mts`. It asks Meta for the phone number's name with the token; code 190 means expired or revoked.
3. Open https://gram-saathi-staging.onrender.com a minute before (the free plan sleeps), then send `hi` from the demo phone and wait for the welcome. Only this proves the whole chain.
4. If the token is dead: make a new one (step 3), paste it into Render → Environment → `WHATSAPP_TOKEN`, save (Render redeploys), wait for "Live", then repeat 3.

### 4. App secret

**App dashboard → App settings → Basic → App secret → Show** (asks for your Facebook password). 32 hex characters. This is `WHATSAPP_APP_SECRET`; the server uses it to check that each webhook POST really comes from Meta.

### 5. Verify token

Make up a random string of 16+ characters, e.g. run `openssl rand -hex 16`. This is `WHATSAPP_VERIFY_TOKEN`. You will type the same string into Meta in step 7. It is not a Meta secret, but keep it private.

### 6. Put the variables in Render (owner only)

Render dashboard → service **gram-saathi-staging** → **Environment** → add:

| Key | Value |
|---|---|
| `WHATSAPP_TOKEN` | System User token (step 3) |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone number ID (step 2) |
| `WHATSAPP_APP_SECRET` | App secret (step 4) |
| `WHATSAPP_VERIFY_TOKEN` | your random string (step 5) |
| `WHATSAPP_GRAPH_VERSION` | optional; default `v23.0` (supported by Meta until 8 Oct 2027; latest is newer) |

Save → Render redeploys. **Set all four required ones together**: with only some set the API refuses to start (deploy fails, by design). Without any of them the `/api/whatsapp/*` routes do not exist (404).
Make sure `AI_PROVIDER` and its key are also set, or photos cannot be read.

### 7. Webhook in Meta

1. Wake the service first (open https://gram-saathi-staging.onrender.com and wait until it loads; a sleeping free service takes about a minute).
2. **WhatsApp → Configuration → Webhook → Edit**:
   - Callback URL: `https://gram-saathi-staging.onrender.com/api/whatsapp/webhook`
   - Verify token: the string from step 5
   - **Verify and save.** Meta calls `GET …/webhook?hub.mode=subscribe&hub.verify_token=…&hub.challenge=…`; the server answers with the challenge only if the token matches. If it fails: 404 = variables not set / not redeployed; 403 = different verify token (Render log says `verification refused`).
3. Under **Webhook fields → Manage**, **Subscribe** to **`messages`** (this field carries both incoming messages and delivery statuses).

### 8. Optional: self-test from a laptop

Put the same values in the repository's `.env` (never commit it), then from the repository root:

```sh
node --env-file-if-exists=.env apps/api/scripts/whatsapp-selftest.mts --check-webhook --to 91XXXXXXXXXX
```

It (1) checks the config without printing it, (2) prints the webhook URL to paste in Meta, (3) asks Meta for the phone number's name with your token (proves token + Phone number ID), (4) with `--check-webhook`, runs the verify handshake and one signed empty POST against the deployed server (proves the server has the same verify token and app secret), (5) with `--to`, sends one text and prints Meta's real answer, with a hint for known error codes.
A text is refused with **131047** if that phone has not written to the number in the last 24 hours: send "hi" from the phone first, or add `--template hello_world`. `--dry-run` does no network calls. Needs Node 22.18+.

### 9. End-to-end check (this is the real test)

1. From a phone added in step 2.3, send `hi` (or `नमस्ते`) to the test number.
2. Expected within seconds: the welcome and consent message. Reply `1`, then send a photo of a (synthetic) Jamabandi.
3. Render → service → **Logs**. You should see `whatsapp message received` for each message. Problems show as:
   - nothing at all → the webhook is not reaching us: check step 7 (field `messages` subscribed, URL exact, service awake), the phone is in the allowed list, and you wrote to the right number;
   - `bad signature` → `WHATSAPP_APP_SECRET` is not this app's secret;
   - `another phone_number_id` → `WHATSAPP_PHONE_NUMBER_ID` is wrong;
   - `whatsapp message failed … code NNN` → Meta refused our reply; the log line has a hint (190 expired token, 131030 recipient not allowed, 131047 outside 24 h, 100 wrong id);
   - `whatsapp message delivery failed` with codes → Meta accepted but could not deliver;
   - `whatsapp scan failed` → AI provider problem.
4. Only when the reply arrives on the phone is the integration verified. Write down the date and what was tested.

## Known limits

- **24-hour customer service window.** The bot only *replies*. Meta allows free-form messages only within 24 hours of the user's last message; after that only pre-approved **template** messages can be sent (error 131047). The bot never starts a conversation, so this only matters if a reply is delayed past 24 h, or for the self-test.
- **Test number.** Up to 5 verified recipient numbers; shows as a Meta test business; not for real users. A real number needs a business portfolio, a phone number you own, a display name review and, for higher limits, business verification (takes days; not needed for a demo). New portfolios can register 2 business numbers at first.
- **Sessions are in the database** (encrypted, `public.wa_sessions`, migration 0010), so a restart, redeploy or the free plan's spin-down no longer loses a chat mid-way (fixed 16 Dec 2026 after a staging report). If the database is unreachable the bot carries on from memory and logs a warning. A short answer such as `1` with no chat on record (24 hours passed, or `delete`) gets an explicit "I don't have an earlier chat" note before the welcome.
- **Render free plan cold start.** Render spins a free service down after 15 minutes without traffic, and waking takes about a minute. The first webhook after a quiet spell may time out at Meta's end; Meta then retries (immediately, then less often, for up to 7 days). The bot de-duplicates retries by message id, so the user gets one (late) reply, unless the service restarted in between. For a demo, open the site a minute before, or use a paid instance.
- **Usernames.** Users who adopted a WhatsApp username may arrive without a phone number, only a business-scoped user id (BSUID). The bot handles this by replying with `recipient: <BSUID>` (supported by Meta since July 2026); not yet seen live.
- **Token lifetime.** The API Setup token expires within hours; a System User token lasts longer but can still be invalidated (see step 3). Check it before every demo.
- Voice notes, stickers, locations, videos are not understood.

## Demo script

Use a synthetic Jamabandi printout (test-fixtures). Owner deceased, wife + son + daughter.
`नमस्ते` → `1` → photo → `1` (correct) → `2` (owner has died) → `मीरा पत्नी, राजू बेटा, सीता बेटी` → result.
Keep a screen recording as backup in case the venue Wi-Fi, Render or Meta is slow.

## Meta and Render pages used (opened 12 Dec 2026)

- Webhook endpoint (verify GET, X-Hub-Signature-256, 200 response, retries for 7 days, up to 1000 updates per POST): https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint
- Webhooks getting started (hub.mode / hub.challenge / hub.verify_token, valid TLS): https://developers.facebook.com/docs/graph-api/webhooks/getting-started
- Text message webhook payload (`from`, `id`, `text.body`, `metadata.phone_number_id`): https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/text
- Image message webhook payload (`image.id`, `mime_type`, `sha256`, `caption`): https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/image
- Media (GET /{media-id}, URL valid 5 minutes, download with bearer token, size limits): https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/media
- Send messages (POST /{phone-number-id}/messages, 24-hour customer service window, templates outside it): https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages
- Error codes (190, 131047, 131026, 130429, …; response shape): https://developers.facebook.com/documentation/business-messaging/whatsapp/support/error-codes
- Get started (test number: up to 5 recipient numbers, hello_world): https://developers.facebook.com/docs/whatsapp/cloud-api/get-started/ and https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started
- Access tokens (System User token steps and permissions; user tokens expire quickly): https://developers.facebook.com/documentation/business-messaging/whatsapp/access-tokens
- Business-scoped user IDs (`from` may be omitted, `from_user_id`, send with `recipient`): https://developers.facebook.com/documentation/business-messaging/whatsapp/business-scoped-user-ids
- Graph API versions (v23.0 expires 8 Oct 2027): https://developers.facebook.com/docs/graph-api/changelog/versions
- Business phone numbers (2 numbers at first): https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/phone-numbers
- About the platform (templates are the only messages allowed outside the window): https://developers.facebook.com/documentation/business-messaging/whatsapp/about-the-platform
- Render free plan (spins down after 15 minutes, about a minute to wake): https://render.com/docs/free
