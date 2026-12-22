/**
 * WhatsApp chats survive the server sleeping, restarting or being redeployed (they are kept in the database, encrypted, for 24 hours).
 * Reproduces the staging report of 16 Dec 2026: a reply 17 minutes later, after the free server slept, got the welcome message again.
 * Synthetic data only.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import Fastify from 'fastify';
import { whatsappRoutes, LOST_CHAT } from '../src/modules/whatsapp/routes.ts';
import { databaseStore, memoryStore, type SessionStore } from '../src/modules/whatsapp/store.ts';
import type { Database } from '../src/db/types.ts';
import { sharedDb } from './helpers.ts';

const SECRET = 's'.repeat(40);
const SCAN = JSON.stringify({
  kind: 'record_of_rights', language: 'Hindi', summary: 'Synthetic', synthetic: true, quality: { readable: true, note: '' },
  fields: { owner: { value: 'Ramesh Kumar', confidence: 0.95 }, khewat: { value: 'K-014', confidence: 0.95 }, khasra: { value: '112//5/2', confidence: 1 }, area: { value: '16', confidence: 0.9 }, unit: { value: 'kanal', confidence: 0.9 } },
  facts: {},
});
const PHONE = '919000000077';
let clock = Date.parse('2026-12-16T12:30:00Z');

/** One server process. Starting a second one on the same store is what happens when Render wakes the sleeping server. */
async function server(store: SessionStore) {
  const sent: string[] = [];
  const fakeFetch = (async (url: string, init: any) => {
    if (url.endsWith('/1111/messages')) { sent.push(JSON.parse(init.body).text.body); return new Response('{}', { status: 200 }); }
    if (url.includes('/555?')) return Response.json({ url: 'https://lookaside.fbsbx.com/x', mime_type: 'image/jpeg', file_size: 3 });
    if (url.startsWith('https://lookaside.fbsbx.com/')) return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'image/jpeg' } });
    return new Response('', { status: 404 });
  }) as typeof fetch;
  const hooks: { idle?: () => Promise<void>; sweep?: () => Promise<void>; size?: () => Promise<number> } = {};
  const app = Fastify();
  await app.register(whatsappRoutes({ wa: { token: 'EAAtesttoken', phoneNumberId: '1111', appSecret: 'app-secret', verifyToken: 'verify-token-123456', graphVersion: 'v23.0' },
    provider: { name: 'fake', model: 'fake', chat: async () => 'x', scan: async () => SCAN } as any,
    secret: SECRET, maxBytes: 1_000_000, globalScanDailyLimit: 50, fetchImpl: fakeFetch, now: () => new Date(clock), hooks, store }), { prefix: '/wa' });
  await app.ready();
  const say = async (id: string, m: object, from = PHONE) => {
    const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ value: { metadata: { phone_number_id: '1111' }, messages: [{ id, from, ...m }] } }] }] });
    await app.inject({ method: 'POST', url: '/wa/webhook', payload, headers: { 'content-type': 'application/json', 'x-hub-signature-256': 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(payload).digest('hex') } });
    await hooks.idle!();
    return sent.length;
  };
  const text = (id: string, body: string, from?: string) => say(id, { type: 'text', text: { body } }, from);
  return { app, sent, say, text, hooks };
}
/** English, consent, photo: the chat is now waiting at the first record-number check. */
async function midway(w: Awaited<ReturnType<typeof server>>) {
  await w.text('a1', 'English'); await w.text('a2', 'yes'); await w.say('a3', { type: 'image', image: { id: '555', mime_type: 'image/jpeg' } });
  await w.text('a4', '1'); // the reading is right
  assert.match(w.sent.at(-1)!, /Khewat\* \(1 of 2\)/, 'precondition: waiting at the first record-number check\n' + w.sent.map(x => x.slice(0, 140)).join('\n---\n'));
}
async function freshDb() { const db = await sharedDb(); await db.lite.exec('truncate public.wa_sessions, public.wa_seen_messages'); return db; }

