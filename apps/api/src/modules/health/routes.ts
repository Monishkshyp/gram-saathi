import type { FastifyPluginAsync } from 'fastify';
import type { Database } from '../../db/types.ts';
export const healthRoutes = (db: Database): FastifyPluginAsync => async (app) => {
  app.get('/api/health', async (_req, reply) => {
    try { await db.asService(q => q.query('select 1')); return { ok: true }; }
    catch { return reply.code(503).send({ ok: false }); }
  });
};
