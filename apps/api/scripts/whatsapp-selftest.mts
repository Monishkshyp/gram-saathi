/**
 * WhatsApp Cloud API self-test. Run it AFTER setting the WHATSAPP_* variables. No dependencies: Node 22.18+ (plain fetch).
 *
 *   node --env-file-if-exists=.env apps/api/scripts/whatsapp-selftest.mts [options]      (from the repository root)
 *
 * Options
 *   --base-url https://gram-saathi-staging.onrender.com   where the API runs (default: PUBLIC_ORIGIN if https, else the staging URL)
 *   --check-webhook          also call our own deployed webhook: the verify handshake and one signed empty POST
 *   --to 91XXXXXXXXXX        send one test message to this number (country code, digits only)
 *   --template hello_world   send this approved template (language en_US) instead of a text. Use it when the
 *                            number has not written to the bot in the last 24 hours (else Meta refuses with 131047).
 *   --dry-run                check config and print what would be sent; no network at all
 *
 * The token is only ever sent to graph.facebook.com (and the verify token / a signature only to --base-url).
 * Nothing secret is printed. A 200 from Meta means "accepted", not "delivered": look at the phone.
 */
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const opt = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };

const env = process.env;
const STAGING = 'https://gram-saathi-staging.onrender.com';
// PUBLIC_ORIGIN is used only when it is https (Meta refuses plain http and localhost); otherwise staging.
const base = (opt('base-url') ?? (env.PUBLIC_ORIGIN?.startsWith('https://') ? env.PUBLIC_ORIGIN : STAGING)).replace(/\/$/, '');
const version = env.WHATSAPP_GRAPH_VERSION || 'v23.0';
const token = env.WHATSAPP_TOKEN ?? '';
const phoneId = env.WHATSAPP_PHONE_NUMBER_ID ?? '';
const appSecret = env.WHATSAPP_APP_SECRET ?? '';
const verifyToken = env.WHATSAPP_VERIFY_TOKEN ?? '';
const to = opt('to');
const template = opt('template');
const dry = flag('dry-run');

let failed = false;
const ok = (m: string) => console.log(`  OK    ${m}`);
const bad = (m: string) => { failed = true; console.log(`  FAIL  ${m}`); };
const warn = (m: string) => console.log(`  WARN  ${m}`);

const HINTS: Record<number, string> = {
  0: 'token invalid or revoked: generate a new one',
  10: 'permission missing: token needs whatsapp_business_messaging + whatsapp_business_management',
  100: 'bad parameter: is WHATSAPP_PHONE_NUMBER_ID the Phone number ID (not the WhatsApp Business Account ID)?',
  190: 'token expired: the API Setup token is temporary; make a System User token',
  200: 'system user has no access: assign the app and the WhatsApp account to the system user',
  131030: 'recipient not in allowed list: add and verify this number under WhatsApp > API Setup > To (test number: max 5)',
  131047: 'more than 24 h since this number last wrote: send "hi" from the phone first, or use --template hello_world',
  131026: 'undeliverable: number not on WhatsApp, or old app',
  133010: 'phone number not registered on the Cloud API',
};

