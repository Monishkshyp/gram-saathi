/** Same-origin API client. Auth lives in HttpOnly cookies the page cannot read; the only thing JS sends is the double-submit CSRF token. */

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public retryAfter?: number) {
    super(message);
  }
}

function csrfToken(): string {
  const m = document.cookie.split("; ").find((c) => c.startsWith("gs_csrf="));
  return m ? decodeURIComponent(m.slice("gs_csrf=".length)) : "";
}

function headersFor(method: string, json: boolean): Record<string, string> {
  const h: Record<string, string> = {};
  if (json) h["content-type"] = "application/json";
  if (method !== "GET") h["x-csrf-token"] = csrfToken();
  return h;
}

async function toError(res: Response): Promise<ApiError> {
  let data: { error?: string; message?: string } = {};
  try {
    data = await res.json();
  } catch {
    /* non-JSON error */
  }
  const ra = Number(res.headers.get("retry-after"));
  return new ApiError(res.status, data.error ?? "error", data.message ?? "Something went wrong. Please try again.", Number.isFinite(ra) && ra > 0 ? ra : undefined);
}

/** ok: renewed. rejected: the server refused the session (sign in again). unavailable: nothing was learned (network, sleeping server, limits) so the person stays signed in. */
type Renewal = "ok" | "rejected" | "unavailable";
let refreshing: Promise<Renewal> | null = null;
async function refreshSession(): Promise<Renewal> {
  refreshing ??= fetch("/api/auth/refresh", { method: "POST", headers: headersFor("POST", false) })
    .then((r): Renewal => (r.ok ? "ok" : r.status === 401 || r.status === 403 ? "rejected" : "unavailable"))
    .catch((): Renewal => "unavailable")
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

type Opts = { signal?: AbortSignal; form?: FormData };

/** True when the answer came from the hosting layer, not from the app: the server is asleep/starting, restarting, or the network dropped. */
export function isUnavailableResponse(res: Pick<Response, "status" | "headers">, path: string): boolean {
  if (res.status === 502 || res.status === 503 || res.status === 504) return true;
  // The host's own "starting up" page is HTML; the app's API never answers with HTML.
  return path.startsWith("/api/") && res.status === 200 && /text\/html/i.test(res.headers.get("content-type") ?? "");
}
export const unavailableError = () => new ApiError(0, "unavailable", "Cannot reach the server right now. It may be waking up (this can take about a minute) or your connection dropped. What you entered is kept on this screen.");

async function send(method: string, path: string, body: unknown, opts: Opts, retry: boolean): Promise<Response> {
  // Only non-secret expiry metadata is readable. Tokens remain HttpOnly.
  const expiryCookie = document.cookie.split('; ').find(c => c.startsWith('gs_session_exp='));
  const expiresAt = expiryCookie ? Number(decodeURIComponent(expiryCookie.slice('gs_session_exp='.length))) : NaN;
  if (retry && !path.startsWith('/api/auth/') && Number.isFinite(expiresAt) && expiresAt > 0 && expiresAt * 1000 - Date.now() <= 60_000) {
    await refreshSession(); // concurrent requests share one renewal; the 401 fallback remains
  }
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: headersFor(method, body !== undefined && !opts.form),
      body: opts.form ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal: opts.signal ?? null,
    });
  } catch (e) {
    if ((e as Error)?.name === "AbortError") throw e;
    throw unavailableError(); // network failure: nothing reached the server
  }
  if (isUnavailableResponse(res, path)) throw unavailableError();
  if (res.status === 401 && retry && !path.startsWith("/api/auth/")) {
    const renewed = await refreshSession();
    if (renewed === "ok") return send(method, path, body, opts, false);
    if (renewed === "unavailable") throw unavailableError(); // a dropped connection is not a sign-out
    window.dispatchEvent(new Event("gs:signed-out"));
  }
  return res;
}

/** Waits between attempts while the server wakes up (about a minute on free hosting). Only reads are retried here: repeating a write whose answer was lost could apply it twice. */
export const RETRY_DELAYS_MS = [1500, 3000, 5000, 8000, 12000, 15000, 15000];
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const announce = (detail: { state: "retrying" | "online"; attempt?: number }) => window.dispatchEvent(new CustomEvent("gs:connection", { detail }));

export async function api<T = unknown>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown, opts: Opts = {}): Promise<T> {
  let res: Response | undefined;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await send(method, path, body, opts, true);
      if (attempt > 0) announce({ state: "online" });
      break;
    } catch (e) {
      const waking = e instanceof ApiError && e.code === "unavailable";
      if (!waking || method !== "GET" || attempt >= RETRY_DELAYS_MS.length || opts.signal?.aborted) throw e;
      announce({ state: "retrying", attempt: attempt + 1 });
      await sleep(RETRY_DELAYS_MS[attempt]!);
    }
  }
  if (!res.ok) throw await toError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export type Citation = { id: string; title: string; url: string; date: string; status: "official" | "draft" };
export type StreamHandlers = {
  onMeta?: (m: { conversationId: string; language: string }) => void;
  onDelta: (text: string) => void;
  onSources?: (s: { grounding: { status: string; unverifiedFigures: string[] }; citations: Citation[]; calculated?: string[] }) => void;
  onDone?: (d: { messageId: string; degraded: boolean }) => void;
};

/** Genuine streaming: reads the server-sent events as they arrive (fetch + ReadableStream so the CSRF header can be sent). */
export async function streamChat(caseId: string, body: { message: string; language?: string; conversationId?: string }, h: StreamHandlers, signal?: AbortSignal): Promise<void> {
  const res = await send("POST", `/api/cases/${caseId}/chat/stream`, body, { signal }, true);
  if (!res.ok || !res.body) throw await toError(res);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const frame = buf.slice(0, i);
      buf = buf.slice(i + 2);
      let ev = "message";
      let data = "";
      for (const line of frame.split("\n")) {
        if (line.startsWith("event:")) ev = line.slice(6).trim();
        else if (line.startsWith("data:")) data += line.slice(5).trim();
      }
      if (!data) continue;
      let j: any;
      try {
        j = JSON.parse(data);
      } catch {
        continue;
      }
      if (ev === "meta") h.onMeta?.(j);
      else if (ev === "delta") h.onDelta(String(j.text ?? ""));
      else if (ev === "sources") h.onSources?.(j);
      else if (ev === "done") h.onDone?.(j);
      else if (ev === "error") throw new ApiError(500, String(j.code ?? "stream_error"), "The reply could not be saved. Please try again.");
    }
  }
}
