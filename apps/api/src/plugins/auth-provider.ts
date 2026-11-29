import { AppError, unauthorized } from '../errors.ts';

export interface AuthSession { accessToken: string; refreshToken: string; expiresAt: number /* epoch seconds */ }
export interface AuthProvider {
  signUp(email: string, password: string, fullName: string | undefined, redirectTo: string): Promise<{ session: AuthSession | null }>;
  signIn(email: string, password: string): Promise<AuthSession>;
  refresh(refreshToken: string): Promise<AuthSession>;
  signOut(accessToken: string): Promise<void>;
  recover(email: string, redirectTo: string): Promise<void>;
  exchange(tokenHash: string, type: 'signup' | 'recovery' | 'email'): Promise<AuthSession>;
  updatePassword(accessToken: string, password: string): Promise<void>;
  /** Permanently removes the auth user (admin API, server key). Idempotent: an already-missing user is success. */
  deleteUser(userId: string): Promise<void>;
}

/** Thin server-side client for Supabase Auth (GoTrue REST). Tokens never reach the browser. */
export class SupabaseAuthProvider implements AuthProvider {
  constructor(private url: string, private key: string, private fetchImpl: typeof fetch = fetch, private adminKey?: string) {}
  private async call(path: string, init: { method: string; body?: unknown; bearer?: string }): Promise<any> {
    const res = await this.fetchImpl(`${this.url}/auth/v1${path}`, {
      method: init.method,
      headers: { apikey: this.key, 'content-type': 'application/json', ...(init.bearer ? { authorization: `Bearer ${init.bearer}` } : {}) },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(10_000),
    });
    const text = await res.text(); let data: any = {};
    try { data = text ? JSON.parse(text) : {}; } catch { /* non-JSON error body */ }
    if (!res.ok) {
      if (res.status === 429) throw new AppError(429, 'rate_limited', 'Too many attempts. Try again later.');
      if (res.status >= 500) throw new AppError(502, 'auth_unavailable', 'Sign-in is temporarily unavailable.');
      throw Object.assign(new AppError(res.status === 422 ? 400 : 401, String(data.error_code ?? 'auth_failed'), String(data.msg ?? data.error_description ?? 'Authentication failed')), { upstream: true });
    }
    return data;
  }
  private session(d: any): AuthSession {
    if (!d?.access_token || !d?.refresh_token) throw unauthorized('Authentication failed', 'auth_failed');
    const exp = typeof d.expires_at === 'number' ? d.expires_at : Math.floor(Date.now() / 1000) + Number(d.expires_in ?? 3600);
    return { accessToken: d.access_token, refreshToken: d.refresh_token, expiresAt: exp };
  }
  async signUp(email: string, password: string, fullName: string | undefined, redirectTo: string) {
    const d = await this.call(`/signup?redirect_to=${encodeURIComponent(redirectTo)}`, { method: 'POST', body: { email, password, data: fullName ? { full_name: fullName } : {} } });
    return { session: d?.access_token ? this.session(d) : null };
  }
  async signIn(email: string, password: string) { return this.session(await this.call('/token?grant_type=password', { method: 'POST', body: { email, password } })); }
  async refresh(refreshToken: string) { return this.session(await this.call('/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: refreshToken } })); }
  async signOut(accessToken: string) { await this.call('/logout?scope=global', { method: 'POST', bearer: accessToken }); }
  async recover(email: string, redirectTo: string) { await this.call(`/recover?redirect_to=${encodeURIComponent(redirectTo)}`, { method: 'POST', body: { email } }); }
  async exchange(tokenHash: string, type: 'signup' | 'recovery' | 'email') { return this.session(await this.call('/verify', { method: 'POST', body: { token_hash: tokenHash, type } })); }
  async updatePassword(accessToken: string, password: string) { await this.call('/user', { method: 'PUT', body: { password }, bearer: accessToken }); }
  async deleteUser(userId: string) {
    if (!this.adminKey) throw new AppError(503, 'account_deletion_unavailable', 'Account deletion is not configured on this server.');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) throw new AppError(400, 'bad_request', 'Invalid user.');
    const res = await this.fetchImpl(`${this.url}/auth/v1/admin/users/${userId}`, { method: 'DELETE', headers: { apikey: this.adminKey, authorization: `Bearer ${this.adminKey}` }, signal: AbortSignal.timeout(10_000) });
    if (res.status === 404) return; // already gone
    if (!res.ok) throw new AppError(502, 'auth_unavailable', 'Account deletion could not be completed. Nothing else was changed; please try again.');
  }
}
