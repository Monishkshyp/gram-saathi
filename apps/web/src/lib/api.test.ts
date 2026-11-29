import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, RETRY_DELAYS_MS, api, isUnavailableResponse } from "./api";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const html = () => new Response("<html>Starting…</html>", { status: 200, headers: { "content-type": "text/html" } });
let events: string[];

beforeEach(() => {
  vi.useFakeTimers();
  events = [];
  const target = new EventTarget();
  target.addEventListener("gs:connection", (e) => events.push((e as CustomEvent).detail.state));
  vi.stubGlobal("window", target);
  vi.stubGlobal("document", { cookie: "gs_csrf=abc" });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("cold start / connection loss handling", () => {
  it("classifies hosting-layer answers (502/503/504, HTML on an API path) as unavailable; real API answers are not", () => {
    const r = (status: number, type = "application/json") => ({ status, headers: new Headers({ "content-type": type }) });
    for (const s of [502, 503, 504]) expect(isUnavailableResponse(r(s), "/api/me")).toBe(true);
    expect(isUnavailableResponse(r(200, "text/html; charset=utf-8"), "/api/me")).toBe(true);
    expect(isUnavailableResponse(r(200), "/api/me")).toBe(false);
    expect(isUnavailableResponse(r(200, "text/html"), "/privacy")).toBe(false);
    for (const s of [400, 401, 403, 404, 409, 429, 500]) expect(isUnavailableResponse(r(s), "/api/me"), String(s)).toBe(false);
  });

  it("a GET survives the server waking up: retries with backoff, announces it, then succeeds", async () => {
    const f = vi.fn().mockResolvedValueOnce(json({}, 503)).mockResolvedValueOnce(html()).mockRejectedValueOnce(new TypeError("fetch failed")).mockResolvedValueOnce(json({ ok: 1 }));
    vi.stubGlobal("fetch", f);
    const p = api<{ ok: number }>("GET", "/api/me");
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]! + RETRY_DELAYS_MS[1]! + RETRY_DELAYS_MS[2]!);
    await expect(p).resolves.toEqual({ ok: 1 });
    expect(f).toHaveBeenCalledTimes(4);
    expect(events).toEqual(["retrying", "retrying", "retrying", "online"]);
  });

  it("a GET gives up after the whole backoff schedule (about a minute) with a clear 'unavailable' error, not a sign-out", async () => {
    const f = vi.fn().mockResolvedValue(json({}, 503)); vi.stubGlobal("fetch", f);
    const p = api("GET", "/api/me"); const assertion = expect(p).rejects.toMatchObject({ code: "unavailable", status: 0 });
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS.reduce((a, b) => a + b, 0) + 10);
    await assertion;
    expect(f).toHaveBeenCalledTimes(RETRY_DELAYS_MS.length + 1);
    expect(RETRY_DELAYS_MS.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(55_000);
  });

  it("writes are never retried by the client layer (a lost answer could otherwise apply twice) and report 'unavailable'", async () => {
    const f = vi.fn().mockRejectedValue(new TypeError("fetch failed")); vi.stubGlobal("fetch", f);
    await expect(api("PUT", "/api/cases/x/land/village", { value: "v" })).rejects.toMatchObject({ code: "unavailable" });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("ordinary API errors pass straight through (no retry, original code kept)", async () => {
    const f = vi.fn().mockResolvedValue(json({ error: "forbidden", message: "no" }, 403)); vi.stubGlobal("fetch", f);
    const err: any = await api("GET", "/api/cases/x").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError); expect(err.code).toBe("forbidden"); expect(f).toHaveBeenCalledTimes(1);
  });
});
