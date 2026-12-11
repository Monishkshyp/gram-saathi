import type { BlobStorage } from '../../storage/storage.ts';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import type { Database } from '../../db/types.ts';
import type { SessionApi } from '../../plugins/session.ts';
import { conflict, notFound } from '../../errors.ts';
import { audit } from '../../audit.ts';

const Id = Type.Object({ id: Type.String({ format: 'uuid' }) });
const Str = (max: number, min = 0) => Type.String({ minLength: min, maxLength: max });
const LAND_KEYS = ['village', 'tehsil', 'district', 'year', 'khewat', 'khatauni', 'khasra', 'area', 'unit', 'owner', 'share', 'landUse', 'remarks'] as const;
const MODULES = ['housing', 'pmay', 'scheme_profile', 'money', 'value', 'consents', 'checks', 'proof'] as const;
const lit = <T extends readonly string[]>(xs: T) => Type.Union(xs.map(x => Type.Literal(x)) as any) as any;
const CASE_COLS = 'id, owner_id, name, status, primary_language, jurisdiction_state, applicant_name, applicant_id_name, applicant_relation, applicant_phone, owner_deceased, deceased_name, death_date, version, created_at, updated_at';
const FAM_COLS = 'id, case_id, parent_id, name, relation, alive, away, doc_status, claimant, phone';

