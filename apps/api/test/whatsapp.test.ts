import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { loadConfig } from '../src/config.ts';
import { buildApp } from '../src/app.ts';
import { MemoryStorage } from '../src/storage/storage.ts';
import Fastify from 'fastify';
import { handle, newSession, parseCorrection, parseFamily, parseOwners, type BotDeps } from '../src/modules/whatsapp/bot.ts';
import { whatsappRoutes, SWEEP_EVERY_MS } from '../src/modules/whatsapp/routes.ts';
import { clip, GraphError, validSignature, WhatsAppClient } from '../src/modules/whatsapp/cloud.ts';
import type { ScanResult } from '../src/ai/prompts.ts';
import { fakeProvider, sharedDb, testKeys, SUPA, ORIGIN } from './helpers.ts';

const field = (value: string | null, confidence = 0.95) => ({ value, confidence });
const JAMABANDI: ScanResult = {
  kind: 'record_of_rights', language: 'Hindi', summary: 'Synthetic Jamabandi', synthetic: true, quality: { readable: true, note: '' },
  fields: {
    village: field('Demo Nagar'), tehsil: field('Demo Tehsil'), district: field('Demo'), year: field('2025-26'), khewat: field('112'), khatauni: field('140'),
    khasra: field('45//12'), area: field('16'), unit: field('kanal'), owner: field('Ramesh Kumar'), share: field('1/1'), landUse: field(null, 0), remarks: field(null, 0),
  },
  facts: {},
};
/** Says "1" (or the given word) to the read-back, then "1" to each record-number check that follows; returns the last replies. */
async function confirmAll(s: ReturnType<typeof newSession>, d: BotDeps, word = '1') {
  let r = await handle(s, { kind: 'text', text: word }, d);
  while (s.step === 'idcheck') r = await handle(s, { kind: 'text', text: '1' }, d);
  return r;
}
const deps = (scan: () => Promise<ScanResult> = async () => JAMABANDI): BotDeps => ({
  readMedia: async (id) => ({ bytes: Buffer.from(`img-${id}`), mime: 'image/jpeg' }), scan, now: () => new Date('2026-12-11T10:00:00Z'), maxScansPerSession: 3,
});

test('family list in Hindi or English is understood; nonsense is refused', () => {
  assert.deepEqual(parseFamily('मीरा पत्नी, राजू बेटा, सीता बेटी'), [
    { name: 'मीरा', relation: 'Spouse' }, { name: 'राजू', relation: 'Son' }, { name: 'सीता', relation: 'Daughter' }]);
  assert.deepEqual(parseFamily('Meera Devi - wife\nSita daughter'), [{ name: 'Meera Devi', relation: 'Spouse' }, { name: 'Sita', relation: 'Daughter' }]);
  assert.deepEqual(parseFamily('बेटी सीता'), [{ name: 'सीता', relation: 'Daughter' }]);
  assert.equal(parseFamily('hello'), null);
  assert.equal(parseFamily('Ram, Shyam'), null);
});

test('whole Hindi journey: consent, photo, read-back, deceased owner, family, problems and next step', async () => {
  const s = newSession(); const d = deps();
  const r1 = await handle(s, { kind: 'text', text: 'नमस्ते' }, d);
  assert.match(r1[0]!, /सहमत/); assert.equal(s.step, 'consent');
  assert.match((await handle(s, { kind: 'media', mediaId: '1', mime: 'image/jpeg' }, d))[0]!, /सहमत/, 'no photo is read before consent');
  assert.match((await handle(s, { kind: 'text', text: '1' }, d))[0]!, /फ़ोटो भेजें/);
  const r3 = await handle(s, { kind: 'media', mediaId: '123', mime: 'image/jpeg' }, d);
  assert.match(r3[0]!, /Ramesh Kumar/); assert.match(r3[0]!, /16 kanal/); assert.match(r3[0]!, /नमूना/);
  assert.equal(s.step, 'confirm');
  const ids = await handle(s, { kind: 'text', text: 'हाँ' }, d);
  assert.equal(s.step, 'idcheck', 'record numbers are checked one by one before anything else'); assert.match(ids[0]!, /एक-एक निशान/);
  assert.match((await confirmAll(s, d, '1'))[0]!, /जीवित/);
  assert.equal(s.c.record.owner.source, 'confirmed');
  assert.match((await handle(s, { kind: 'text', text: '2' }, d))[0]!, /बेटियों/);
  const r6 = await handle(s, { kind: 'text', text: 'मीरा पत्नी, राजू बेटा, सीता बेटी' }, d);
  assert.match(r6[0]!, /सीता \(बेटी\)/); assert.match(r6[1]!, /वसीयत/, 'then asks about a will');
  const r7 = await handle(s, { kind: 'text', text: '4' }, d);
  assert.match(r7[0]!, /इंतक़ाल/, 'deceased owner still on record is flagged');
  assert.match(r7[1]!, /अगला क़दम/); assert.match(r7[1]!, /मृत्यु प्रमाण पत्र/); assert.match(r7[1]!, /क़ानूनी फ़ैसला नहीं/);
  assert.equal(s.c.heirs.length, 3);
});

