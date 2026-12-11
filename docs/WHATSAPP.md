# Gram Saathi on WhatsApp

A family member sends a photo of their land record on WhatsApp and gets back, in Hindi (or English):
what was read, two short questions (is the owner alive? who is in the family?), the problems found, and the next office visit with a list of what to carry.

Code: `apps/api/src/modules/whatsapp/` (`bot.ts` = conversation, `cloud.ts` = Meta API, `routes.ts` = webhook). Tests: `apps/api/test/whatsapp.test.ts`.

## What it does and does not do

- Uses the same document reader and the same issue and roadmap rules as the web app.
- Asks for consent before reading any photo. `मिटाओ` / `delete` wipes the chat's data at once; otherwise it is dropped after 24 hours.
- Conversation state is kept in server memory only, keyed by a keyed hash of the phone number. **A restart or redeploy forgets all chats.** Fine for a demo; a pilot needs a database table.
- Voice notes are not understood yet (it asks the user to type or send a photo).
- Limits: 8 photos per chat, the global daily scan cap (`AI_GLOBAL_SCAN_DAILY_LIMIT`), 20 messages a minute per sender.
- It is guidance, not a legal decision; every result says so.

## Setup (about 30 minutes; MK does the Meta parts, never share the token in chat)

1. **Meta developer account**: https://developers.facebook.com → My Apps → Create app → type *Business* → add the **WhatsApp** product.
2. **WhatsApp → API Setup**: Meta gives a free **test number**. Copy the **Phone number ID**. Under "To", add and verify up to **5 phone numbers** (your team's and the judges' phones). Only these can chat with the test number.
3. **Access token**: the temporary token on API Setup lasts 24 hours. For the hackathon make a permanent one: Business Settings → System users → add a system user (Admin) → Generate token for your app with `whatsapp_business_messaging` and `whatsapp_business_management`.
4. **App secret**: App → Settings → Basic → App secret.
5. **Verify token**: make up a random string of 16+ characters (e.g. `openssl rand -hex 16`).
6. **Put the four values in Render** (staging service → Environment): `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`. The service restarts.
7. **Webhook**: WhatsApp → Configuration → Webhook → Callback URL `https://<staging host>/api/whatsapp/webhook`, Verify token = the one from step 5 → *Verify and save*. Then **Subscribe** to the `messages` field.
8. From a verified phone, send `नमस्ते` to the test number.

The test number shows as a Meta test business. A real public number needs Meta business verification (time unknown, can take days); not needed for the demo.

## Demo script

Use a synthetic Jamabandi printout (test-fixtures). Owner deceased, wife + son + daughter.
`नमस्ते` → `1` → photo → `1` (correct) → `2` (owner has died) → `मीरा पत्नी, राजू बेटा, सीता बेटी` → result.
Keep a screen recording as backup in case the venue Wi-Fi or Meta is slow.
