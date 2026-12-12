import { requireFamilyConsent } from '../helper/routes.ts';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import type { Config } from '../../config.ts';
import type { Database, Queryable } from '../../db/types.ts';
import type { SessionApi } from '../../plugins/session.ts';
import { limitBy, type RateLimiter } from '../../plugins/rate-limit.ts';
import type { BlobStorage } from '../../storage/storage.ts';
import { ProviderError, streamOf, type AiProvider, type ChatInput, type ChatTurn } from '../../ai/provider.ts';
import { SCAN_RECORD_KEYS, ScanParseError, buildDocumentScanPrompt, buildMutationScanPrompt, normalizeMutationScan, type MutationScan, buildSystemPrompt, detectLanguage, localFallback, normalizeDocumentScan, parseModelJson } from '../../ai/prompts.ts';
import { AppError, conflict, forbidden, notFound, tooMany, aiBudgetReached } from '../../errors.ts';
import { audit } from '../../audit.ts';
import { detectTopics, loadCaseState, verifiedFor, type Verified } from '../../ai/calc.ts';
import { checkGrounding, isSchemeRuleQuestion, refusalText, retrieve, sourcesForModel, verifiedCalculations } from '../../ai/knowledge.ts';

export const NOTICE_VERSION = '2026-11-v1';
const Id = Type.Object({ id: Type.String({ format: 'uuid' }) });
const lit = <T extends string>(xs: readonly T[]) => Type.Unsafe<T>(Type.String({ enum: [...xs] }));

export interface AiDeps { config: Config; db: Database; session: SessionApi; limiter: RateLimiter; provider: AiProvider; storage: BlobStorage }

async function hasConsent(q: Queryable, userId: string): Promise<boolean> {
  const r = (await q.query('select granted from public.consents where user_id=$1 and purpose=$2 order by created_at desc, id desc limit 1', [userId, 'ai_processing'])).rows[0];
  return r?.granted === true; // the latest decision wins, so withdrawing consent takes effect immediately
}
const usage = (d: AiDeps, row: { userId: string; caseId: string; kind: 'chat' | 'scan'; status: 'ok' | 'degraded' | 'error' | 'blocked'; ms: number }) =>
  d.db.asService(q => q.query('insert into public.ai_usage(user_id, case_id, kind, provider, model, latency_ms, status) values ($1,$2,$3,$4,$5,$6,$7)',
    [row.userId, row.caseId, row.kind, d.provider.name, d.provider.model, row.ms, row.status])).catch(() => {});
async function dailyQuota(d: AiDeps, userId: string, kind: 'chat' | 'scan') {
  const max = kind === 'chat' ? d.config.aiChatDailyLimit : d.config.aiScanDailyLimit;
  const r = await d.limiter.hit({ bucket: `ai_${kind}_day`, max, windowSec: 86400 }, userId);
  if (!r.allowed) throw tooMany(r.retryAfterSec);
  // Global cap AFTER the per-user check, so a user who is already blocked cannot burn the shared budget.
  // One atomic upsert in Postgres: concurrent requests and several instances cannot overshoot, and the count survives restarts.
  const gmax = kind === 'chat' ? d.config.aiGlobalChatDailyLimit : d.config.aiGlobalScanDailyLimit;
  const g = await d.limiter.hit({ bucket: `ai_${kind}_global_day`, max: gmax, windowSec: 86400 }, 'all');
  if (!g.allowed) throw aiBudgetReached(g.retryAfterSec);
}

export const consentRoutes = (d: AiDeps): FastifyPluginAsyncTypebox => async (app) => {
  app.addHook('preHandler', d.session.needAuth);
  app.get('/ai', async (req) => {
    const granted = await d.db.asUser({ sub: req.user!.id }, q => hasConsent(q, req.user!.id));
    return { purpose: 'ai_processing', granted, noticeVersion: NOTICE_VERSION, provider: d.provider.name };
  });
  app.put('/ai', { schema: { body: Type.Object({ granted: Type.Boolean(), noticeVersion: Type.Literal(NOTICE_VERSION) }, { additionalProperties: false }) } }, async (req) => {
    await d.db.asUser({ sub: req.user!.id }, q => q.query('insert into public.consents(user_id, purpose, notice_version, granted) values ($1,$2,$3,$4)', [req.user!.id, 'ai_processing', req.body.noticeVersion, req.body.granted]));
    await audit(d.db, { actor: req.user!.id }, req.body.granted ? 'consent.ai.granted' : 'consent.ai.withdrawn');
    return { granted: req.body.granted };
  });
};