test('English, blurry photo, wrong read-back, per-chat limit and delete', async () => {
  const s = newSession();
  let calls = 0;
  const blurry: ScanResult = { ...JAMABANDI, quality: { readable: false, note: 'blur' } };
  const d = deps(async () => (++calls === 1 ? blurry : JAMABANDI));
  assert.match((await handle(s, { kind: 'text', text: 'hello' }, d))[0]!, /सहमत/, 'a plain greeting starts in Hindi');
  assert.match((await handle(s, { kind: 'text', text: 'English' }, d))[0]!, /Do you agree/);
  await handle(s, { kind: 'text', text: 'yes' }, d);
  assert.match((await handle(s, { kind: 'media', mediaId: '1', mime: 'image/jpeg' }, d))[0]!, /could not read/);
  assert.equal(s.step, 'photo');
  await handle(s, { kind: 'media', mediaId: '2', mime: 'image/jpeg' }, d);
  assert.match((await handle(s, { kind: 'text', text: '2' }, d))[0]!, /send one clear photo/);
  await handle(s, { kind: 'media', mediaId: '3', mime: 'image/jpeg' }, d);
  assert.match((await handle(s, { kind: 'media', mediaId: '4', mime: 'image/jpeg' }, d))[0]!, /limit/);
  assert.match((await handle(s, { kind: 'audio' }, d))[0]!, /voice/);
  assert.match((await handle(s, { kind: 'text', text: 'delete' }, d))[0]!, /deleted/);
  assert.equal(s.step, 'new'); assert.equal(s.c.record.owner.value, '');
});

test('a failing AI read is reported plainly, never as a result', async () => {
  const s = newSession(); const d = deps(async () => { throw new Error('provider down'); });
  await handle(s, { kind: 'text', text: 'hi' }, d); await handle(s, { kind: 'text', text: '1' }, d);
  assert.match((await handle(s, { kind: 'media', mediaId: '1', mime: 'image/jpeg' }, d))[0]!, /ठीक|फिर|try again|बाद/);
  assert.equal(s.step, 'photo');
});

test('signature check', () => {
  const raw = Buffer.from('{"a":1}');
  const sig = 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(raw).digest('hex');
  assert.equal(validSignature('app-secret', raw, sig), true);
  assert.equal(validSignature('other', raw, sig), false);
  assert.equal(validSignature('app-secret', raw, undefined), false);
  assert.equal(validSignature('app-secret', raw, 'sha256=zz'), false);
});

test('webhook: verify handshake, refuses unsigned posts, replies through the Cloud API without leaking the token', async () => {
  const wa = { token: 'EAAtesttoken', phoneNumberId: '1111', appSecret: 'app-secret', verifyToken: 'verify-token-123456', graphVersion: 'v23.0' };
  const config = loadConfig({ env: 'test', supabaseUrl: SUPA, supabasePublishableKey: 'sb_publishable_test', publicOrigin: ORIGIN, secret: 'x'.repeat(40), trustProxyHops: 0, whatsapp: wa });
  const db = await sharedDb(); const { privateKey, jwks } = await testKeys();
  const sent: { to: string; body: string }[] = []; const calls: string[] = [];
  const fakeFetch = (async (url: string, init: any) => {
    calls.push(url); assert.equal(init.headers.authorization, 'Bearer EAAtesttoken');
    if (url.endsWith('/1111/messages')) { const b = JSON.parse(init.body); sent.push({ to: b.to, body: b.text.body }); return new Response('{}', { status: 200 }); }
    if (url === 'https://graph.facebook.com/v23.0/555?phone_number_id=1111') return Response.json({ url: 'https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=555', mime_type: 'image/jpeg', file_size: 10 });
    if (url.startsWith('https://lookaside.fbsbx.com/')) return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'image/jpeg' } });
    return new Response('', { status: 404 });
  }) as typeof fetch;
  const ai = { name: 'fake', model: 'fake', chat: async () => 'x', scan: async () => JSON.stringify(JAMABANDI) };
  const hooks: { idle?: () => Promise<void> } = {};
  const app = await buildApp({ config, db, provider: fakeProvider(db, privateKey), jwks, logger: false, storage: new MemoryStorage(), aiProvider: ai as any, whatsappFetch: fakeFetch, whatsappHooks: hooks });
  await app.ready();

  const ok = await app.inject({ method: 'GET', url: '/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=verify-token-123456&hub.challenge=42' });
  assert.equal(ok.statusCode, 200); assert.equal(ok.body, '42');
  assert.equal((await app.inject({ method: 'GET', url: '/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=wrong-token-1234567&hub.challenge=42' })).statusCode, 403);

  const post = (msgs: any[], sign = true) => {
    const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ value: { metadata: { phone_number_id: '1111' }, messages: msgs } }] }] });
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (sign) headers['x-hub-signature-256'] = 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(payload).digest('hex');
    return app.inject({ method: 'POST', url: '/api/whatsapp/webhook', headers, payload });
  };
  assert.equal((await post([{ id: 'm0', from: '919999999999', type: 'text', text: { body: 'hi' } }], false)).statusCode, 401);
  assert.equal(sent.length, 0);

  assert.equal((await post([{ id: 'm1', from: '919999999999', type: 'text', text: { body: 'नमस्ते' } }])).statusCode, 200);
  await post([{ id: 'm1', from: '919999999999', type: 'text', text: { body: 'नमस्ते' } }]); // Meta retry: handled once
  await hooks.idle!();
  assert.equal(sent.length, 1); assert.equal(sent[0]!.to, '919999999999'); assert.match(sent[0]!.body, /ग्राम साथी/);

  await post([{ id: 'm2', from: '919999999999', type: 'text', text: { body: '1' } }]);
  await post([{ id: 'm3', from: '919999999999', type: 'image', image: { id: '555', mime_type: 'image/jpeg' } }]);
  await hooks.idle!();
  const bodies = sent.map(s => s.body).join('\n---\n');
  assert.match(bodies, /पढ़ रहा हूँ/); assert.match(bodies, /Ramesh Kumar/);
  assert.ok(calls.every(u => u.startsWith('https://graph.facebook.com/') || u.startsWith('https://lookaside.fbsbx.com/')), 'token only sent to Meta hosts');

  // another sender gets their own conversation
  await post([{ id: 'm4', from: '918888888888', type: 'text', text: { body: 'English' } }]);
  await hooks.idle!();
  assert.match(sent.at(-1)!.body, /Do you agree/);
  await app.close();
});

