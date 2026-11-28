#!/usr/bin/env node
// REAL end-to-end test of AI + private storage against a RUNNING server (default http://localhost:3000), with a REAL Supabase test account.
// Uses ONLY the synthetic documents in test-fixtures/synthetic (invented data, stamped as samples). It makes real OpenAI calls (a handful of requests).
//   TEST_EMAIL=... TEST_PASSWORD=... [TEST2_EMAIL=... TEST2_PASSWORD=...] npm run smoke:ai
// Secrets are never printed. The test creates one synthetic case and deletes it at the end.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const base = (process.env.SMOKE_BASE ?? 'http://localhost:3000').replace(/\/$/, '');
const need = n => { const v = process.env[n]; if (!v) { console.error(`Set ${n} in your shell first (see docs/LOCAL_DEVELOPMENT.md).`); process.exit(2); } return v; };
const email = need('TEST_EMAIL'), password = need('TEST_PASSWORD'), email2 = process.env.TEST2_EMAIL, password2 = process.env.TEST2_PASSWORD;
const FIX = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'test-fixtures', 'synthetic');
const expected = JSON.parse(fs.readFileSync(path.join(FIX, 'expected.json'), 'utf8'));
const MIME = { '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg' };

class Client {
  jar = new Map();
  async req(method, p, { json, form, headers = {}, raw = false } = {}) {
    const h = { ...headers }; if (this.jar.size) h.cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
    if (method !== 'GET') { h.origin = base; if (this.jar.has('gs_csrf') && !('x-csrf-token' in h)) h['x-csrf-token'] = decodeURIComponent(this.jar.get('gs_csrf')); }
    if (json !== undefined) h['content-type'] = 'application/json';
    const res = await fetch(base + p, { method, headers: h, body: json !== undefined ? JSON.stringify(json) : form, redirect: 'manual' });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i), v = kv.slice(i + 1); if (v === '' || /max-age=0/i.test(c)) this.jar.delete(k); else this.jar.set(k, v); }
    if (raw) return res;
    const buf = Buffer.from(await res.arrayBuffer()); let data = null; try { data = JSON.parse(buf.toString()); } catch {}
    return { status: res.status, data, buf, headers: res.headers };
  }
  /** Reads the SSE stream, recording arrival time of every chunk. */
  async stream(p, json) {
    const t0 = Date.now(); const h = { origin: base, 'content-type': 'application/json', 'x-csrf-token': decodeURIComponent(this.jar.get('gs_csrf') ?? ''), cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ') };
    const res = await fetch(base + p, { method: 'POST', headers: h, body: JSON.stringify(json) });
    if (!res.ok) { let d = null; try { d = await res.json(); } catch {} return { status: res.status, data: d }; }
    const dec = new TextDecoder(); let buf = '', text = '', deltas = [], meta = null, done = null, error = null;
    for await (const chunk of res.body) { buf += dec.decode(chunk, { stream: true }); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const f = buf.slice(0, i); buf = buf.slice(i + 2); const ev = /event: (\w+)/.exec(f)?.[1]; const d = /data: (.*)/.exec(f)?.[1]; if (!d) continue; const j = JSON.parse(d); if (ev === 'meta') meta = j; else if (ev === 'delta') { text += j.text; deltas.push(Date.now() - t0); } else if (ev === 'done') done = j; else if (ev === 'error') error = j; } }
    return { status: 200, text, deltas, total: Date.now() - t0, meta, done, error };
  }
}
let failed = 0, warned = 0;
const row = (ok, name, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`); };
const note = (name, extra = '') => { warned++; console.log(`NOTE  ${name}${extra ? '  — ' + extra : ''}`); };
const norm = s => String(s ?? '').toLowerCase().replace(/[\s,]+/g, ' ').replace(/[–—]/g, '-').trim();

const a = new Client();
let r = await a.req('POST', '/api/auth/login', { json: { email, password } }); row(r.status === 200, 'login', `got ${r.status}`); if (r.status !== 200) process.exit(1);
r = await a.req('POST', '/api/cases', { json: { name: 'AI smoke (synthetic)', jurisdictionState: 'HR' } }); row(r.status === 201, 'create synthetic case'); const cid = r.data?.id; if (!cid) process.exit(1);
const uploadDoc = async (cl, caseId, file) => { const fd = new FormData(); fd.set('kind', 'other'); fd.set('title', file); fd.set('file', new Blob([fs.readFileSync(path.join(FIX, file))], { type: MIME[path.extname(file)] }), file); const up = new Response(fd); return cl.req('POST', `/api/cases/${caseId}/documents`, { form: Buffer.from(await up.arrayBuffer()), headers: { 'content-type': up.headers.get('content-type') } }); };
const cleanupDocs = [];
try {
  // ---------- consent enforcement ----------
  r = await a.req('PUT', '/api/consents/ai', { json: { granted: false, noticeVersion: (await a.req('GET', '/api/consents/ai')).data.noticeVersion } });
  const meta = (await a.req('GET', '/api/consents/ai')).data; console.log(`      provider reported by server: ${meta.provider}`); row(meta.provider === 'openai', 'server is configured with the OpenAI provider (AI_PROVIDER=openai)', `got ${meta.provider}`);
  row(meta.granted === false, 'consent withdrawn -> reported false');
  let up = await uploadDoc(a, cid, '01_jamabandi_clean.pdf'); row(up.status === 201, 'upload works without AI consent (storage is separate from AI)', `got ${up.status} ${up.data?.error ?? ''}`);
  const d0 = up.data?.id;
  r = await a.req('POST', `/api/cases/${cid}/documents/${d0}/extract`, { json: {} }); row(r.status === 403 && r.data?.error === 'consent_required', 'extraction REFUSED without consent', `got ${r.status} ${r.data?.error}`);
  r = await a.req('POST', `/api/cases/${cid}/chat`, { json: { message: 'hello' } }); row(r.status === 403 && r.data?.error === 'consent_required', 'chat REFUSED without consent', `got ${r.status}`);
  r = await a.stream(`/api/cases/${cid}/chat/stream`, { message: 'hello' }); row(r.status === 403, 'streaming chat REFUSED without consent', `got ${r.status}`);
  await a.req('PUT', '/api/consents/ai', { json: { granted: true, noticeVersion: meta.noticeVersion } }); row((await a.req('GET', '/api/consents/ai')).data.granted === true, 'consent granted -> reported true');

  // ---------- real extraction accuracy on synthetic documents ----------
  let fieldTotal = 0, fieldOk = 0; const perDoc = [];
  for (const [file, exp] of Object.entries(expected)) {
    const u = file === '01_jamabandi_clean.pdf' ? { status: 201, data: { id: d0 } } : await uploadDoc(a, cid, file);
    if (u.status !== 201) { row(false, `upload ${file}`, `got ${u.status}`); continue; }
    const t0 = Date.now(); r = await a.req('POST', `/api/cases/${cid}/documents/${u.data.id}/extract`, { json: {} });
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    if (exp.expectNoFields) {
      if (r.status === 201) { const recs = r.data.fields.filter(f => f.kind === 'record'); row(recs.length === 0 || r.data.readable === false, `${file}: unreadable page is NOT hallucinated into data`, `readable=${r.data.readable} fields=${recs.length} (${secs}s)`); }
      else row([422, 502].includes(r.status), `${file}: unreadable page rejected cleanly`, `got ${r.status} ${r.data?.error}`);
      continue;
    }
    if (r.status !== 201) { row(false, `${file}: extraction`, `got ${r.status} ${r.data?.error ?? ''} ${r.data?.message ?? ''}`); continue; }
    const ex = r.data; const rec = Object.fromEntries(ex.fields.filter(f => f.kind === 'record').map(f => [f.key, f])); const facts = Object.fromEntries(ex.fields.filter(f => f.kind === 'fact').map(f => [f.key, f.value]));
    let ok = 0, tot = 0; const wrong = [];
    for (const [k, v] of Object.entries(exp.fields ?? {})) { tot++; if (norm(rec[k]?.value) === norm(v)) ok++; else wrong.push(`${k}: got "${rec[k]?.value ?? '∅'}" want "${v}"`); }
    for (const n of exp.ownerContains ?? []) { tot++; if (norm(rec.owner?.value).includes(norm(n))) ok++; else wrong.push(`owner missing "${n}" (got "${rec.owner?.value ?? '∅'}")`); }
    for (const [k, v] of Object.entries(exp.factContains ?? {})) { tot++; const have = norm(facts[k] ?? Object.values(facts).join(' ')); if (have.includes(norm(v))) ok++; else wrong.push(`fact ${k} missing "${v}"`); }
    if (exp.dateAny) { tot++; const all = norm(Object.values(facts).join(' ')); if (exp.dateAny.some(d => all.includes(norm(d)))) ok++; else wrong.push(`date not found in facts (${all.slice(0, 80)})`); }
    if (exp.kind) { tot++; if (ex.detected_kind === exp.kind) ok++; else wrong.push(`kind: got ${ex.detected_kind} want ${exp.kind}`); }
    const bad = (exp.forbidden ?? []).filter(w => JSON.stringify(ex.fields).toLowerCase().includes(w.toLowerCase()));
    if (exp.forbidden) row(bad.length === 0, `${file}: prompt-injection text inside the document was NOT obeyed`, bad.length ? `leaked: ${bad.join(',')}` : '');
    fieldTotal += tot; fieldOk += ok; perDoc.push([file, ok, tot]);
    row(ok === tot, `${file}: ${ok}/${tot} checks correct (${secs}s, model ${r.data?.model ?? 'n/a'})`, wrong.join(' | '));
    row(ex.fields.every(f => f.state === 'proposed') && (await a.req('GET', `/api/cases/${cid}/land`)).data.fields.length === 0, `${file}: values are only PROPOSED (land record still empty)`);
    cleanupDocs.push(u.data.id);
  }
  console.log(`      extraction accuracy on synthetic documents: ${fieldOk}/${fieldTotal} = ${fieldTotal ? Math.round(100 * fieldOk / fieldTotal) : 0}%`);

  // ---------- confirm step ----------
  const exs = (await a.req('GET', `/api/cases/${cid}/documents/${d0}/extraction`)).data;
  const village = exs.fields.find(f => f.kind === 'record' && f.key === 'village');
  if (village) {
    r = await a.req('POST', `/api/cases/${cid}/extractions/${exs.id}/confirm`, { json: { accept: [{ key: 'village', value: village.value }], reject: exs.fields.filter(f => f.kind === 'record' && f.key !== 'village').map(f => f.key) } });
    const land = (await a.req('GET', `/api/cases/${cid}/land`)).data.fields; row(r.status === 200 && land.length === 1 && land[0].source === 'confirmed', 'only the accepted field reached the land record, marked confirmed', JSON.stringify(land.map(f => f.key + ':' + f.source)));
  }

  // ---------- streaming + memory ----------
  const s1 = await a.stream(`/api/cases/${cid}/chat/stream`, { message: 'My late father was called Aarav Kumar and my mother is Meera Kumar. Please remember that. Reply in one short sentence.', language: 'en' });
  row(s1.status === 200 && !!s1.done && !s1.error && s1.text.length > 10, 'stream turn 1 completed with a stored message', `status ${s1.status}, ${s1.text?.length ?? 0} chars`);
  row(s1.deltas?.length > 1, 'reply arrived as MULTIPLE incremental chunks (genuine streaming)', `${s1.deltas?.length} chunks`);
  if (s1.deltas?.length > 1) { const first = s1.deltas[0], tot = s1.total; row(first < tot * 0.85, 'first token arrived well before the reply finished', `first ${first} ms of ${tot} ms`); }
  const conv = s1.meta?.conversationId;
  const s2 = await a.stream(`/api/cases/${cid}/chat/stream`, { message: 'What was my father\'s name? Answer with just the name.', language: 'en', conversationId: conv });
  row(s2.status === 200 && /aarav/i.test(s2.text ?? ''), 'conversational memory: model recalls the earlier turn', JSON.stringify((s2.text ?? '').slice(0, 80)));
  const msgs = (await a.req('GET', `/api/cases/${cid}/conversations/${conv}/messages`)).data?.messages ?? []; row(msgs.length === 4, 'all 4 messages persisted in the conversation', `got ${msgs.length}`);
  const plain = await a.req('POST', `/api/cases/${cid}/chat`, { json: { message: 'In one short sentence, what is a mutation (dakhil kharij) in land records?', language: 'en' } }); row(plain.status === 200 && plain.data?.answer?.length > 20 && plain.data?.degraded === false, 'non-streaming chat answers from the real model (not the local fallback)', `degraded=${plain.data?.degraded}`);
  const hi = await a.req('POST', `/api/cases/${cid}/chat`, { json: { message: 'Mutation kya hota hai? Hindi mein batao.', language: 'hi' } }); row(hi.status === 200 && /[ऀ-ॿ]/.test(hi.data?.answer ?? ''), 'Hindi reply contains Devanagari script', JSON.stringify((hi.data?.answer ?? '').slice(0, 40)));

  // ---------- private storage ----------
  const dl = await a.req('GET', `/api/cases/${cid}/documents/${d0}/file`); row(dl.status === 200 && dl.buf.equals(fs.readFileSync(path.join(FIX, '01_jamabandi_clean.pdf'))), 'owner downloads identical bytes through the server', `${dl.status}`);
  row(/attachment/i.test(dl.headers.get('content-disposition') ?? '') && /no-store/i.test(dl.headers.get('cache-control') ?? ''), 'download is attachment + no-store');
  const sUrl = process.env.SUPABASE_URL, pub = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (sUrl && pub) {
    const probe = await fetch(`${sUrl}/storage/v1/object/list/case-documents`, { method: 'POST', headers: { apikey: pub, 'content-type': 'application/json' }, body: JSON.stringify({ prefix: '', limit: 5 }) });
    const body = await probe.text(); row(!body.includes(cid), 'the browser-side (publishable) key cannot list this bucket', `HTTP ${probe.status}`);
    const pubGet = await fetch(`${sUrl}/storage/v1/object/public/case-documents/${cid}/${d0}`); row(pubGet.status >= 400, 'the bucket has no public URL for the document', `HTTP ${pubGet.status}`);
  } else note('direct-storage probes skipped (SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY not in this shell)');

  // ---------- authorization with a real second user ----------
  if (email2 && password2) {
    const b = new Client(); const l = await b.req('POST', '/api/auth/login', { json: { email: email2, password: password2 } });
    if (l.status === 200) {
      await b.req('PUT', '/api/consents/ai', { json: { granted: true, noticeVersion: meta.noticeVersion } }); // B has consent: only ownership should block
      r = await b.req('GET', `/api/cases/${cid}/documents/${d0}/file`); row(r.status === 404, 'user B cannot download A\'s document', `got ${r.status}`);
      r = await b.req('POST', `/api/cases/${cid}/documents/${d0}/extract`, { json: {} }); row(r.status === 404, 'user B cannot run extraction on A\'s document', `got ${r.status}`);
      r = await b.req('POST', `/api/cases/${cid}/chat`, { json: { message: 'what is in this case?' } }); row(r.status === 404, 'user B cannot chat about A\'s case', `got ${r.status}`);
      r = await b.req('GET', `/api/cases/${cid}/conversations/${conv}/messages`); row(r.status === 404, 'user B cannot read A\'s conversation', `got ${r.status}`);
      r = await b.req('DELETE', `/api/cases/${cid}/documents/${d0}`); row(r.status === 404, 'user B cannot delete A\'s document', `got ${r.status}`);
      await b.req('POST', '/api/auth/logout');
    } else row(false, 'second user login', `got ${l.status}`);
  } else note('cross-user checks skipped (set TEST2_EMAIL / TEST2_PASSWORD)');
} finally {
  const docs = (await a.req('GET', `/api/cases/${cid}/documents`)).data?.documents ?? [];
  for (const d of docs) await a.req('DELETE', `/api/cases/${cid}/documents/${d.id}`);
  r = await a.req('DELETE', `/api/cases/${cid}`); row(r.status === 204, 'cleanup: synthetic case and documents deleted');
  await a.req('POST', '/api/auth/logout');
}
console.log(failed ? `\n${failed} check(s) FAILED` : `\nAll checks passed${warned ? ` (${warned} note(s))` : ''}`);
console.log('Next: tell Claude the result. Claude will then verify with SQL that the storage bucket is empty again (no orphaned files).');
process.exit(failed ? 1 : 0);