export const extractionRoutes = (d: AiDeps): FastifyPluginAsyncTypebox => async (app) => {
  app.addHook('preHandler', d.session.needAuth);
  const asU = <T>(req: any, fn: (q: Queryable) => Promise<T>) => d.db.asUser({ sub: req.user.id }, fn);
  const Both = Type.Object({ id: Type.String({ format: 'uuid' }), did: Type.String({ format: 'uuid' }) });

  const scanLimit = limitBy(d.limiter, { bucket: 'ai_scan_min', max: d.config.aiScanPerMinute ?? 4, windowSec: 60 }, (r: any) => r.user?.id);
  /** One pipeline for both readers: the Jamabandi (record fields, confirmed field by field) and a mutation (structured fields for the record check, confirmed by the person in the form). */
  const extract = (mode: 'record' | 'mutation') => async (req: any, reply: any) => {
    const uid = req.user!.id;
    // 1) authorise + consent + claim the document, in one short transaction. No network call happens inside it.
    const claim = await asU(req, async q => {
      // FOR UPDATE: two read requests for the same document (rapid clicks, two tabs) are handled one after the other,
      // so the second sees the first as 'processing' and is refused instead of starting a second AI call.
      const doc = (await q.query(`select d.id, d.storage_key, d.mime_type, d.status, c.jurisdiction_state from public.documents d join public.cases c on c.id = d.case_id where d.id=$1 and d.case_id=$2 for update of d`, [req.params.did, req.params.id])).rows[0];
      if (!doc) throw notFound();
      if (!(await q.query('select 1 from public.cases where id=$1 and owner_id=$2', [req.params.id, uid])).rows[0]) throw notFound();
      if (!(await hasConsent(q, uid))) throw forbidden('Please agree to the AI notice before scanning a document.', 'consent_required');
      await requireFamilyConsent(q, uid, req.params.id);
      if (doc.status === 'processing') {
        const fresh = (await q.query("select 1 from public.document_extractions where document_id=$1 and status='processing' and created_at > now() - interval '5 minutes'", [req.params.did])).rows[0];
        if (fresh) throw conflict('This document is already being read.', 'already_processing');
        // A reading left 'processing' for over 5 minutes is treated as interrupted. Mark it superseded, so if it does finish
        // late it cannot overwrite the new reading or change the document's status (see finish/fail below).
        await q.query("update public.document_extractions set status='failed', error_code='superseded', completed_at=now() where document_id=$1 and status='processing'", [req.params.did]);
      }
      const ex = (await q.query("insert into public.document_extractions(document_id, case_id, status, provider, model) values ($1,$2,'processing',$3,$4) returning id", [req.params.did, req.params.id, d.provider.name, d.provider.model])).rows[0]!;
      await q.query("update public.documents set status='processing' where id=$1", [req.params.did]);
      return { doc, extractionId: ex.id as string, before: doc.status as string };
    });
    await dailyQuota(d, uid, 'scan').catch(async (e) => { await fail(req, claim.extractionId, req.params.did, 'quota'); throw e; });
    const t0 = Date.now();
    async function fail(rq: any, exId: string, docId: string, code: string) {
      // A failed new attempt must not hide an earlier good reading: a document that was already read (or confirmed) keeps that status.
      const back = claim.before === 'extracted' || claim.before === 'confirmed' ? claim.before : 'failed';
      // Only while this reading is still the active one: a superseded reading changes nothing.
      await asU(rq, async q => { const r = await q.query("update public.document_extractions set status='failed', error_code=$2, completed_at=now() where id=$1 and status='processing'", [exId, code]); if (r.rowCount) await q.query("update public.documents set status=$2 where id=$1", [docId, back]); }).catch(() => {});
    }
    // 2) read the blob and call the provider OUTSIDE any transaction
    let scan: any; let status: 'ok' | 'error' | 'blocked' = 'ok';
    try {
      const bytes = await d.storage.get(claim.doc.storage_key); if (!bytes) throw new ProviderError('empty');
      const text = await d.provider.scan({ prompt: mode === 'mutation' ? buildMutationScanPrompt(claim.doc.jurisdiction_state) : buildDocumentScanPrompt(claim.doc.jurisdiction_state), mime: claim.doc.mime_type, bytes });
      scan = mode === 'mutation' ? normalizeMutationScan(parseModelJson(text)) : normalizeDocumentScan(parseModelJson(text));
    } catch (e) {
      const code = e instanceof ProviderError ? e.code : e instanceof ScanParseError ? 'bad_output' : 'error';
      status = code === 'blocked' ? 'blocked' : 'error';
      await fail(req, claim.extractionId, req.params.did, code); await usage(d, { userId: uid, caseId: req.params.id, kind: 'scan', status, ms: Date.now() - t0 });
      if (code === 'not_configured') throw new AppError(503, 'ai_unavailable', 'Document reading is not available right now. You can enter the details by hand.');
      if (code === 'blocked') throw new AppError(422, 'unreadable', 'The document could not be read. Please try a clearer scan.');
      throw new AppError(502, 'scan_failed', 'The document could not be read right now. Please try again shortly.'); // provider details never reach the client
    }
    if (mode === 'mutation') {
      const ms = scan as MutationScan;
      // proposals are kept as facts for traceability; the record check only uses them after the person ticks "checked against the paper"
      const out = await asU(req, async q => {
        if (!(await q.query("update public.document_extractions set status='completed', summary=$2, readable=$3, quality_note=$4, detected_kind=$5, language=$6, completed_at=now() where id=$1 and status='processing'", [claim.extractionId, ms.summary, ms.quality.readable, ms.quality.note.slice(0, 500), ms.isMutation ? 'mutation' : 'other', ms.language])).rowCount) return null;
        const facts: [string, string][] = [];
        for (const [k, c] of Object.entries(ms.mutation)) if (c.value !== null) facts.push([`mutation_${k}`, c.value]);
        ms.parties.forEach((x, i) => facts.push([`party_${i + 1}`, [x.name.value ?? '?', x.relation.value ?? '', x.share.value ?? '', x.area.value ?? ''].join(' | ')]));
        for (const [k, v] of facts.slice(0, 40)) await q.query("insert into public.extraction_fields(extraction_id, kind, key, value) values ($1,'fact',$2,$3) on conflict do nothing", [claim.extractionId, k.slice(0, 60), v.slice(0, 500)]);
        await q.query("update public.documents set status='extracted', synthetic=$2, kind=$3 where id=$1", [req.params.did, ms.synthetic, ms.isMutation ? 'mutation' : 'other']);
        return { extractionId: claim.extractionId, documentId: req.params.did, mutation: ms };
      });
      await usage(d, { userId: uid, caseId: req.params.id, kind: 'scan', status: 'ok', ms: Date.now() - t0 });
      if (!out) throw conflict('A newer reading of this document replaced this one.', 'superseded');
      await audit(d.db, { actor: uid, caseId: req.params.id }, 'document.extract', { documentId: req.params.did, mode });
      return reply.code(201).send(out);
    }
    // 3) persist proposed values; nothing touches the land record until the user confirms
    const out = await asU(req, async q => {
      // a late finish of a superseded reading stores nothing and leaves the document as the newer reading set it
      if (!(await q.query("update public.document_extractions set status='completed', summary=$2, readable=$3, quality_note=$4, detected_kind=$5, language=$6, completed_at=now() where id=$1 and status='processing'", [claim.extractionId, scan.summary, scan.quality.readable, scan.quality.note, scan.kind, scan.language])).rowCount) return null;
      for (const [key, c] of Object.entries(scan.fields as Record<string, { value: string | null; confidence: number }>)) if (c.value !== null) await q.query("insert into public.extraction_fields(extraction_id, kind, key, value, confidence) values ($1,'record',$2,$3,$4)", [claim.extractionId, key, c.value, c.confidence]);
      for (const [key, v] of Object.entries(scan.facts)) await q.query("insert into public.extraction_fields(extraction_id, kind, key, value) values ($1,'fact',$2,$3) on conflict do nothing", [claim.extractionId, key, v]);
      await q.query("update public.documents set status='extracted', synthetic=$2 where id=$1", [req.params.did, scan.synthetic]);
      return fetchExtraction(q, claim.extractionId);
    });
    await usage(d, { userId: uid, caseId: req.params.id, kind: 'scan', status: 'ok', ms: Date.now() - t0 });
    if (!out) throw conflict('A newer reading of this document replaced this one.', 'superseded');
    await audit(d.db, { actor: uid, caseId: req.params.id }, 'document.extract', { documentId: req.params.did });
    return reply.code(201).send(out);
  };
  app.post('/:did/extract', { schema: { params: Both }, preHandler: [scanLimit] }, extract('record'));
  app.post('/:did/extract-mutation', { schema: { params: Both }, preHandler: [scanLimit] }, extract('mutation'));

  // ?completed=1 returns the latest SUCCESSFUL reading (used when the same file is uploaded again, so a later failed attempt
  // does not hide an earlier good reading). Without it: the latest attempt, whatever its status.
  app.get('/:did/extraction', { schema: { params: Both, querystring: Type.Object({ completed: Type.Optional(Type.Literal('1')) }, { additionalProperties: false }) } }, async (req) => asU(req, async q => {
    const done = (req.query as { completed?: string }).completed === '1';
    const e = (await q.query(`select id from public.document_extractions where document_id=$1 and case_id=$2${done ? " and status='completed'" : ''} order by created_at desc limit 1`, [req.params.did, req.params.id])).rows[0];
    if (!e) throw notFound(); return fetchExtraction(q, e.id);
  }));
};

