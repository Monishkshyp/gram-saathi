import { FRAGMENT } from "./shader";

/**
 * The homepage background: a slowly turning Earth that zooms to India, then Haryana, then dives through cloud to
 * illustrated farmland where one sample family's killa is outlined, split and checked. It only redraws while
 * something is moving (scrolling, the turning Earth in the first screen, or textures arriving).
 */
type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const TAN = Math.tan((20 * Math.PI) / 180), RE = 6371, D2R = Math.PI / 180;

// globe path: chapter, lat, lon, altitude km, tilt deg, screen x offset, screen y offset
const GK = [[0, 21, 80, 17500, 0, 0.34, 0], [0.9, 21, 80, 16000, 0, 0.34, 0], [1.45, 23, 80.5, 4300, 6, 0.32, 0], [1.95, 25.5, 78, 3400, 10, 0.32, 0], [2.35, 29.1, 76.3, 1150, 18, 0.3, 0], [2.7, 29.2, 76.3, 620, 26, 0.26, 0]];
// field path: chapter, distance m, pitch, yaw, pull to plot, brightness
const PK = [[2.75, 9000, 50, -20, 0, 1], [3.08, 1500, 52, -18, 0.4, 1], [3.25, 430, 50, -22, 1, 1], [3.7, 330, 48, -28, 1, 1], [4.05, 360, 52, -32, 1, 1], [4.6, 1800, 62, -10, 0.2, 0.55], [5.6, 1700, 60, 5, 0, 0.55], [6.6, 2400, 55, 14, 0, 0.7]];
function keys(K: number[][], c: number) { let i = 0; while (i < K.length - 2 && c > K[i + 1]![0]!) i++; const a = K[i]!, b = K[i + 1]!, t = ss(a[0]!, b[0]!, c); return a.map((v, k) => lerp(v, b[k]!, t)); }
function surf(lat: number, lon: number): V3 { const a = lat * D2R, b = lon * D2R; return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; }
function gcam(k: number[], asp: number, narrow: boolean) {
  const [, lat, lon, alt, tilt, ox0, oy0] = k as [number, number, number, number, number, number, number];
  const N = surf(lat, lon), a = lat * D2R, b = lon * D2R, Nth: V3 = [-Math.sin(a) * Math.sin(b), Math.cos(a), -Math.sin(a) * Math.cos(b)];
  const T = mul(N, RE), tl = tilt * D2R, L = alt / Math.max(0.2, Math.cos(tl));
  const pos = add(T, mul(add(mul(N, Math.cos(tl)), mul(Nth, -Math.sin(tl))), L));
  let F = norm(sub(T, pos)), R = norm(cross(F, Nth)), U = cross(R, F);
  const ox = narrow ? 0 : ox0, oy = narrow ? (alt > 1000 ? 0.28 : 0.25) : oy0;
  F = norm(sub(sub(F, mul(R, ox * TAN * asp)), mul(U, oy * TAN))); R = norm(cross(F, Nth)); U = cross(R, F);
  return { pos, F, R, U };
}
function pcam(T: V3, D: number, pd: number, yd: number) { const p = pd * D2R, y = yd * D2R; const pos: V3 = [T[0] + D * Math.cos(p) * Math.sin(y), D * Math.sin(p), T[2] + D * Math.cos(p) * Math.cos(y)]; const F = norm(sub(T, pos)), R = norm(cross(F, [0, 1, 0])); return { pos, F, R, U: cross(R, F), p }; }
function project(c: { pos: V3; F: V3; R: V3; U: V3 }, P: V3, asp: number) { const v = sub(P, c.pos), z = dot(v, c.F); return [dot(v, c.R) / (z * TAN * asp), dot(v, c.U) / (z * TAN), z] as const; }

export interface SceneHooks {
  /** Chapter number: 0 hero, 1 India, 2 Haryana, 3 story, 4… later sections, with the fraction through each. */
  chapter(): number;
  /** 0..1 through the sticky story section. */
  storyProgress(): number;
  onStory(progress: number, chapter: number): void;
  onLoad(text: string): void;
  base: string;
}

