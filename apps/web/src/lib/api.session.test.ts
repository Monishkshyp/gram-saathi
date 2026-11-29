// @vitest-environment jsdom
import { beforeEach, afterEach, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.resetModules();
  document.cookie = 'gs_session_exp=; Max-Age=0; path=/';
  document.cookie = 'gs_csrf=; Max-Age=0; path=/';
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('renews once before concurrent protected requests near expiry and sends the refreshed CSRF proof', async () => {
  document.cookie = `gs_session_exp=${Math.floor(Date.now() / 1000) + 30}; path=/`;
  document.cookie = 'gs_csrf=before; path=/';
  const calls: { path: string; csrf?: string }[] = [];
  vi.stubGlobal('fetch', vi.fn(async (path: string, init: RequestInit) => {
    calls.push({ path, csrf: (init.headers as Record<string, string>)['x-csrf-token'] });
    if (path === '/api/auth/refresh') {
      await Promise.resolve();
      document.cookie = 'gs_csrf=after; path=/';
      document.cookie = `gs_session_exp=${Math.floor(Date.now() / 1000) + 3600}; path=/`;
    }
    return new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } });
  }));
  const { api } = await import('./api');
  await Promise.all([api('POST', '/api/cases', {}), api('PUT', '/api/cases/example/land', {})]);
  expect(calls.map(c => c.path)).toEqual(['/api/auth/refresh', '/api/cases', '/api/cases/example/land']);
  expect(calls.map(c => c.csrf)).toEqual(['before', 'after', 'after']);
});

it('does not renew healthy or absent sessions and never renews before an explicit logout', async () => {
  const fetcher = vi.fn(async () => new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } }));
  vi.stubGlobal('fetch', fetcher);
  const { api } = await import('./api');
  await api('GET', '/api/me');
  document.cookie = `gs_session_exp=${Math.floor(Date.now() / 1000) + 3600}; path=/`;
  await api('GET', '/api/cases');
  document.cookie = 'gs_session_exp=1; path=/';
  await api('POST', '/api/auth/logout');
  expect(fetcher.mock.calls).toHaveLength(3);
});

it('retains one reactive renewal and retry when metadata is absent and the server returns 401', async () => {
  const calls: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    calls.push(path);
    return new Response('{"ok":true}', { status: calls.length === 1 ? 401 : 200, headers: { 'content-type': 'application/json' } });
  }));
  const { api } = await import('./api');
  await api('GET', '/api/cases');
  expect(calls).toEqual(['/api/cases', '/api/auth/refresh', '/api/cases']);
});

it('a dropped connection during renewal is not treated as a sign-out; a refusal is', async () => {
  const events: string[] = [];
  window.addEventListener('gs:signed-out', () => events.push('signed-out'));
  let mode: 'drop' | 'refuse' = 'drop';
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    if (path === '/api/auth/refresh') { if (mode === 'drop') throw new TypeError('network'); return new Response('{}', { status: 401, headers: { 'content-type': 'application/json' } }); }
    return new Response('{}', { status: 401, headers: { 'content-type': 'application/json' } });
  }));
  const { api } = await import('./api');
  await expect(api('POST', '/api/cases', {})).rejects.toMatchObject({ code: 'unavailable' });
  expect(events).toEqual([]);
  mode = 'refuse';
  await expect(api('POST', '/api/cases', {})).rejects.toMatchObject({ status: 401 });
  expect(events).toEqual(['signed-out']);
});
