import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Database } from '../db/types.ts';
import { tooMany } from '../errors.ts';

export interface LimitRule { bucket: string; max: number; windowSec: number }

/** Durable fixed-window limiter in Postgres: survives restarts, shared by instances. */
export class RateLimiter {
  constructor(private db: Database, private now: () => number = Date.now) {}
  async hit(rule: LimitRule, key: string): Promise<{ allowed: boolean; retryAfterSec: number }> {
    const nowMs = this.now();
    const start = new Date(Math.floor(nowMs / 1000 / rule.windowSec) * rule.windowSec * 1000);
    const hits = await this.db.asService(async q => {
      const r = await q.query<{ hits: number }>(
        `insert into public.rate_limits(bucket, key, window_start, hits) values ($1,$2,$3,1)
         on conflict (bucket, key, window_start) do update set hits = public.rate_limits.hits + 1 returning hits`,
        [rule.bucket, key, start]);
      if (Math.random() < 0.01) await q.query(`delete from public.rate_limits where window_start < $1`, [new Date(nowMs - 86_400_000)]);
      return r.rows[0]!.hits;
    });
    const retry = Math.max(1, Math.ceil((start.getTime() + rule.windowSec * 1000 - nowMs) / 1000));
    return { allowed: hits <= rule.max, retryAfterSec: retry };
  }
}

export function limitBy(limiter: RateLimiter, rule: LimitRule, keyOf: (req: FastifyRequest) => string | undefined) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const key = keyOf(req); if (!key) return;
    const r = await limiter.hit(rule, key);
    if (!r.allowed) { reply.header('retry-after', String(r.retryAfterSec)); throw tooMany(r.retryAfterSec); }
  };
}