test('partly configured WhatsApp settings are refused at start-up', () => {
  const keep = { ...process.env };
  try {
    process.env.WHATSAPP_TOKEN = 't'; delete process.env.WHATSAPP_APP_SECRET;
    assert.throws(() => loadConfig({ env: 'test', secret: 'x'.repeat(40) }), /partly configured/);
  } finally { process.env = keep; }
});

const WA = { token: 'EAAtesttoken', phoneNumberId: '1111', appSecret: 'app-secret', verifyToken: 'verify-token-123456', graphVersion: 'v23.0' };

test('Cloud API client: send body shape, BSUID recipient, honest Graph errors without the number, 4096-char cap', async () => {
  const reqs: { url: string; body: any }[] = [];
  let next: Response = Response.json({ messaging_product: 'whatsapp', contacts: [{ input: '919999999999', wa_id: '919999999999' }], messages: [{ id: 'wamid.ABC' }] });
  const f = (async (url: string, init: any) => { reqs.push({ url, body: JSON.parse(init.body) }); return next; }) as typeof fetch;
  const c = new WhatsAppClient(WA, f);
  assert.equal(await c.sendText('919999999999', 'hello'), 'wamid.ABC');
  assert.equal(reqs[0]!.url, 'https://graph.facebook.com/v23.0/1111/messages');
  assert.deepEqual(reqs[0]!.body, { messaging_product: 'whatsapp', recipient_type: 'individual', to: '919999999999', type: 'text', text: { preview_url: false, body: 'hello' } });

  next = Response.json({ messages: [{ id: 'wamid.DEF' }] });
  await c.sendText({ userId: 'IN.13491208655302741918' }, 'hi');
  assert.equal(reqs[1]!.body.recipient, 'IN.13491208655302741918'); assert.equal(reqs[1]!.body.to, undefined);
  next = Response.json({});
  await c.sendText({ phone: '919999999999', userId: 'IN.1349' }, 'hi');
  assert.equal(reqs[2]!.body.to, '919999999999', 'phone number preferred when both are known');
  await assert.rejects(c.sendText({}, 'x'), /no recipient/);

  next = Response.json({ error: { message: '(#131030) Recipient phone number not in allowed list', type: 'OAuthException', code: 131030,
    error_data: { messaging_product: 'whatsapp', details: 'Recipient phone number not in allowed list: +91 9999999999 919999999999' }, fbtrace_id: 'Atrace' } }, { status: 400 });
  const err: any = await c.sendText('919999999999', 'x').catch(e => e);
  assert.ok(err instanceof GraphError); assert.equal(err.code, 131030); assert.equal(err.status, 400); assert.equal(err.fbtraceId, 'Atrace');
  assert.match(err.message, /code 131030/); assert.match(err.message, /allowed list/); assert.match(err.message, /API Setup/);
  assert.doesNotMatch(err.message, /9999999999/, 'recipient number is masked');
  next = Response.json({ error: { message: 'Re-engagement message', code: 131047 } }, { status: 400 });
  assert.match((await c.sendText('919999999999', 'x').catch(e => e)).message, /24-hour/);
  next = new Response('<html>bad gateway</html>', { status: 502 });
  assert.match((await c.sendText('919999999999', 'x').catch(e => e)).message, /HTTP 502/);

  assert.equal(clip('a'.repeat(5000)).length, 4096);
  const emoji = 'a'.repeat(4095) + '🙏';
  assert.equal(clip(emoji), 'a'.repeat(4095), 'never splits an emoji in half');
  assert.equal(clip('short'), 'short');
});

