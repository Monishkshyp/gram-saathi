/** Document Rescue: on-device photo quality check and enhancement (ported from the old overlay script). Nothing here leaves the browser. */
export type Pixels = { width: number; height: number; data: Uint8ClampedArray };
export type Controls = { brightness: number; contrast: number; sharpness: number; gray: boolean; invert: boolean };
export type Quality = { score: number; brightness: number; contrast: number; edge: number; flags: { text: string; tone: "good" | "warn" }[] };

export const DEFAULT_CONTROLS: Controls = { brightness: 0, contrast: 100, sharpness: 15, gray: false, invert: false };
const lum = (d: Uint8ClampedArray, i: number) => 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!;

export function estimateQuality(img: Pixels): Quality {
  const { width: w, height: h, data: d } = img;
  const step = Math.max(1, Math.floor(Math.sqrt((w * h) / 50000)));
  let sum = 0, sumSq = 0, count = 0, edge = 0, edgeCount = 0;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const l = lum(d, (y * w + x) * 4);
      sum += l; sumSq += l * l; count++;
      if (x >= step) { edge += Math.abs(l - lum(d, (y * w + (x - step)) * 4)); edgeCount++; }
      if (y >= step) { edge += Math.abs(l - lum(d, ((y - step) * w + x) * 4)); edgeCount++; }
    }
  }
  const brightness = sum / Math.max(1, count);
  const contrast = Math.sqrt(Math.max(0, sumSq / Math.max(1, count) - brightness * brightness));
  const edgeClarity = edge / Math.max(1, edgeCount);
  const score = Math.round((Math.max(0, 1 - Math.abs(brightness - 136) / 136) * 0.34 + Math.min(1, contrast / 64) * 0.33 + Math.min(1, edgeClarity / 34) * 0.33) * 100);
  const flags: Quality["flags"] = [];
  flags.push(brightness < 76 ? { text: "Image looks underexposed", tone: "warn" } : brightness > 224 ? { text: "Possible glare or overexposure", tone: "warn" } : { text: "Overall light level looks usable", tone: "good" });
  flags.push(contrast < 32 ? { text: "Low contrast · faint writing may be hard to read", tone: "warn" } : { text: "Contrast is within a workable range", tone: "good" });
  flags.push(edgeClarity < 10 ? { text: "Possible blur · check small numbers carefully", tone: "warn" } : { text: "Text edges are visible in this image", tone: "good" });
  flags.push({ text: "Torn or missing paper must be reviewed manually", tone: "warn" });
  return { score, brightness: Math.round(brightness), contrast: Math.round(contrast), edge: Math.round(edgeClarity), flags };
}

export function suggestControls(q: Quality): Controls {
  return { brightness: q.brightness < 100 ? 12 : q.brightness > 205 ? -8 : 2, contrast: q.contrast < 48 ? 136 : 118, sharpness: q.edge < 13 ? 36 : 22, gray: false, invert: false };
}

export function enhance(src: Pixels, c: Controls): Pixels {
  const { width: w, height: h } = src;
  const d = new Uint8ClampedArray(src.data);
  const k = (259 * (c.contrast + 255)) / (255 * (259 - c.contrast));
  const br = c.brightness * 2.1;
  for (let i = 0; i < d.length; i += 4) {
    let r = k * (d[i]! - 128) + 128 + br, g = k * (d[i + 1]! - 128) + 128 + br, b = k * (d[i + 2]! - 128) + 128 + br;
    if (c.gray) { const y = 0.2126 * r + 0.7152 * g + 0.0722 * b; r = g = b = y; }
    if (c.invert) { r = 255 - r; g = 255 - g; b = 255 - b; }
    d[i] = r; d[i + 1] = g; d[i + 2] = b; // Uint8ClampedArray clamps
  }
  if (c.sharpness > 0 && w > 2 && h > 2) {
    const base = new Uint8ClampedArray(d);
    const s = (c.sharpness / 100) * 0.85;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const avg = (base[i - 4 + ch]! + base[i + 4 + ch]! + base[i - w * 4 + ch]! + base[i + w * 4 + ch]!) / 4;
        d[i + ch] = base[i + ch]! + (base[i + ch]! - avg) * s;
      }
    }
  }
  return { width: w, height: h, data: d };
}