async function fetchExtraction(q: Queryable, id: string) {
  const e = (await q.query('select x.id, x.document_id, x.status, x.summary, x.readable, x.quality_note, x.detected_kind, x.language, x.created_at, d.synthetic from public.document_extractions x join public.documents d on d.id = x.document_id where x.id=$1', [id])).rows[0];
  const f = (await q.query('select kind, key, value, confidence, state from public.extraction_fields where extraction_id=$1 order by kind, key', [id])).rows;
  return { ...e, fields: f };
}

export const confirmRoutes = (d: AiDeps): FastifyPluginAsyncTypebox => async (app) => {
  app.addHook('preHandler', d.session.needAuth);
  const Both = Type.Object({ id: Type.String({ format: 'uuid' }), eid: Type.String({ format: 'uuid' }) });
  // The person reviews every proposed value; only values they accept (optionally edited) reach the land record, tagged 'confirmed'.
  app.post('/:eid/confirm', { schema: { params: Both, body: Type.Object({
    accept: Type.Array(Type.Object({ key: lit(SCAN_RECORD_KEYS), value: Type.String({ minLength: 1, maxLength: 1000 }) }, { additionalProperties: false }), { maxItems: 13 }),
    reject: Type.Array(lit(SCAN_RECORD_KEYS), { maxItems: 13 }) }, { additionalProperties: false }) } }, async (req) => {
    const out = await d.db.asUser({ sub: req.user!.id }, async q => {
      const ex = (await q.query("select id from public.document_extractions where id=$1 and case_id=$2 and status='completed'", [req.params.eid, req.params.id])).rows[0];
      if (!ex) throw notFound();
      const proposed = new Map((await q.query("select key, confidence from public.extraction_fields where extraction_id=$1 and kind='record'", [req.params.eid])).rows.map(r => [r.key as string, r.confidence as number | null]));
      for (const a of req.body.accept) if (!proposed.has(a.key)) throw new AppError(400, 'unknown_field', 'That field was not found in this document.');
      const dup = new Set<string>(); for (const k of [...req.body.accept.map(a => a.key), ...req.body.reject]) { if (dup.has(k)) throw new AppError(400, 'duplicate_field', 'A field was listed twice.'); dup.add(k); }
      let applied = 0;
      for (const a of req.body.accept) {
        const r = await q.query(`insert into public.land_record_fields(land_record_id, key, value, source, confidence, updated_by)
          select lr.id, $2, $3, 'confirmed', $4, $5 from public.land_records lr where lr.case_id=$1
          on conflict (land_record_id, key) do update set value=excluded.value, source='confirmed', confidence=excluded.confidence, updated_by=excluded.updated_by, updated_at=now()`,
          [req.params.id, a.key, a.value, proposed.get(a.key) ?? null, req.user!.id]);
        applied += r.rowCount ?? 0;
        await q.query("update public.extraction_fields set state='confirmed' where extraction_id=$1 and kind='record' and key=$2", [req.params.eid, a.key]);
      }
      for (const k of req.body.reject) await q.query("update public.extraction_fields set state='rejected' where extraction_id=$1 and kind='record' and key=$2", [req.params.eid, k]);
      if (req.body.accept.length) await q.query("update public.documents set status='confirmed' where id=(select document_id from public.document_extractions where id=$1)", [req.params.eid]);
      return { applied };
    });
    await audit(d.db, { actor: req.user!.id, caseId: req.params.id }, 'extraction.confirm', { extractionId: req.params.eid, accepted: req.body.accept.map(a => a.key), rejected: req.body.reject });
    return out;
  });
  app.get('/:eid', { schema: { params: Both } }, async (req) => d.db.asUser({ sub: req.user!.id }, async q => {
    if (!(await q.query('select 1 from public.document_extractions where id=$1 and case_id=$2', [req.params.eid, req.params.id])).rows[0]) throw notFound();
    return fetchExtraction(q, req.params.eid);
  }));
};

