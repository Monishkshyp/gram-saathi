export class AppError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export const notFound = (what = 'Not found') => new AppError(404, 'not_found', what);
export const badRequest = (msg: string, code = 'bad_request') => new AppError(400, code, msg);
export const forbidden = (msg = 'Forbidden', code = 'forbidden') => new AppError(403, code, msg);
export const unauthorized = (msg = 'Authentication required', code = 'unauthenticated') => new AppError(401, code, msg);
export const conflict = (msg: string, code = 'conflict') => new AppError(409, code, msg);
export const tooMany = (retryAfterSec: number) => Object.assign(new AppError(429, 'rate_limited', 'Too many requests. Try again later.'), { retryAfterSec });

/** Global (all users) AI budget reached: a different message from the per-user limit so people understand it is not their fault. */
export const aiBudgetReached = (retryAfterSec: number) => Object.assign(new AppError(429, 'ai_budget_reached', 'Gram Saathi has reached its AI usage limit for today. Your case data is safe and everything else still works. AI features reset automatically; please try again later.'), { retryAfterSec });
