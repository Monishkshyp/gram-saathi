import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { loadConfig } from '../src/config.ts';
import { buildApp } from '../src/app.ts';
import { MemoryStorage } from '../src/storage/storage.ts';
import { handle, newSession, parseFamily, type BotDeps } from '../src/modules/whatsapp/bot.ts';
import { validSignature } from '../src/modules/whatsapp/cloud.ts';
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
const deps = (scan: () => Promise<ScanResult> = async () => JAMABANDI): BotDeps => ({
  readMedia: async () => ({ bytes: Buffer.from('img'), mime: 'image/jpeg' }), scan, now: () => new Date('2026-12-11T10:00:00Z'), maxScansPerSession: 3,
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
  assert.match((await handle(s, { kind: 'text', text: 'हाँ' }, d))[0]!, /जीवित/);
  assert.equal(s.c.record.owner.source, 'confirmed');
  assert.match((await handle(s, { kind: 'text', text: '2' }, d))[0]!, /बेटियों/);
  const r6 = await handle(s, { kind: 'text', text: 'मीरा पत्नी, राजू बेटा, सीता बेटी' }, d);
  assert.match(r6[0]!, /सीता \(बेटी\)/);
  assert.match(r6[1]!, /इंतक़ाल/, 'deceased owner still on record is flagged');
  assert.match(r6[2]!, /अगला क़दम/); assert.match(r6[2]!, /मृत्यु प्रमाण पत्र/); assert.match(r6[2]!, /क़ानूनी फ़ैसला नहीं/);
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
    if (url.endsWith('/v23.0/555')) return Response.json({ url: 'https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=555', mime_type: 'image/jpeg', file_size: 10 });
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
