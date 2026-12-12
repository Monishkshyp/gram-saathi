import { requireFamilyConsent } from '../helper/routes.ts';
import crypto from 'node:crypto';
import multipart from '@fastify/multipart';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import type { Database } from '../../db/types.ts';
import type { SessionApi } from '../../plugins/session.ts';
import { limitBy, type RateLimiter } from '../../plugins/rate-limit.ts';
import type { BlobStorage } from '../../storage/storage.ts';
import { badRequest, notFound } from '../../errors.ts';
import { audit } from '../../audit.ts';
import { sniff } from './sniff.ts';

const KINDS = ['record_of_rights', 'mutation', 'sale_deed', 'death_certificate', 'legal_heir', 'identity', 'income_certificate', 'encumbrance', 'construction_estimate', 'other'];
const COLS = 'id, case_id, title, kind, mime_type, byte_size, sha256, status, created_at';
const Id = Type.Object({ id: Type.String({ format: 'uuid' }) });
const Both = Type.Object({ id: Type.String({ format: 'uuid' }), did: Type.String({ format: 'uuid' }) });

export const documentRoutes = (o: { db: Database; session: SessionApi; storage: BlobStorage; limiter: RateLimiter; maxBytes: number }): FastifyPluginAsyncTypebox => async (app) => {
  const { db, storage } = o;
  await app.register(multipart, { limits: { fileSize: o.maxBytes, files: 1, fields: 4, fieldSize: 400, parts: 6 } });
  app.addHook('preHandler', o.session.needAuth);
  const as = <T>(req: any, fn: (q: any) => Promise<T>) => db.asUser({ sub: req.user.id }, fn);

  app.get('/', { schema: { params: Id } }, async (req) => as(req, async q => {
    if (!(await q.query('select 1 from public.cases where id=$1', [req.params.id])).rows[0]) throw notFound();
    return { documents: (await q.query(
      `select d.id, d.case_id, d.title, d.kind, d.mime_type, d.byte_size, d.sha256, d.status, d.synthetic, d.created_at,
              e.id as extraction_id, e.summary, e.detected_kind,
              coalesce((select jsonb_object_agg(f.key, f.value) from public.extraction_fields f where f.extraction_id = e.id and f.kind = 'fact'), '{}'::jsonb) as facts
         from public.documents d
         left join lateral (select id, summary, detected_kind from public.document_extractions x where x.document_id = d.id and x.status = 'completed' order by x.created_at desc limit 1) e on true
        where d.case_id = $1 order by d.created_at desc`, [req.params.id])).rows };
  }));

  app.post('/', { schema: { params: Id }, preHandler: [limitBy(o.limiter, { bucket: 'upload_user', max: 30, windowSec: 3600 }, r => r.user?.id)] }, async (req, reply) => {
    if (!req.isMultipart()) throw badRequest('Expected a file upload.');
    const caseId = req.params.id;
    // Authorise BEFORE reading the body: a non-owner learns nothing and costs us nothing.
    const owns = await as(req, async q => (await q.query('select 1 from public.cases where id=$1 and owner_id=$2', [caseId, req.user!.id])).rows[0]);
    if (!owns) throw notFound();
    await as(req, async q => requireFamilyConsent(q, req.user!.id, caseId));
    let data: Buffer | null = null; const f: Record<string, string> = {};
    for await (const part of req.parts()) {
      if (part.type === 'file') { if (data) throw badRequest('One file per upload.'); data = await part.toBuffer(); if (part.file.truncated) throw new (await import('../../errors.ts')).AppError(413, 'too_large', 'File is too large.'); }
      else f[part.fieldname] = String(part.value);
    }
    if (!data || !data.length) throw badRequest('No file received.');
    const mime = sniff(data); if (!mime) throw badRequest('Only PDF, JPEG, PNG or WebP files are accepted.', 'unsupported_type');
    const kind = f.kind ?? 'other'; if (!KINDS.includes(kind)) throw badRequest('Unknown document kind.');
    const title = (f.title ?? '').trim().slice(0, 300) || 'Untitled document';
    const docId = crypto.randomUUID(), key = `${caseId}/${docId}`, sha = crypto.createHash('sha256').update(data).digest('hex');
    // The exact same file (same bytes) already in THIS case: keep one copy and say so, so the app can show the earlier
    // reading instead of paying for a new AI read. Only an identical file matches; a new photo of the same paper does not.
    // Never matched across cases or users: the lookup is limited to this case and runs under the user's row-level security.
    // A transaction-scoped lock on (case, fingerprint) makes two simultaneous uploads of the same file produce one document.
    let stored = false;
    try {
      const out = await as(req, async q => {
        await q.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [`gs-doc:${caseId}:${sha}`]);
        const same = (await q.query(`select ${COLS} from public.documents where case_id=$1 and sha256=$2 order by created_at desc limit 1`, [caseId, sha])).rows[0];
        if (same) return { same };
        await storage.put(key, data!, mime); stored = true;
        return { row: (await q.query(
          `insert into public.documents(id, case_id, uploaded_by, title, kind, storage_key, mime_type, byte_size, sha256) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning ${COLS}`,
          [docId, caseId, req.user!.id, title, kind, key, mime, data!.length, sha])).rows[0] };
      });
      if (out.same) return reply.code(200).send({ ...out.same, duplicate: true });
      await audit(db, { actor: req.user!.id, caseId }, 'document.upload', { documentId: docId, kind });
      return reply.code(201).send(out.row);
    } catch (e) { if (stored) await storage.delete(key).catch(() => {}); throw e; } // no orphan blobs when the row is refused
  });

  app.get('/:did/file', { schema: { params: Both } }, async (req, reply) => {
    const d = await as(req, async q => (await q.query('select storage_key, mime_type, title from public.documents where id=$1 and case_id=$2', [req.params.did, req.params.id])).rows[0]);
    if (!d) throw notFound(); // authorisation = RLS visibility of the row
    const blob = await storage.get(d.storage_key); if (!blob) throw notFound();
    const ext = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[d.mime_type as string];
    return reply.header('content-type', d.mime_type).header('content-disposition', `attachment; filename="document.${ext}"`)
      .header('x-content-type-options', 'nosniff').header('cache-control', 'private, no-store').send(blob);
  });

  app.delete('/:did', { schema: { params: Both } }, async (req, reply) => {
    const d = await as(req, async q => (await q.query('delete from public.documents where id=$1 and case_id=$2 returning storage_key', [req.params.did, req.params.id])).rows[0]);
    if (!d) throw notFound();
    await storage.delete(d.storage_key).catch(() => {});
    await audit(db, { actor: req.user!.id, caseId: req.params.id }, 'document.delete', { documentId: req.params.did });
    return reply.code(204).send();
  });
};