test('media download: id lookup scoped to our number, token only to Meta hosts, size cap', async () => {
  const urls: string[] = [];
  let lookup: any = { url: 'https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=7', mime_type: 'image/jpeg', file_size: 3 };
  const f = (async (url: string, init: any) => {
    urls.push(url); assert.equal(init.headers.authorization, 'Bearer EAAtesttoken');
    if (url.startsWith('https://graph.facebook.com/')) return Response.json(lookup);
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/jpeg' } });
  }) as typeof fetch;
  const c = new WhatsAppClient(WA, f, 100);
  const got = await c.download('7');
  assert.equal(got.mime, 'image/jpeg'); assert.equal(got.bytes.length, 3);
  assert.equal(urls[0], 'https://graph.facebook.com/v23.0/7?phone_number_id=1111');
  await assert.rejects(c.download('../me'), /bad media id/);
  lookup = { url: 'https://evil.example.com/x', mime_type: 'image/jpeg', file_size: 3 };
  const before = urls.length;
  await assert.rejects(c.download('8'), /unexpected media host/);
  assert.equal(urls.length, before + 1, 'token never sent to a non-Meta host');
  lookup = { url: 'https://lookaside.fbsbx.com/x', mime_type: 'image/jpeg', file_size: 1000 };
  await assert.rejects(c.download('9'), /too large/);
});

test('webhook: username users (BSUID only), reactions, status reports, other phone ids, charset content type', async () => {
  const config = loadConfig({ env: 'test', supabaseUrl: SUPA, supabasePublishableKey: 'sb_publishable_test', publicOrigin: ORIGIN, secret: 'x'.repeat(40), trustProxyHops: 0, whatsapp: WA });
  const db = await sharedDb(); const { privateKey, jwks } = await testKeys();
  const sent: any[] = [];
  const fakeFetch = (async (url: string, init: any) => {
    if (url.endsWith('/1111/messages')) { sent.push(JSON.parse(init.body)); return Response.json({ messages: [{ id: 'wamid.X' }] }); }
    return new Response('', { status: 404 });
  }) as typeof fetch;
  const logs: string[] = [];
  const ai = { name: 'fake', model: 'fake', chat: async () => 'x', scan: async () => JSON.stringify(JAMABANDI) };
  const hooks: { idle?: () => Promise<void> } = {};
  const app = await buildApp({ config, db, provider: fakeProvider(db, privateKey), jwks, logger: true, logLevel: 'info', logStream: { write: (c: string) => { logs.push(c); } },
    storage: new MemoryStorage(), aiProvider: ai as any, whatsappFetch: fakeFetch, whatsappHooks: hooks });
  await app.ready();
  const post = (value: any, contentType = 'application/json') => {
    const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '999', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '15550000000', phone_number_id: '1111' }, ...value } }] }] });
    return app.inject({ method: 'POST', url: '/api/whatsapp/webhook', headers: { 'content-type': contentType, 'x-hub-signature-256': 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(payload).digest('hex') }, payload });
  };

  // A user with a WhatsApp username: no `from`, only the business-scoped user id.
  const r = await post({ contacts: [{ profile: { name: 'A' }, user_id: 'IN.13491208655302741918' }], messages: [{ id: 'b1', from_user_id: 'IN.13491208655302741918', timestamp: '1', type: 'text', text: { body: 'hi' } }] }, 'application/json; charset=utf-8');
  assert.equal(r.statusCode, 200);
  await hooks.idle!();
  assert.equal(sent.length, 1); assert.equal(sent[0].recipient, 'IN.13491208655302741918'); assert.equal(sent[0].to, undefined); assert.match(sent[0].text.body, /ग्राम साथी/);

  // Same person later also shows their number: same conversation (keyed by BSUID), reply goes to the number.
  await post({ messages: [{ id: 'b2', from: '919999999999', from_user_id: 'IN.13491208655302741918', type: 'text', text: { body: '1' } }] });
  await hooks.idle!();
  assert.equal(sent.length, 2); assert.equal(sent[1].to, '919999999999'); assert.match(sent[1].text.body, /फ़ोटो भेजें/, 'consent carried over');

  // A reaction and a status report get no reply; a failed status is logged with its code only.
  await post({ messages: [{ id: 'b3', from: '919999999999', type: 'reaction', reaction: { message_id: 'wamid.X', emoji: '👍' } }] });
  await post({ statuses: [{ id: 'wamid.X', status: 'failed', recipient_id: '919999999999', errors: [{ code: 131047, title: 'Re-engagement message' }] }] });
  await post({ statuses: [{ id: 'wamid.X', status: 'delivered', recipient_id: '919999999999' }] });
  // Another phone number id on the same account: ignored, with a hint in the log.
  const other = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ value: { metadata: { phone_number_id: '2222' }, messages: [{ id: 'b4', from: '919999999999', type: 'text', text: { body: 'hi' } }] } }] }] });
  assert.equal((await app.inject({ method: 'POST', url: '/api/whatsapp/webhook', headers: { 'content-type': 'application/json', 'x-hub-signature-256': 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(other).digest('hex') }, payload: other })).statusCode, 200);
  // Garbage sender ids are dropped.
  await post({ messages: [{ id: 'b5', from: 'abc', from_user_id: 'not a bsuid', type: 'text', text: { body: 'hi' } }] });
  await hooks.idle!();
  assert.equal(sent.length, 2);

  const all = logs.join('');
  assert.match(all, /whatsapp message delivery failed/); assert.match(all, /131047/);
  assert.match(all, /another phone_number_id/);
  assert.match(all, /whatsapp message received/);
  assert.doesNotMatch(all, /919999999999/, 'phone numbers never logged');
  assert.doesNotMatch(all, /EAAtesttoken/, 'token never logged');
  assert.doesNotMatch(all, /IN\.13491208655302741918/, 'BSUID never logged');
  await app.close();
});

