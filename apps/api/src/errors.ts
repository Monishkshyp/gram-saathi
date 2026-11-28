export class AppError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export const notFound = (what = 'Not found') => new AppError(404, 'not_found', what);
export const badRequest = (msg: string, code = 'bad_request') => new AppError(400, code, msg);
export const forbidden = (msg = 'Forbidden', code = 'forbidden') => new AppError(403, code, msg);
export const unauthorized = (msg = 'Authentication required', code = 'unauthenticated') => new AppError(401, code, msg);
export const conflict = (msg: string, code = 'conflict') => new AppError(409, code, msg);
export const tooMany = (retryAfterSec: number) => Object.assign(new AppError(429, 'rate_limited', 'Too many requests. Try again later.'), { retryAfterSec });
