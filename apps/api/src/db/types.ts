export interface Queryable {
  query<T extends Record<string, any> = Record<string, any>>(text: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number | null }>;
}
export interface Claims { sub: string; email?: string }
export interface Database {
  readonly kind: 'pg' | 'pglite';
  /** One transaction acting as the authenticated user. Identity is transaction-local (SET LOCAL) and cannot outlive COMMIT/ROLLBACK. */
  asUser<T>(claims: Claims, fn: (q: Queryable) => Promise<T>): Promise<T>;
  /** One transaction with the API role's own (narrow) privileges: rate limits, audit and usage accounting. No user data. */
  asService<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function claimsSql(claims: Claims): { sql: string; params: unknown[] } {
  if (!UUID_RE.test(claims.sub)) throw new Error('invalid subject');
  const json = JSON.stringify({ sub: claims.sub, role: 'authenticated', ...(claims.email ? { email: claims.email } : {}) });
  return {
    sql: "select set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true), set_config('request.jwt.claim.role', 'authenticated', true)",
    params: [json, claims.sub],
  };
}