test('webhook: a failed reply is logged with the Graph error code, and the webhook still answers 200', async () => {
  const config = loadConfig({ env: 'test', supabaseUrl: SUPA, supabasePublishableKey: 'sb_publishable_test', publicOrigin: ORIGIN, secret: 'x'.repeat(40), trustProxyHops: 0, whatsapp: WA });
  const db = await sharedDb(); const { privateKey, jwks } = await testKeys();
  const fakeFetch = (async () => Response.json({ error: { message: '(#131030) Recipient phone number not in allowed list', code: 131030, error_data: { details: 'Recipient phone number not in allowed list' } } }, { status: 400 })) as typeof fetch;
  const logs: string[] = [];
  const hooks: { idle?: () => Promise<void> } = {};
  const app = await buildApp({ config, db, provider: fakeProvider(db, privateKey), jwks, logger: true, logLevel: 'info', logStream: { write: (c: string) => { logs.push(c); } },
    storage: new MemoryStorage(), aiProvider: { name: 'fake', model: 'fake', chat: async () => 'x', scan: async () => '{}' } as any, whatsappFetch: fakeFetch, whatsappHooks: hooks });
  await app.ready();
  const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ value: { metadata: { phone_number_id: '1111' }, messages: [{ id: 'c1', from: '917777777777', type: 'text', text: { body: 'hi' } }] } }] }] });
  const res = await app.inject({ method: 'POST', url: '/api/whatsapp/webhook', headers: { 'content-type': 'application/json', 'x-hub-signature-256': 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(payload).digest('hex') }, payload });
  assert.equal(res.statusCode, 200);
  await hooks.idle!();
  const all = logs.join('');
  assert.match(all, /whatsapp message failed/); assert.match(all, /code 131030/); assert.match(all, /API Setup/);
  assert.doesNotMatch(all, /917777777777/);
  // wrong verify token and bad signature leave a hint in the log
  await app.inject({ method: 'GET', url: '/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=1' });
  await app.inject({ method: 'POST', url: '/api/whatsapp/webhook', headers: { 'content-type': 'application/json', 'x-hub-signature-256': 'sha256=00' }, payload });
  assert.match(logs.join(''), /verification refused/); assert.match(logs.join(''), /bad signature/);
  await app.close();
});

// ---- Regressions from the first live Meta test (12 Dec 2026). All mocked: no Meta, no AI provider. ----

/** The synthetic two-owner Jamabandi from test-fixtures (khasra 112//5/2). */
const TWO_OWNERS: ScanResult = {
  ...JAMABANDI,
  fields: { ...JAMABANDI.fields, khewat: field('K-014'), khatauni: field('KH-022'), khasra: field('112//5/2'), area: field('0.800'), unit: field('hectare'),
    owner: field('Aarav Kumar (1/2 share); Meera Kumar (1/2 share)'), year: field('2025-26') },
};
const startEnglish = async (s: ReturnType<typeof newSession>, d: BotDeps) => {
  await handle(s, { kind: 'text', text: 'English' }, d); await handle(s, { kind: 'text', text: 'yes' }, d);
  return (await handle(s, { kind: 'media', mediaId: '1', mime: 'image/jpeg' }, d)).join('\n');
};

test('record numbers are shown exactly as read: "112//5/2" is never shown as "112/5/2"', async () => {
  const s = newSession(); const readBack = await startEnglish(s, deps(async () => TWO_OWNERS));
  assert.ok(readBack.includes('`112//5/2`'), 'khasra in monospace, both slashes kept');
  assert.ok(!/112\/5\/2/.test(readBack.replace(/112\/\/5\/2/g, '')), 'no collapsed form anywhere');
  assert.ok(readBack.includes('`K-014`') && readBack.includes('`KH-022`'));
  assert.match(readBack, /character by character/i, 'tells the person how to check and correct');
  assert.match(readBack, /`112\/\/5\/2` ⚠️ \(you will check this next\)/, 'a number with slashes is flagged, even at full confidence');
  assert.match(readBack, /`K-014` ⚠️ \(you will check this next\)/, 'so is every other record number: confidence is never proof');
});

test('the live failure: "112/5/2" read with full confidence is still flagged for checking', async () => {
  const collapsed: ScanResult = { ...TWO_OWNERS, fields: { ...TWO_OWNERS.fields, khasra: field('112/5/2', 1) } };
  const readBack = await startEnglish(newSession(), deps(async () => collapsed));
  assert.match(readBack, /`112\/5\/2` ⚠️ \(you will check this next\)/);
});

test('an unsure record number is flagged, and a typed correction is kept exactly', async () => {
  const unsure: ScanResult = { ...TWO_OWNERS, fields: { ...TWO_OWNERS.fields, khasra: field('112/5/2', 0.7) } };
  const s = newSession(); const d = deps(async () => unsure);
  const readBack = await startEnglish(s, d);
  assert.match(readBack, /`112\/5\/2` ⚠️ \(you will check this next\)/);
  const r = await handle(s, { kind: 'text', text: 'khasra 112//5/2' }, d);
  assert.match(r[0]!, /`112\/\/5\/2`/); assert.equal(s.step, 'confirm', 'still asks to confirm after a correction');
  assert.equal(s.c.record.khasra.value, '112//5/2'); assert.equal(s.c.record.khasra.source, 'self');
  // Hindi correction words work too
  await handle(s, { kind: 'text', text: 'खेवट: K-014A' }, d);
  assert.equal(s.c.record.khewat.value, 'K-014A');
});