export const caseRoutes = (db: Database, session: SessionApi, storage?: BlobStorage): FastifyPluginAsyncTypebox => async (app) => {
  app.addHook('preHandler', session.needAuth);
  const as = <T>(req: any, fn: Parameters<Database['asUser']>[1]) => db.asUser({ sub: req.user.id, email: req.user.email }, fn as any) as Promise<T>;

  app.get('/', async (req) => ({ cases: await as<any[]>(req, async q => (await q.query(`select ${CASE_COLS} from public.cases order by updated_at desc limit 100`)).rows) }));

  app.post('/', { schema: { body: Type.Object({
    name: Str(200, 1), jurisdictionState: Type.String({ pattern: '^[A-Z]{2}$' }), primaryLanguage: Type.Optional(Type.String({ pattern: '^[a-z]{2,3}$' })),
    applicantName: Type.Optional(Str(200)), ownerDeceased: Type.Optional(Type.Boolean()) }, { additionalProperties: false }) } }, async (req, reply) => {
    const b = req.body;
    const row = await as<any>(req, async q => (await q.query(
      `insert into public.cases(owner_id, name, jurisdiction_state, primary_language, applicant_name, owner_deceased)
       values ($1,$2,$3,coalesce($4,'hi'),coalesce($5,''),coalesce($6,false)) returning ${CASE_COLS}`,
      [req.user!.id, b.name, b.jurisdictionState, b.primaryLanguage ?? null, b.applicantName ?? null, b.ownerDeceased ?? null])).rows[0]);
    await audit(db, { actor: req.user!.id, caseId: row.id }, 'case.create');
    return reply.code(201).send(row);
  });

  app.get('/:id', { schema: { params: Id } }, async (req) => {
    const r = await as<any>(req, async q => (await q.query(`select ${CASE_COLS} from public.cases where id = $1`, [req.params.id])).rows[0]);
    if (!r) throw notFound(); // same answer whether it does not exist or belongs to someone else
    return r;
  });

  app.patch('/:id', { schema: { params: Id, body: Type.Object({
    version: Type.Integer({ minimum: 1 }), name: Type.Optional(Str(200, 1)), jurisdictionState: Type.Optional(Type.String({ pattern: '^[A-Z]{2}$' })), status: Type.Optional(lit(['draft', 'active', 'paused', 'closed', 'archived'])),
    applicantName: Type.Optional(Str(200)), applicantIdName: Type.Optional(Str(200)), applicantRelation: Type.Optional(Str(100)), applicantPhone: Type.Optional(Str(30)),
    ownerDeceased: Type.Optional(Type.Boolean()), deceasedName: Type.Optional(Str(200)), deathDate: Type.Optional(Type.Union([Type.String({ format: 'date' }), Type.Null()])) }, { additionalProperties: false }) } }, async (req) => {
    const b = req.body as any;
    const map: Record<string, string> = { name: 'name', jurisdictionState: 'jurisdiction_state', status: 'status', applicantName: 'applicant_name', applicantIdName: 'applicant_id_name', applicantRelation: 'applicant_relation', applicantPhone: 'applicant_phone', ownerDeceased: 'owner_deceased', deceasedName: 'deceased_name', deathDate: 'death_date' };
    const sets: string[] = [], vals: unknown[] = [req.params.id, b.version];
    for (const [k, col] of Object.entries(map)) if (b[k] !== undefined) { vals.push(b[k]); sets.push(`${col} = $${vals.length}`); }
    return as<any>(req, async q => {
      const r = sets.length ? (await q.query(`update public.cases set ${sets.join(', ')}, version = version + 1 where id = $1 and version = $2 returning ${CASE_COLS}`, vals)).rows[0] : undefined;
      if (r) return r;
      const exists = (await q.query('select 1 from public.cases where id = $1', [req.params.id])).rows[0];
      if (!exists) throw notFound();
      throw conflict('This case was changed elsewhere. Reload and try again.', 'version_conflict');
    });
  });

  app.delete('/:id', { schema: { params: Id } }, async (req, reply) => {
    // Collect the private files first (RLS: only the owner's case), delete the rows, then remove the files so no document outlives its case.
    const { n, keys } = await as<{ n: number; keys: string[] }>(req, async q => {
      const keys = (await q.query('select d.storage_key from public.documents d join public.cases c on c.id = d.case_id where c.id = $1 and c.owner_id = $2', [req.params.id, req.user!.id])).rows.map((r: any) => r.storage_key as string);
      const n = (await q.query('delete from public.cases where id = $1 and owner_id = $2', [req.params.id, req.user!.id])).rowCount ?? 0;
      return { n, keys };
    });
    if (!n) throw notFound();
    let failed = 0;
    if (storage) for (const k of keys) await storage.delete(k).catch(() => { failed++; });
    await audit(db, { actor: req.user!.id }, 'case.delete', { caseId: req.params.id, files: keys.length, filesNotRemoved: failed });
    if (failed) req.log.error({ caseId: req.params.id, failed }, 'case deleted but some stored files could not be removed');
    return reply.code(204).send();
  });

  // ---- land record fields (with provenance) ----
  app.get('/:id/land', { schema: { params: Id } }, async (req) => as<any>(req, async q => {
    if (!(await q.query('select 1 from public.cases where id = $1', [req.params.id])).rows[0]) throw notFound();
    const rows = (await q.query(`select f.key, f.value, f.source, f.confidence from public.land_record_fields f join public.land_records r on r.id = f.land_record_id where r.case_id = $1`, [req.params.id])).rows;
    return { fields: rows };
  }));
  app.put('/:id/land/:key', { schema: { params: Type.Object({ id: Type.String({ format: 'uuid' }), key: lit(LAND_KEYS) }),
    body: Type.Object({ value: Str(1000), source: lit(['self', 'extracted', 'confirmed']), confidence: Type.Optional(Type.Number({ minimum: 0, maximum: 1 })) }, { additionalProperties: false }) } }, async (req) =>
    as<any>(req, async q => {
      const r = (await q.query(
        `insert into public.land_record_fields(land_record_id, key, value, source, confidence, updated_by)
         select lr.id, $2, $3, $4, $5, $6 from public.land_records lr where lr.case_id = $1
         on conflict (land_record_id, key) do update set value = excluded.value, source = excluded.source, confidence = excluded.confidence, updated_by = excluded.updated_by, updated_at = now()
         returning key, value, source, confidence`, [req.params.id, req.params.key, req.body.value, req.body.source, req.body.confidence ?? null, req.user!.id])).rows[0];
      if (!r) throw notFound();
      return r;
    }));

  // ---- family tree ----
  const FamBody = { name: Str(200, 1), relation: Str(100), alive: Type.Optional(Type.Boolean()), away: Type.Optional(Type.Boolean()), docStatus: Type.Optional(lit(['missing', 'have', 'verified'])), claimant: Type.Optional(Type.Boolean()), phone: Type.Optional(Str(30)), parentId: Type.Optional(Type.Union([Type.String({ format: 'uuid' }), Type.Null()])) };
  app.get('/:id/family', { schema: { params: Id } }, async (req) => as<any>(req, async q => ({ members: (await q.query(`select ${FAM_COLS} from public.family_members where case_id = $1 order by created_at`, [req.params.id])).rows })));
  app.post('/:id/family', { schema: { params: Id, body: Type.Object({ ...FamBody, id: Type.Optional(Type.String({ format: 'uuid' })) }, { additionalProperties: false }) } }, async (req, reply) => {
    const b = req.body;
    const row = await as<any>(req, async q => {
      if (!(await q.query('select 1 from public.cases where id = $1', [req.params.id])).rows[0]) throw notFound();
      return (await q.query(`insert into public.family_members(id, case_id, name, relation, alive, away, doc_status, claimant, phone, parent_id) values (coalesce($10::uuid, gen_random_uuid()),$1,$2,$3,coalesce($4,true),coalesce($5,false),coalesce($6,'missing'),coalesce($7,false),coalesce($8,''),$9) returning ${FAM_COLS}`,
        [req.params.id, b.name, b.relation, b.alive ?? null, b.away ?? null, b.docStatus ?? null, b.claimant ?? null, b.phone ?? null, b.parentId ?? null, (b as any).id ?? null])).rows[0];
    });
    return reply.code(201).send(row);
  });
  app.put('/:id/family/:fid', { schema: { params: Type.Object({ id: Type.String({ format: 'uuid' }), fid: Type.String({ format: 'uuid' }) }), body: Type.Object(FamBody, { additionalProperties: false }) } }, async (req) => {
    const b = req.body;
    const row = await as<any>(req, async q => (await q.query(`update public.family_members set name=$3, relation=$4, alive=coalesce($5,alive), away=coalesce($6,away), doc_status=coalesce($7,doc_status), claimant=coalesce($8,claimant), phone=coalesce($9,phone), parent_id=$10, updated_at=now() where id=$1 and case_id=$2 returning ${FAM_COLS}`,
      [req.params.fid, req.params.id, b.name, b.relation, b.alive ?? null, b.away ?? null, b.docStatus ?? null, b.claimant ?? null, b.phone ?? null, b.parentId ?? null])).rows[0]);
    if (!row) throw notFound();
    return row;
  });
  app.delete('/:id/family/:fid', { schema: { params: Type.Object({ id: Type.String({ format: 'uuid' }), fid: Type.String({ format: 'uuid' }) }) } }, async (req, reply) => {
    const n = await as<number>(req, async q => (await q.query('delete from public.family_members where id = $1 and case_id = $2', [req.params.fid, req.params.id])).rowCount ?? 0);
    if (!n) throw notFound();
    return reply.code(204).send();
  });

  // ---- per-module inputs (typed JSON, size-capped by schema + DB check) ----
  app.get('/:id/inputs/:module', { schema: { params: Type.Object({ id: Type.String({ format: 'uuid' }), module: lit(MODULES) }) } }, async (req) => {
    const r = await as<any>(req, async q => (await q.query('select data, version, schema_version from public.case_inputs where case_id = $1 and module = $2', [req.params.id, req.params.module])).rows[0]);
    return r ?? { data: {}, version: 0, schema_version: 1 };
  });
  app.put('/:id/inputs/:module', { bodyLimit: 64 * 1024, schema: { params: Type.Object({ id: Type.String({ format: 'uuid' }), module: lit(MODULES) }),
    body: Type.Object({ version: Type.Integer({ minimum: 0 }), data: Type.Record(Type.String({ pattern: '^[^\\n]{1,100}$' }), Type.Any(), { additionalProperties: false }) }, { additionalProperties: false }) } }, async (req) =>
    as<any>(req, async q => {
      if (!(await q.query('select 1 from public.cases where id = $1', [req.params.id])).rows[0]) throw notFound();
      const json = JSON.stringify(req.body.data);
      const r = req.body.version === 0
        ? (await q.query('insert into public.case_inputs(case_id, module, data) values ($1,$2,$3::jsonb) on conflict do nothing returning version', [req.params.id, req.params.module, json])).rows[0]
        : (await q.query('update public.case_inputs set data = $4::jsonb, version = version + 1, updated_at = now() where case_id = $1 and module = $2 and version = $3 returning version', [req.params.id, req.params.module, req.body.version, json])).rows[0];
      if (!r) throw conflict('These details were changed elsewhere. Reload and try again.', 'version_conflict');
      return { version: r.version };
    }));
};