const HISTORY_TURNS = 12, HISTORY_CHARS = 2000, MAX_ANSWER = 6000;
const ChatBody = Type.Object({ message: Type.String({ minLength: 1, maxLength: 4000 }), language: Type.Optional(lit(['auto', 'hi', 'en', 'hinglish'] as const)), conversationId: Type.Optional(Type.String({ format: 'uuid' })) }, { additionalProperties: false });

export const chatRoutes = (d: AiDeps): FastifyPluginAsyncTypebox => async (app) => {
  app.addHook('preHandler', d.session.needAuth);
  const minuteLimit = limitBy(d.limiter, { bucket: 'ai_chat_min', max: 10, windowSec: 60 }, r => r.user?.id);

  /** Shared by the plain and streaming endpoints: authorisation, consent, context, memory, quota. Nothing is sent to the provider before it passes. */
  async function prepare(req: any) {
    const uid = req.user.id as string, message = (req.body.message as string).trim(), lang = (req.body.language ?? 'auto') as string;
    if (!message) throw new AppError(400, 'bad_request', 'Please type a question.');
    const ctx = await d.db.asUser({ sub: uid }, async q => {
      const c = (await q.query('select id, name, jurisdiction_state, owner_deceased from public.cases where id=$1', [req.params.id])).rows[0];
      if (!c) throw notFound();
      if (!(await hasConsent(q, uid))) throw forbidden('Please agree to the AI notice before using Ask Saathi.', 'consent_required');
      const fields = (await q.query('select f.key, f.value, f.source from public.land_record_fields f join public.land_records r on r.id=f.land_record_id where r.case_id=$1', [req.params.id])).rows;
      const family = (await q.query('select name, relation, alive from public.family_members where case_id=$1 limit 20', [req.params.id])).rows;
      const docs = (await q.query('select title, kind, status from public.documents where case_id=$1 order by created_at desc limit 8', [req.params.id])).rows;
      const caseState = await loadCaseState((sql, params) => q.query(sql, params as any[]), req.params.id);
      let convId = req.body.conversationId as string | undefined; let history: ChatTurn[] = [];
      if (convId) {
        if (!(await q.query('select 1 from public.conversations where id=$1 and case_id=$2', [convId, req.params.id])).rows[0]) throw notFound();
        // contextual memory: the most recent turns of THIS conversation (RLS limits it to the caller's own messages)
        history = (await q.query('select role, content from public.messages where conversation_id=$1 order by created_at desc, id desc limit $2', [convId, HISTORY_TURNS])).rows
          .reverse().map((m: any) => ({ role: m.role as 'user' | 'assistant', content: String(m.content).slice(0, HISTORY_CHARS) }));
      } else convId = (await q.query('insert into public.conversations(case_id, user_id, title) values ($1,$2,$3) returning id', [req.params.id, uid, message.slice(0, 80)])).rows[0]!.id as string;
      await q.query("insert into public.messages(conversation_id, role, content) values ($1,'user',$2)", [convId, message]);
      return { c, fields, family, docs, convId: convId!, history, caseState };
    });
    // Grounding gate: a scheme-rule question with no matching official source is answered deterministically and never reaches the paid provider.
    const recentUserText = ctx.history.filter(h => h.role === 'user').slice(-2).map(h => h.content).join(' ');
    const entries = retrieve(message, recentUserText); const refuse = isSchemeRuleQuestion(message, recentUserText) && entries.length === 0;
    const state = String(ctx.c.jurisdiction_state ?? '');
    // Deterministic figures: computed by the shared domain functions on the stored case, never by the model.
    const topics = ctx.caseState ? detectTopics(message, ctx.history.filter(h => h.role === 'user').slice(-2).map(h => h.content).join(' ')) : [];
    const verified: Verified | null = ctx.caseState && topics.length ? verifiedFor(ctx.caseState, topics) : null;
    if (!refuse) await dailyQuota(d, uid, 'chat');
    const user = JSON.stringify({ message, officialSources: sourcesForModel(entries), verifiedCalculations: { ...verifiedCalculations(state), ...(verified ? { requestedTopics: verified.topics, results: verified.report } : {}) }, language: lang, case: { name: ctx.c.name, state: ctx.c.jurisdiction_state, ownerDeceased: ctx.c.owner_deceased },
      recordedLandFields: ctx.fields.map((f: any) => ({ key: f.key, value: String(f.value).slice(0, 160), source: f.source })), familyMembers: ctx.family.map((m: any) => ({ name: String(m.name).slice(0, 80), relation: m.relation, alive: m.alive })),
      documents: ctx.docs.map((x: any) => `${String(x.title).slice(0, 80)} (${x.kind}, ${x.status})`) });
    return { uid, message, lang, convId: ctx.convId, entries, refuse, state, figures: verified?.figures ?? [], calculated: verified?.topics ?? [], input: { system: buildSystemPrompt(), history: ctx.history, user } as ChatInput };
  }
  async function finish(req: any, p: { uid: string; convId: string; message: string; lang: string }, answer: string, degraded: boolean, fellBack: boolean, t0: number) {
    const mid = await d.db.asUser({ sub: p.uid }, async q => (await q.query("insert into public.messages(conversation_id, role, content, degraded, provider, model) values ($1,'assistant',$2,$3,$4,$5) returning id",
      [p.convId, answer, degraded, fellBack ? 'local' : d.provider.name, fellBack ? null : d.provider.model])).rows[0]!.id as string);
    await usage(d, { userId: p.uid, caseId: req.params.id, kind: 'chat', status: degraded ? 'degraded' : 'ok', ms: Date.now() - t0 });
    return mid;
  }

  app.post('/chat', { schema: { params: Id, body: ChatBody }, preHandler: [minuteLimit] }, async (req) => {
    const p = await prepare(req); const t0 = Date.now(); let answer: string; let degraded = false;
    if (p.refuse) answer = refusalText(p.lang === 'auto' ? detectLanguage(p.message) : p.lang);
    else try { answer = (await d.provider.chat(p.input)).slice(0, MAX_ANSWER); } catch (e) { req.log.warn({ providerError: (e as any)?.code ?? 'unknown', upstreamStatus: (e as any)?.upstreamStatus }, 'chat provider failed; local fallback used'); answer = localFallback(p.message, p.lang); degraded = true; }
    const messageId = await finish(req, p, answer, degraded, degraded || p.refuse, t0);
    const g = p.refuse ? { grounding: { status: 'refused' as const, unverifiedFigures: [] as string[] }, citations: [] } : checkGrounding(answer, p.message, p.entries, p.state, p.figures);
    return { conversationId: p.convId, messageId, answer, degraded, language: p.lang === 'auto' ? detectLanguage(p.message) : p.lang, grounding: g.grounding, citations: g.citations, calculated: p.calculated };
  });

  // Server-sent events over POST (consumed with fetch + ReadableStream so the CSRF header can be sent). Errors before the stream starts are ordinary JSON.
  app.post('/chat/stream', { schema: { params: Id, body: ChatBody }, preHandler: [minuteLimit] }, async (req, reply) => {
    const p = await prepare(req); const t0 = Date.now();
    reply.hijack();
    const raw = reply.raw;
    raw.writeHead(200, { ...(reply.getHeaders() as Record<string, string>), 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    const send = (event: string, data: unknown) => { if (!raw.writableEnded) raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); };
    const ac = new AbortController(); raw.on('close', () => { if (!raw.writableEnded) ac.abort(); });
    send('meta', { conversationId: p.convId, language: p.lang === 'auto' ? detectLanguage(p.message) : p.lang });
    let acc = ''; let degraded = false; let fellBack = false;
    try {
      if (p.refuse) { acc = refusalText(p.lang === 'auto' ? detectLanguage(p.message) : p.lang); fellBack = true; send('delta', { text: acc }); }
      else for await (const chunk of streamOf(d.provider, { ...p.input, signal: ac.signal })) {
        const room = MAX_ANSWER - acc.length; if (room <= 0) { ac.abort(); degraded = true; break; }
        const piece = chunk.slice(0, room); acc += piece; send('delta', { text: piece });
      }
    } catch (e) {
      if (!ac.signal.aborted) req.log.warn({ providerError: (e as any)?.code ?? 'unknown', upstreamStatus: (e as any)?.upstreamStatus, partial: acc.length > 0 }, 'chat stream provider failed');
      degraded = true;
      if (!acc && !ac.signal.aborted) { acc = localFallback(p.message, p.lang); fellBack = true; send('delta', { text: acc }); } // nothing was streamed: answer honestly with the local fallback
    }
    if (!acc) { raw.end(); return reply; } // client left before any text arrived: nothing to store
    try {
      const messageId = await finish(req, p, acc, degraded, fellBack, t0);
      const g = p.refuse ? { grounding: { status: 'refused', unverifiedFigures: [] as string[] }, citations: [] } : checkGrounding(acc, p.message, p.entries, p.state, p.figures);
      send('sources', { ...g, calculated: p.calculated }); send('done', { messageId, degraded });
    }
    catch { send('error', { code: 'store_failed' }); }
    raw.end();
  });

  app.get('/conversations', { schema: { params: Id } }, async (req) => d.db.asUser({ sub: req.user!.id }, async q => ({ conversations: (await q.query('select id, title, created_at from public.conversations where case_id=$1 order by created_at desc limit 50', [req.params.id])).rows })));
  app.get('/conversations/:cid/messages', { schema: { params: Type.Object({ id: Type.String({ format: 'uuid' }), cid: Type.String({ format: 'uuid' }) }) } }, async (req) => d.db.asUser({ sub: req.user!.id }, async q => {
    if (!(await q.query('select 1 from public.conversations where id=$1 and case_id=$2', [req.params.cid, req.params.id])).rows[0]) throw notFound();
    return { messages: (await q.query('select id, role, content, degraded, created_at from public.messages where conversation_id=$1 order by created_at, id limit 200', [req.params.cid])).rows };
  }));
};