test('correction and owner parsing', () => {
  assert.deepEqual(parseCorrection('khasra 112//5/2'), { key: 'khasra', value: '112//5/2' });
  assert.deepEqual(parseCorrection('Khasra no. 45//12/1'), { key: 'khasra', value: '45//12/1' });
  assert.deepEqual(parseCorrection('खसरा नंबर: 112//5/2'), { key: 'khasra', value: '112//5/2' });
  assert.deepEqual(parseCorrection('khatauni = KH-022'), { key: 'khatauni', value: 'KH-022' });
  assert.equal(parseCorrection('yes'), null);
  assert.deepEqual(parseCorrection('khasra'), { key: 'khasra', unclear: 'no-value' }, 'a field word alone is asked about, not ignored');
  assert.deepEqual(parseCorrection('owner Ram'), { key: 'owner', value: 'Ram' }, 'owner names can now be corrected');
  assert.deepEqual(parseOwners('Aarav Kumar (1/2 share); Meera Kumar (1/2 share)'), ['Aarav Kumar', 'Meera Kumar']);
  assert.deepEqual(parseOwners('Aarav Kumar (1/2), Meera Kumar (1/2)'), ['Aarav Kumar', 'Meera Kumar']);
  assert.deepEqual(parseOwners('राम और श्याम'), ['राम', 'श्याम']);
  assert.deepEqual(parseOwners('Ramesh Kumar'), ['Ramesh Kumar']);
});

test('two owners are asked about one by one; a mixed answer is not applied to both', async () => {
  const s = newSession(); const d = deps(async () => TWO_OWNERS);
  await startEnglish(s, d);
  const q1 = (await confirmAll(s, d, 'yes'))[0]!;
  assert.match(q1, /\*2\* owners/); assert.match(q1, /Aarav Kumar/); assert.doesNotMatch(q1, /Meera/);
  const q2 = (await handle(s, { kind: 'text', text: '1' }, d))[0]!; // Aarav: alive
  assert.match(q2, /Meera Kumar/); assert.equal(s.step, 'alive');
  const q3 = (await handle(s, { kind: 'text', text: '2' }, d))[0]!; // Meera: passed away
  assert.match(q3, /Meera Kumar/); assert.equal(s.step, 'family');
  assert.equal(s.c.deceasedName, 'Meera Kumar', 'only the owner who passed away is treated as deceased');
  await handle(s, { kind: 'text', text: 'Rohan son, Isha daughter' }, d);
  const r = await handle(s, { kind: 'text', text: '4' }, d); // will: not sure
  const all = r.join('\n');
  assert.match(all, /Aarav Kumar: alive → no step for their share in this chat/, 'no statement about who owns what');
  assert.match(all, /Meera Kumar: passed away → report the inheritance of their share to the patwari \(unless it is already entered\)/);
});

test('two owners both alive: no deceased-owner problem; both passed away: the second is not dropped', async () => {
  const s = newSession(); const d = deps(async () => TWO_OWNERS);
  await startEnglish(s, d); await confirmAll(s, d, 'yes'); await handle(s, { kind: 'text', text: '1' }, d);
  const r = (await handle(s, { kind: 'text', text: '1' }, d)).join('\n');
  assert.equal(s.c.ownerDeceased, false); assert.equal(s.step, 'done'); assert.doesNotMatch(r, /passed away →/);
  const t = newSession();
  await startEnglish(t, d); await confirmAll(t, d, 'yes'); await handle(t, { kind: 'text', text: '2' }, d); await handle(t, { kind: 'text', text: '2' }, d);
  await handle(t, { kind: 'text', text: 'Rohan son' }, d);
  const r2 = (await handle(t, { kind: 'text', text: '4' }, d)).join('\n');
  assert.match(r2, /This chat covers Aarav Kumar's family/); assert.match(r2, /type \*new\*/);
});

test('the result names what was and was not checked, and never says "no major problem"', async () => {
  for (const lang of ['English', 'हिंदी']) {
    const s = newSession(); const d = deps(async () => TWO_OWNERS);
    await handle(s, { kind: 'text', text: lang }, d); await handle(s, { kind: 'text', text: '1' }, d);
    await handle(s, { kind: 'media', mediaId: '1', mime: 'image/jpeg' }, d);
    await confirmAll(s, d); await handle(s, { kind: 'text', text: '1' }, d);
    const r = (await handle(s, { kind: 'text', text: '1' }, d)).join('\n');
    assert.equal(s.step, 'done');
    assert.doesNotMatch(r, /major problem|बड़ी गड़बड़ी/);
    if (lang === 'English') { assert.match(r, /In the checks I can do/); assert.match(r, /What I could not check/); assert.match(r, /latest record/); assert.match(r, /court cases/); }
    else { assert.match(r, /नहीं जाँच सका/); assert.match(r, /कोर्ट केस/); }
  }
});

/** Mounts only the WhatsApp routes, with a clock the test controls. */
async function waApp(scanText = JSON.stringify(TWO_OWNERS)) {
  let t = new Date('2026-12-12T10:00:00Z').getTime();
  const prompts: string[] = []; const sent: string[] = [];
  const fakeFetch = (async (url: string, init: any) => {
    if (url.endsWith('/1111/messages')) { sent.push(JSON.parse(init.body).text.body); return new Response('{}', { status: 200 }); }
    if (url.includes('/555?')) return Response.json({ url: 'https://lookaside.fbsbx.com/x', mime_type: 'image/jpeg', file_size: 3 });
    if (url.startsWith('https://lookaside.fbsbx.com/')) return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'image/jpeg' } });
    return new Response('', { status: 404 });
  }) as typeof fetch;
  const hooks: { idle?: () => Promise<void>; sweep?: () => Promise<void>; size?: () => Promise<number> } = {};
  const app = Fastify();
  await app.register(whatsappRoutes({ wa: { token: 'EAAtesttoken', phoneNumberId: '1111', appSecret: 'app-secret', verifyToken: 'verify-token-123456', graphVersion: 'v23.0' },
    provider: { name: 'fake', model: 'fake', chat: async () => 'x', scan: async (a: { prompt: string }) => { prompts.push(a.prompt); return scanText; } } as any,
    secret: 'x'.repeat(40), maxBytes: 1_000_000, globalScanDailyLimit: 50, fetchImpl: fakeFetch, now: () => new Date(t), hooks }), { prefix: '/wa' });
  await app.ready();
  let n = 0;
  const say = async (from: string, m: object) => {
    const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ value: { metadata: { phone_number_id: '1111' }, messages: [{ id: `m${++n}`, from, ...m }] } }] }] });
    await app.inject({ method: 'POST', url: '/wa/webhook', payload, headers: { 'content-type': 'application/json', 'x-hub-signature-256': 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(payload).digest('hex') } });
    await hooks.idle!();
  };
  return { app, hooks, prompts, sent, say, advance: (ms: number) => { t += ms; } };
}