test('a chat continues after the server sleeps and restarts (the staging report): no welcome, the next question', async () => {
  const db = await freshDb();
  const a = await server(databaseStore(db, SECRET));
  await midway(a); await a.text('a5', '1'); // khewat checked → khasra next
  assert.match(a.sent.at(-1)!, /Khasra\* \(2 of 2\)/);
  await a.app.close(); // the free server goes to sleep: its memory is gone
  clock += 17 * 60_000;
  const b = await server(databaseStore(db, SECRET)); // woken by the next message
  await b.text('b1', '1');
  const reply = b.sent.join('\n');
  assert.doesNotMatch(reply, /नमस्ते! मैं \*ग्राम साथी\* हूँ|I don't have an earlier chat/, 'not treated as a new user');
  assert.match(reply, /The owner on the record is \*Ramesh Kumar\*|alive|passed away/i, 'carries on to the next question');
  await b.app.close();
});

test('a delivery Meta repeats after a restart is not answered twice', async () => {
  const db = await freshDb();
  const a = await server(databaseStore(db, SECRET)); await midway(a); await a.app.close();
  const b = await server(databaseStore(db, SECRET));
  assert.equal(await b.text('a4', '1'), 0, 'message a4 was already handled before the restart');
  await b.app.close();
});

test('the stored chat is encrypted and keyed by a hash: no phone number, names, record numbers or answers in the table', async () => {
  const db = await freshDb();
  const a = await server(databaseStore(db, SECRET)); await midway(a); await a.app.close();
  const rows = (await db.lite.query<{ key: string; data: Uint8Array }>('select key, data from public.wa_sessions')).rows;
  assert.equal(rows.length, 1); assert.match(rows[0]!.key, /^[0-9a-f]{64}$/); assert.ok(!rows[0]!.key.includes(PHONE));
  const bytes = Buffer.from(rows[0]!.data).toString('latin1');
  for (const plain of [PHONE, 'Ramesh', 'K-014', '112//5/2', 'kanal', '"step"']) assert.ok(!bytes.includes(plain), `no plain ${plain}`);
  const seen = (await db.lite.query<{ message_key: string }>('select message_key from public.wa_seen_messages')).rows;
  assert.ok(seen.length >= 4 && seen.every(r => /^[0-9a-f]{64}$/.test(r.message_key) && !['a1', 'a2', 'a3', 'a4'].includes(r.message_key)), 'message ids hashed');
});

test('a chat that cannot be decrypted (app secret changed) counts as no chat and is removed', async () => {
  const db = await freshDb();
  const a = await server(databaseStore(db, SECRET)); await midway(a); await a.app.close();
  const other = databaseStore(db, 'x'.repeat(40));
  assert.equal(await other.load(crypto.createHmac('sha256', SECRET).update(`wa:${PHONE}`).digest('hex'), clock), undefined);
  assert.equal((await db.lite.query('select 1 from public.wa_sessions')).rows.length, 0, 'unreadable row deleted');
});

test('24 hours after the last message the chat is gone: the reply says so, then starts again', async () => {
  const db = await freshDb();
  const a = await server(databaseStore(db, SECRET)); await midway(a); await a.app.close();
  clock += 24 * 3600_000 + 60_000;
  const b = await server(databaseStore(db, SECRET));
  await b.text('c1', '1');
  assert.equal(b.sent[0], LOST_CHAT); assert.match(b.sent[1]!, /नमस्ते! मैं \*ग्राम साथी\* हूँ/);
  await b.hooks.sweep!();
  // Compare with the test clock, not the database's now(): the clock is fixed, so now() drifts past it as real days go by.
  assert.equal((await db.lite.query('select 1 from public.wa_sessions where updated_at < $1', [new Date(clock - 24 * 3600_000).toISOString()])).rows.length, 0, 'expired rows swept');
  assert.equal((await db.lite.query('select 1 from public.wa_sessions')).rows.length, 1, 'only the new chat is left');
  await b.app.close();
});

test('a new person saying "hi" just gets the welcome, without the lost-chat note', async () => {
  const db = await freshDb();
  const a = await server(databaseStore(db, SECRET));
  await a.text('d1', 'hi', '919000000078');
  assert.equal(a.sent.length, 1); assert.match(a.sent[0]!, /नमस्ते! मैं \*ग्राम साथी\* हूँ/);
  await a.app.close();
});

test('"delete" removes the stored chat at once', async () => {
  const db = await freshDb();
  const a = await server(databaseStore(db, SECRET)); await midway(a);
  assert.equal(await a.hooks.size!(), 1);
  await a.text('e1', 'delete');
  assert.equal(await a.hooks.size!(), 0); assert.equal((await db.lite.query('select 1 from public.wa_sessions')).rows.length, 0);
  await a.app.close();
});

test('message ids are kept 7 days, then swept', async () => {
  const db = await freshDb(); const st = databaseStore(db, SECRET);
  const k = 'f'.repeat(64);
  assert.equal(await st.firstSeen(k, clock), true); assert.equal(await st.firstSeen(k, clock), false);
  await st.sweep(clock + 6 * 86_400_000); assert.equal((await db.lite.query('select 1 from public.wa_seen_messages')).rows.length, 1);
  await st.sweep(clock + 8 * 86_400_000); assert.equal((await db.lite.query('select 1 from public.wa_seen_messages')).rows.length, 0);
});

test('if the database fails, the bot still answers from memory and logs a warning', async () => {
  const broken: Database = { kind: 'pg', asService: async () => { throw new Error('connection refused'); }, asUser: async () => { throw new Error('no'); }, close: async () => {} };
  const warnings: string[] = [];
  const a = await server(databaseStore(broken, SECRET, m => warnings.push(m)));
  await midway(a); await a.text('g1', '1');
  assert.match(a.sent.at(-1)!, /Khasra\* \(2 of 2\)/, 'the chat carried on within this server');
  assert.ok(warnings.some(w => /save failed; kept in memory/.test(w)));
  await a.app.close();
});

test('only the API service role can reach the table; a signed-in user cannot', async () => {
  const db = await freshDb();
  await databaseStore(db, SECRET).save('a'.repeat(64), { step: 'photo', lang: 'en', scans: 0, updatedAt: clock } as any);
  await assert.rejects(db.asUser({ sub: crypto.randomUUID() }, q => q.query('select * from public.wa_sessions')), /permission denied/);
  await assert.rejects(db.asUser({ sub: crypto.randomUUID() }, q => q.query('select * from public.wa_seen_messages')), /permission denied/);
});

test('the memory store (tests, fallback) keeps the same 24-hour rule', async () => {
  const st = memoryStore();
  await st.save('k', { step: 'photo', updatedAt: clock } as any);
  assert.ok(await st.load('k', clock + 23 * 3600_000)); assert.equal(await st.load('k', clock + 24 * 3600_000 + 1), undefined);
});