/** Starts the scene on the canvas. Returns a stop function. Returns null when WebGL 2 is not available. */
export function startEarth(cv: HTMLCanvasElement, hooks: SceneHooks): (() => void) | null {
  const gl = cv.getContext("webgl2", { antialias: false });
  if (!gl) return null;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mk = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) ?? "shader"); return x; };
  const pg = gl.createProgram()!;
  gl.attachShader(pg, mk(gl.VERTEX_SHADER, "#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"));
  gl.attachShader(pg, mk(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(pg); gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const al = gl.getAttribLocation(pg, "a"); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
  const U: Record<string, WebGLUniformLocation | null> = {};
  for (const k of ["uSpin", "uRes", "uTan", "uMode", "uVeil", "uIndia", "uWork", "uHar", "uCloud", "uAlt", "uDim", "uTrace", "uSplit", "uIssue", "uFix", "gPos", "gR", "gU", "gF", "uSun", "pPos", "pR", "pU", "pF", "tDay", "tNight", "tWater", "tCloud", "tOv"]) U[k] = gl.getUniformLocation(pg, k);
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const TEX: [string, string][] = [["tDay", "earth-day.jpg"], ["tNight", "earth-night.jpg"], ["tWater", "earth-water.jpg"], ["tCloud", "earth-clouds.jpg"], ["tOv", "india-overlay.png"]];
  const texs = TEX.map(([name], i) => { const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(name === "tDay" ? [18, 40, 80, 255] : [0, 0, 0, 255])); gl.uniform1i(U[name]!, i); return t; });
  let stopped = false, got = 0, total = 0;
  const ctrl = new AbortController();
  async function load(i: number) {
    const [name, url] = TEX[i]!;
    const res = await fetch(hooks.base + url, { signal: ctrl.signal });
    if (!res.ok || !res.body) throw new Error("texture");
    total += Number(res.headers.get("content-length")) || 0;
    const rd = res.body.getReader(), parts: Uint8Array[] = [];
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; hooks.onLoad(`${(got / 1048576).toFixed(1)}${total ? ` / ${(total / 1048576).toFixed(1)}` : ""} MB`); }
    const bmp = await createImageBitmap(new Blob(parts as BlobPart[]), { imageOrientation: "none", premultiplyAlpha: "none", colorSpaceConversion: "none" });
    if (stopped) return;
    gl!.activeTexture(gl!.TEXTURE0 + i); gl!.bindTexture(gl!.TEXTURE_2D, texs[i]!); gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, false);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, bmp); gl!.generateMipmap(gl!.TEXTURE_2D);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, name === "tOv" ? gl!.CLAMP_TO_EDGE : gl!.REPEAT); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    if (aniso) gl!.texParameterf(gl!.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    wake();
  }
  Promise.all(TEX.map((_, i) => load(i))).then(() => hooks.onLoad("")).catch(() => { if (!stopped) hooks.onLoad("error"); });

  const sunV = norm(surf(8, 52));
  const st = { c: 0, trace: 0, split: 0, issue: 0, fix: 0 };
  let W = 0, H = 0, dpr = 1, last = performance.now(), running = false, spin = -0.25, raf = 0;
  function frame(now: number) {
    if (stopped) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const target = hooks.chapter(), k = reduce ? 1 : Math.min(1, dt * 3.2);
    st.c += (target - st.c) * k; const c = st.c; let moving = Math.abs(target - st.c) > 1e-4;
    const hw = 1 - ss(0.35, 0.95, c);
    if (!reduce && hw > 0.999 && !document.hidden) { spin += dt * 0.035; if (spin > Math.PI) spin -= 2 * Math.PI; moving = true; }
    const sp = hooks.storyProgress(), inS = c > 2.9 && c < 4.4, ks = reduce ? 1 : Math.min(1, dt * 5);
    const want = { trace: inS ? ss(0.02, 0.18, sp) : 0, split: inS ? ss(0.28, 0.42, sp) : 0, issue: inS ? ss(0.47, 0.52, sp) : 0, fix: inS ? ss(0.73, 0.78, sp) : 0 };
    for (const key of Object.keys(want) as (keyof typeof want)[]) { const d = want[key] - st[key]; if (Math.abs(d) > 1e-4) moving = true; st[key] += d * ks; }
    hooks.onStory(sp, c);
    const asp = W / H, narrow = W < 820;
    const gk = keys(GK, Math.min(c, 2.7)), g = gcam(gk, asp, narrow);
    const pk = keys(PK, Math.max(c, 2.75));
    const PLOT: V3 = [165, 0, 165];
    let T = add(PLOT, mul([-420, 0, 260], 1 - pk[4]!)), p = pcam(T, pk[1]!, pk[2]!, pk[3]!);
    const goal = W < 1000 ? [0, 0.42] : [0.4, 0.52];
    for (let i = 0; i < 3; i++) { const pr = project(p, PLOT, asp), G = norm([p.F[0], 0, p.F[2]]); const dx = (pr[0] - goal[0]!) * pr[2] * TAN * asp, dy = (pr[1] - goal[1]!) * pr[2] * TAN / Math.max(0.3, Math.sin(p.p)); T = add(T, mul(add(mul(p.R, dx), mul(G, dy)), pk[4]!)); p = pcam(T, pk[1]!, pk[2]!, pk[3]!); }
    const mode = ss(2.74, 2.8, c), veil = ss(2.58, 2.72, c) * (1 - ss(2.84, 3.02, c));
    gl!.uniform1f(U.uSpin!, spin * hw);
    gl!.uniform2f(U.uRes!, cv.width, cv.height); gl!.uniform1f(U.uTan!, TAN); gl!.uniform1f(U.uMode!, mode); gl!.uniform1f(U.uVeil!, reduce ? 0 : veil);
    gl!.uniform1f(U.uIndia!, ss(0.55, 1.15, c)); gl!.uniform1f(U.uWork!, ss(1.25, 1.6, c) * (1 - 0.5 * ss(2.2, 2.5, c))); gl!.uniform1f(U.uHar!, ss(1.85, 2.15, c)); gl!.uniform1f(U.uCloud!, 1 - 0.85 * ss(0.9, 1.9, c)); gl!.uniform1f(U.uAlt!, gk[3]!);
    gl!.uniform1f(U.uDim!, c < 2.9 ? 1 : pk[5]!);
    gl!.uniform1f(U.uTrace!, st.trace); gl!.uniform1f(U.uSplit!, st.split); gl!.uniform1f(U.uIssue!, st.issue); gl!.uniform1f(U.uFix!, st.fix);
    gl!.uniform3fv(U.gPos!, g.pos); gl!.uniform3fv(U.gR!, g.R); gl!.uniform3fv(U.gU!, g.U); gl!.uniform3fv(U.gF!, g.F); gl!.uniform3fv(U.uSun!, sunV);
    gl!.uniform3fv(U.pPos!, p.pos); gl!.uniform3fv(U.pR!, p.R); gl!.uniform3fv(U.pU!, p.U); gl!.uniform3fv(U.pF!, p.F);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    if (moving) raf = requestAnimationFrame(frame); else running = false;
  }
  function wake() { if (!running && !stopped) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } }
  function resize() { dpr = Math.min(devicePixelRatio || 1, innerWidth < 820 ? 1.5 : 1.75); W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); gl!.viewport(0, 0, cv.width, cv.height); wake(); }
  const ro = new ResizeObserver(resize); ro.observe(document.documentElement);
  addEventListener("scroll", wake, { passive: true });
  document.addEventListener("visibilitychange", wake);
  resize();
  return () => { stopped = true; ctrl.abort(); cancelAnimationFrame(raf); ro.disconnect(); removeEventListener("scroll", wake); document.removeEventListener("visibilitychange", wake); gl.getExtension("WEBGL_lose_context")?.loseContext(); };
}