test('chats are cleared about 24 hours after the last message even if nobody writes again', async () => {
  const w = await waApp();
  await w.say('919000000001', { type: 'text', text: { body: 'English' } });
  await w.say('919000000001', { type: 'text', text: { body: 'yes' } });
  assert.equal(await w.hooks.size!(), 1);
  w.advance(23 * 3600_000); await w.hooks.sweep!(); assert.equal(await w.hooks.size!(), 1, 'kept within 24 hours');
  w.advance(3600_000 + SWEEP_EVERY_MS); await w.hooks.sweep!(); assert.equal(await w.hooks.size!(), 0, 'gone after 24 hours, with no new message');
  assert.ok(SWEEP_EVERY_MS <= 10 * 60_000, 'the timer runs at least every 10 minutes');
  await w.app.close();
});

test('"delete" removes the stored chat at once; the reading prompt insists on exact record numbers', async () => {
  const w = await waApp();
  await w.say('919000000002', { type: 'text', text: { body: 'English' } });
  await w.say('919000000002', { type: 'text', text: { body: 'yes' } });
  await w.say('919000000002', { type: 'image', image: { id: '555', mime_type: 'image/jpeg' } });
  assert.ok(w.sent.join('\n').includes('`112//5/2`'), 'the Cloud API body carries the identifier unchanged');
  assert.match(w.prompts[0]!, /never merge "\/\/" into "\/"/);
  assert.equal(await w.hooks.size!(), 1);
  await w.say('919000000002', { type: 'text', text: { body: 'delete' } });
  assert.equal(await w.hooks.size!(), 0); assert.match(w.sent.at(-1)!, /deleted/);
  await w.app.close();
});

