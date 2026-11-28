import { describe, expect, it } from "vitest";
import { DEFAULT_CONTROLS, enhance, estimateQuality, suggestControls, type Pixels } from "./rescue";

const flat = (v: number, w = 40, h = 40): Pixels => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(v) });
const stripes = (lo: number, hi: number, w = 40, h = 40): Pixels => { const p = flat(0, w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = x % 2 ? hi : lo, i = (y * w + x) * 4; p.data[i] = p.data[i + 1] = p.data[i + 2] = v; p.data[i + 3] = 255; } return p; };

describe("document rescue", () => {
  it("flags a dark flat image as underexposed, low-contrast and blurry with a low score", () => {
    const q = estimateQuality(flat(30));
    expect(q.score).toBeLessThan(40);
    expect(q.flags.map((f) => f.text).join("|")).toMatch(/underexposed.*Low contrast.*blur/);
  });
  it("scores a sharp, well-lit page higher, and suggests stronger adjustments for a faint one", () => {
    expect(estimateQuality(stripes(60, 210)).score).toBeGreaterThan(estimateQuality(flat(30)).score);
    expect(suggestControls(estimateQuality(flat(30))).contrast).toBe(136);
  });
  it("enhancement never changes size, clamps values, and does not modify the original pixels", () => {
    const src = stripes(60, 210); const copy = new Uint8ClampedArray(src.data);
    const out = enhance(src, { brightness: 100, contrast: 255 - 1, sharpness: 100, gray: true, invert: false });
    expect([out.width, out.height, out.data.length]).toEqual([40, 40, 40 * 40 * 4]);
    expect(Array.from(src.data)).toEqual(Array.from(copy));
    expect(Math.max(...out.data)).toBeLessThanOrEqual(255);
    const same = enhance(src, { ...DEFAULT_CONTROLS, sharpness: 0 });
    expect(same.data.length).toBe(src.data.length);
  });
  it("invert flips luminance", () => {
    const out = enhance(flat(200), { brightness: 0, contrast: 0, sharpness: 0, gray: false, invert: true });
    expect(out.data[0]).toBeLessThan(80);
  });
});