async function graph(path: string, init: RequestInit = {}): Promise<{ status: number; json: any }> {
  const res = await fetch(`https://graph.facebook.com/${version}/${path}`, {
    ...init, headers: { authorization: `Bearer ${token}`, ...(init.body ? { 'content-type': 'application/json' } : {}) }, signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let json: any; try { json = JSON.parse(text); } catch { json = { raw: text.slice(0, 300) }; }
  return { status: res.status, json };
}
const explain = (j: any) => {
  const e = j?.error; if (!e) return JSON.stringify(j);
  return `code ${e.code}: ${e.message}${e.error_data?.details ? ` | ${e.error_data.details}` : ''}${HINTS[e.code] ? `\n        hint: ${HINTS[e.code]}` : ''}${e.fbtrace_id ? `\n        fbtrace_id: ${e.fbtrace_id}` : ''}`;
};

console.log('\n1. Configuration (values are not printed)');
const missing = ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN'].filter(n => !env[n]);
if (missing.length) bad(`missing: ${missing.join(', ')}`); else ok('all four WHATSAPP_* variables are set');
if (phoneId && !/^[0-9]{5,30}$/.test(phoneId)) bad('WHATSAPP_PHONE_NUMBER_ID should be digits only (the Phone number ID from API Setup, not the phone number with +)');
if (verifyToken && verifyToken.length < 16) bad('WHATSAPP_VERIFY_TOKEN must be at least 16 characters (the API refuses to start otherwise)');
if (appSecret && !/^[0-9a-f]{32}$/i.test(appSecret)) warn('WHATSAPP_APP_SECRET does not look like a 32-character hex App secret (App settings > Basic)');
if (token && !token.startsWith('EAA')) warn('WHATSAPP_TOKEN does not start with "EAA"; Meta access tokens normally do');
if (!/^v\d+\.\d+$/.test(version)) bad(`WHATSAPP_GRAPH_VERSION "${version}" should look like v23.0`); else ok(`Graph API version ${version}`);
if (to && !/^[0-9]{8,15}$/.test(to)) bad('--to must be the number with country code, digits only, e.g. 919812345678');

const webhookUrl = `${base}/api/whatsapp/webhook`;
console.log('\n2. Paste this in Meta > WhatsApp > Configuration > Webhook');
console.log(`  Callback URL : ${webhookUrl}`);
console.log('  Verify token : the value of WHATSAPP_VERIFY_TOKEN (exactly the same string)');
console.log('  Then click "Manage" next to Webhook fields and subscribe to: messages');

if (dry) {
  console.log('\n--dry-run: no network calls made.');
  if (to) console.log(`  would POST https://graph.facebook.com/${version}/<phone-number-id>/messages to ${to.slice(0, 4)}… ${template ? `template ${template}` : 'type text'}`);
  process.exit(failed ? 1 : 0);
}
if (missing.length) { console.log('\nFix the configuration first.'); process.exit(1); }

console.log('\n3. Token and Phone number ID (GET /{phone-number-id})');
try {
  const r = await graph(`${encodeURIComponent(phoneId)}?fields=display_phone_number,verified_name,quality_rating`);
  if (r.status === 200) ok(`number ${r.json.display_phone_number} "${r.json.verified_name}" quality ${r.json.quality_rating ?? 'n/a'}`);
  else bad(`HTTP ${r.status} ${explain(r.json)}`);
} catch (e) { bad(`could not reach graph.facebook.com: ${(e as Error).message}`); }

if (flag('check-webhook')) {
  console.log(`\n4. Our webhook at ${base}`);
  console.log('  (a Render free service that was asleep can take about a minute to wake up)');
  try {
    const challenge = String(crypto.randomInt(1e9));
    const res = await fetch(`${webhookUrl}?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(verifyToken)}&hub.challenge=${challenge}`, { signal: AbortSignal.timeout(90_000) });
    const body = await res.text();
    if (res.status === 200 && body === challenge) ok('verify handshake works (the server has the same WHATSAPP_VERIFY_TOKEN)');
    else if (res.status === 404) bad('404: the webhook route is not mounted. The server does not have all four WHATSAPP_* variables, or is not redeployed yet');
    else if (res.status === 403) bad('403: the server has a different WHATSAPP_VERIFY_TOKEN');
    else bad(`unexpected HTTP ${res.status}`);
    const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });
    const sig = 'sha256=' + crypto.createHmac('sha256', appSecret).update(payload).digest('hex');
    const p = await fetch(webhookUrl, { method: 'POST', headers: { 'content-type': 'application/json', 'x-hub-signature-256': sig }, body: payload, signal: AbortSignal.timeout(90_000) });
    await p.body?.cancel();
    if (p.status === 200) ok('signed POST accepted (the server has the same WHATSAPP_APP_SECRET)');
    else if (p.status === 401) bad('401: the server has a different WHATSAPP_APP_SECRET');
    else bad(`signed POST got HTTP ${p.status}`);
  } catch (e) { bad(`could not reach ${base}: ${(e as Error).message}`); }
}

if (to) {
  console.log(`\n5. Send ${template ? `template "${template}"` : 'a text'} to ${to.slice(0, 4)}…`);
  const msg = template
    ? { messaging_product: 'whatsapp', to, type: 'template', template: { name: template, language: { code: 'en_US' } } }
    : { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { preview_url: false, body: `Gram Saathi self-test ${new Date().toISOString()}` } };
  try {
    const r = await graph(`${encodeURIComponent(phoneId)}/messages`, { method: 'POST', body: JSON.stringify(msg) });
    if (r.status === 200 && r.json?.messages?.[0]?.id) {
      ok(`Meta ACCEPTED the message (id ${r.json.messages[0].id}${r.json.messages[0].message_status ? `, ${r.json.messages[0].message_status}` : ''}).`);
      console.log('        Accepted is not delivered: check the phone. If nothing arrives, a "failed" status shows up in the server logs.');
    } else bad(`HTTP ${r.status} ${explain(r.json)}`);
  } catch (e) { bad(`could not reach graph.facebook.com: ${(e as Error).message}`); }
}

console.log(failed ? '\nSome checks FAILED (see above).\n' : '\nAll checks that ran passed.\n');
process.exit(failed ? 1 : 0);
