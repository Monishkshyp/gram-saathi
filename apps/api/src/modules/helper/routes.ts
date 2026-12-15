import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import { familyStatus, planTrips, type FamilyRow } from '@gram-saathi/domain';
import type { Database } from '../../db/types.ts';
import type { SessionApi } from '../../plugins/session.ts';
import { audit } from '../../audit.ts';
import { conflict, notFound } from '../../errors.ts';
import { loadCaseState } from '../../ai/calc.ts';

/** Version of the consent notice the helper reads out to the family. Bump when its wording changes. */
export const FAMILY_NOTICE_VERSION = 'family-2026-12-16';
type Q = { query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }> };

/**
 * In helper mode, a family's papers may be stored and read by AI only after that family's consent is on record.
 * Called inside the request's own RLS-scoped transaction.
 */
export async function requireFamilyConsent(q: Q, uid: string, caseId: string) {
  const helper = (await q.query('select helper_mode from public.profiles where id=$1', [uid])).rows[0]?.helper_mode === true;
  if (!helper) return;
  const ok = (await q.query('select 1 from public.family_consents where case_id=$1 and withdrawn_at is null limit 1', [caseId])).rows[0];
  if (!ok) throw conflict("Record the family's consent before adding or reading their papers.", 'family_consent_required');
}

const CONSENT_COLS = 'id, given_by_name, given_by_relation, method, language, notice_version, created_at, withdrawn_at';
const MAX_FAMILIES = 60;

export const helperRoutes = (db: Database, session: SessionApi): FastifyPluginAsyncTypebox => async (app) => {
  app.addHook('preHandler', session.needAuth);
  const as = <T>(req: any, fn: (q: Q) => Promise<T>) => db.asUser({ sub: req.user.id, email: req.user.email }, fn as any) as Promise<T>;

  app.get('/', async (req) => as(req, async q => {
    const p = (await q.query('select helper_mode, helper_org from public.profiles where id=$1', [req.user!.id])).rows[0];
    return { enabled: p?.helper_mode === true, org: p?.helper_org ?? '', noticeVersion: FAMILY_NOTICE_VERSION };
  }));

  app.put('/', { schema: { body: Type.Object({ enabled: Type.Boolean(), org: Type.Optional(Type.String({ maxLength: 120 })) }, { additionalProperties: false }) } }, async (req) => {
    const r = await as(req, async q => (await q.query('update public.profiles set helper_mode=$2, helper_org=coalesce($3, helper_org) where id=$1 returning helper_mode, helper_org',
      [req.user!.id, req.body.enabled, req.body.org?.trim() ?? null])).rows[0]);
    if (!r) throw notFound();
    await audit(db, { actor: req.user!.id }, req.body.enabled ? 'helper.enable' : 'helper.disable');
    return { enabled: r.helper_mode, org: r.helper_org, noticeVersion: FAMILY_NOTICE_VERSION };
  });

  /** Every family the helper is running, with the same next step and blockers the family's own screens show. */
  app.get('/families', async (req) => as(req, async q => {
    const cases = (await q.query('select id, name, jurisdiction_state, updated_at from public.cases where owner_id=$1 order by updated_at desc limit $2', [req.user!.id, MAX_FAMILIES])).rows;
    const rows: (FamilyRow & { updatedAt: string; state: string; village: string; consent: any })[] = [];
    for (const c of cases) {
      const state = await loadCaseState((s, p) => q.query(s, p), c.id);
      if (!state) continue;
      const consent = (await q.query(`select ${CONSENT_COLS} from public.family_consents where case_id=$1 and withdrawn_at is null order by created_at desc limit 1`, [c.id])).rows[0] ?? null;
      rows.push({ id: c.id, name: c.name, updatedAt: c.updated_at, state: c.jurisdiction_state, village: state.record.village.value, status: familyStatus(state), consent });
    }
    return { families: rows, trips: planTrips(rows), truncated: cases.length === MAX_FAMILIES };
  }));
};

/** Family consent for one case (prefix /cases/:id/family-consent). */
export const familyConsentRoutes = (db: Database, session: SessionApi): FastifyPluginAsyncTypebox => async (app) => {
  app.addHook('preHandler', session.needAuth);
  const as = <T>(req: any, fn: (q: Q) => Promise<T>) => db.asUser({ sub: req.user.id, email: req.user.email }, fn as any) as Promise<T>;
  const Id = Type.Object({ id: Type.String({ format: 'uuid' }) });

  app.get('/', { schema: { params: Id } }, async (req) => as(req, async q => {
    if (!(await q.query('select 1 from public.cases where id=$1', [req.params.id])).rows[0]) throw notFound();
    return { consents: (await q.query(`select ${CONSENT_COLS} from public.family_consents where case_id=$1 order by created_at desc limit 20`, [req.params.id])).rows };
  }));

  app.post('/', { schema: { params: Id, body: Type.Object({
    givenByName: Type.String({ minLength: 1, maxLength: 200 }), relation: Type.Optional(Type.String({ maxLength: 100 })),
    method: Type.Union([Type.Literal('spoken'), Type.Literal('signed'), Type.Literal('thumbprint')]),
    language: Type.Optional(Type.String({ pattern: '^[a-z]{2,3}$' })), noticeVersion: Type.Literal(FAMILY_NOTICE_VERSION),
  }, { additionalProperties: false }) } }, async (req, reply) => {
    const b = req.body;
    const row = await as(req, async q => {
      if (!(await q.query('select 1 from public.cases where id=$1 and owner_id=$2', [req.params.id, req.user!.id])).rows[0]) throw notFound();
      return (await q.query(`insert into public.family_consents(case_id, recorded_by, given_by_name, given_by_relation, method, language, notice_version)
        values ($1,$2,$3,$4,$5,coalesce($6,'hi'),$7) returning ${CONSENT_COLS}`,
        [req.params.id, req.user!.id, b.givenByName.trim(), (b.relation ?? '').trim(), b.method, b.language ?? null, b.noticeVersion])).rows[0];
    });
    await audit(db, { actor: req.user!.id, caseId: req.params.id }, 'family_consent.record', { method: b.method });
    return reply.code(201).send(row);
  });

  app.post('/:cid/withdraw', { schema: { params: Type.Object({ id: Type.String({ format: 'uuid' }), cid: Type.String({ format: 'uuid' }) }) } }, async (req) => {
    const row = await as(req, async q => (await q.query(`update public.family_consents set withdrawn_at=now() where id=$1 and case_id=$2 and withdrawn_at is null returning ${CONSENT_COLS}`, [req.params.cid, req.params.id])).rows[0]);
    if (!row) throw notFound();
    await audit(db, { actor: req.user!.id, caseId: req.params.id }, 'family_consent.withdraw');
    return row;
  });
};