test('same photo again: not read again at any step, nothing changes, the question is repeated; "new"/"delete" forget it; blurry is retried', async () => {
  let calls = 0, readings = 0; const blurry: ScanResult = { ...TWO_OWNERS, quality: { readable: false, note: 'blur' } };
  const d: BotDeps = { ...deps(async () => (++calls, TWO_OWNERS)), onReading: async () => { readings++; },
    readMedia: async (id) => ({ bytes: Buffer.from(id === 'b' ? 'blurry-bytes' : id === 'other' ? 'other-bytes' : 'same-bytes'), mime: 'image/jpeg' }) };
  const s = newSession();
  await handle(s, { kind: 'text', text: 'English' }, d); await handle(s, { kind: 'text', text: 'yes' }, d);
  await handle(s, { kind: 'media', mediaId: 'm1', mime: 'image/jpeg' }, d); assert.equal(calls, 1); assert.equal(readings, 1); assert.equal(s.step, 'confirm');
  // confirm step: a typed correction survives the same photo arriving again
  await handle(s, { kind: 'text', text: 'khasra 112//5/2' }, d);
  const r1 = await handle(s, { kind: 'media', mediaId: 'm2', mime: 'image/jpeg' }, d); // new media id, same bytes (forwarded / re-picked)
  assert.equal(calls, 1, 'no second AI call'); assert.equal(readings, 1, 'no "Reading…" for a photo already read'); assert.equal(s.scans, 1, 'photo limit untouched');
  assert.match(r1[0]!, /already in your case/); assert.match(r1[1]!, /correct/i, 'repeats the confirm question');
  assert.equal(s.step, 'confirm'); assert.equal(s.c.record.khasra.value, '112//5/2'); assert.equal(s.c.record.khasra.source, 'self');
  // alive / family steps: a photo is never read and never taken as an answer
  await confirmAll(s, d); assert.equal(s.step, 'alive');
  const ra = await handle(s, { kind: 'media', mediaId: 'm3', mime: 'image/jpeg' }, d);
  assert.equal(s.step, 'alive'); assert.ok(s.owners!.every(o => o.alive === null), 'no owner answered by a photo'); assert.match(ra.join('\n'), /Aarav Kumar/);
  await handle(s, { kind: 'text', text: '1' }, d); await handle(s, { kind: 'text', text: '2' }, d); assert.equal(s.step, 'family');
  assert.match((await handle(s, { kind: 'media', mediaId: 'm4', mime: 'image/jpeg' }, d))[0]!, /Write like this/); assert.equal(s.step, 'family');
  await handle(s, { kind: 'text', text: 'Rohan son' }, d); await handle(s, { kind: 'text', text: '1' }, d); assert.equal(s.step, 'done');
  // done step: the same photo does not restart the flow
  const heirs = s.c.heirs.length;
  const rd = await handle(s, { kind: 'media', mediaId: 'm5', mime: 'image/jpeg' }, d);
  assert.match(rd[0]!, /already in your case/); assert.equal(s.step, 'done'); assert.equal(s.c.heirs.length, heirs); assert.equal(s.c.ownerDeceased, true);
  assert.equal(calls, 1); assert.equal(readings, 1);
  // a different photo is read normally
  await handle(s, { kind: 'media', mediaId: 'other', mime: 'image/jpeg' }, d); assert.equal(calls, 2); assert.equal(readings, 2);
  // "new" clears what was read, the fingerprints included (as /privacy says): the same photo is a fresh reading
  await handle(s, { kind: 'text', text: 'new' }, d); assert.equal(s.seen, undefined);
  const rn = await handle(s, { kind: 'media', mediaId: 'm6', mime: 'image/jpeg' }, d);
  assert.equal(calls, 3); assert.doesNotMatch(rn.join('\n'), /already in your case/); assert.equal(s.step, 'confirm');
  // "delete" forgets it too
  await handle(s, { kind: 'text', text: 'delete' }, d); assert.equal(s.seen, undefined);
  await handle(s, { kind: 'text', text: 'English' }, d); await handle(s, { kind: 'text', text: 'yes' }, d);
  await handle(s, { kind: 'media', mediaId: 'm7', mime: 'image/jpeg' }, d); assert.equal(calls, 4);
  // a photo that could not be read is not remembered: sending it again gets a real second try
  let n = 0; const flaky: BotDeps = { ...d, scan: async () => (++n === 1 ? blurry : TWO_OWNERS) };
  const t = newSession(); await handle(t, { kind: 'text', text: 'English' }, flaky); await handle(t, { kind: 'text', text: 'yes' }, flaky);
  assert.match((await handle(t, { kind: 'media', mediaId: 'b', mime: 'image/jpeg' }, flaky))[0]!, /could not read/);
  const r3 = await handle(t, { kind: 'media', mediaId: 'b', mime: 'image/jpeg' }, flaky);
  assert.equal(n, 2); assert.doesNotMatch(r3.join('\n'), /already in your case/); assert.equal(t.step, 'confirm');
  // Hindi wording
  const h = newSession(); await handle(h, { kind: 'text', text: 'नमस्ते' }, d); await handle(h, { kind: 'text', text: '1' }, d);
  await handle(h, { kind: 'media', mediaId: 'x', mime: 'image/jpeg' }, d);
  assert.match((await handle(h, { kind: 'media', mediaId: 'y', mime: 'image/jpeg' }, d))[0]!, /पहले से है/);
});

test('webhook: the same photo twice (two message ids, one POST) is read once and "Reading…" is sent once; a Meta retry is ignored', async () => {
  const w = await waApp();
  await w.say('919000000003', { type: 'text', text: { body: 'English' } });
  await w.say('919000000003', { type: 'text', text: { body: 'yes' } });
  const before = w.sent.length;
  const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ value: { metadata: { phone_number_id: '1111' }, messages: [
    { id: 'p1', from: '919000000003', type: 'image', image: { id: '555', mime_type: 'image/jpeg' } },
    { id: 'p2', from: '919000000003', type: 'image', image: { id: '555', mime_type: 'image/jpeg' } },
    { id: 'p1', from: '919000000003', type: 'image', image: { id: '555', mime_type: 'image/jpeg' } }] } }] }] });
  await w.app.inject({ method: 'POST', url: '/wa/webhook', payload, headers: { 'content-type': 'application/json', 'x-hub-signature-256': 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(payload).digest('hex') } });
  await w.hooks.idle!();
  const out = w.sent.slice(before);
  assert.equal(w.prompts.length, 1, 'one AI reading');
  assert.equal(out.filter(b => /Reading…/.test(b)).length, 1, '"Reading…" only for the real reading');
  assert.equal(out.filter(b => /already in your case/.test(b)).length, 1, 'the second copy is recognised; the retried id is ignored');
  await w.app.close();
});
