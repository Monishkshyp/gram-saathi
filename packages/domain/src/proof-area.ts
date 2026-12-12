/**
 * Exact land-area units for Haryana / Punjab revenue records, used by the partition checks of the
 * Khewat Proof Engine. Every area is held as an exact fraction of a MARLA (Q), never a float.
 *
 * Conversions and where they were checked (12 Dec 2026):
 *   1 acre (killa) = 8 kanal; 1 kanal = 20 marla; 1 marla = 9 sarsai (sarsahi); 1 marla = 272.25 sq ft
 *     - https://en.wikipedia.org/wiki/Measurement_of_land_in_Punjab
 *         "9 Sarsari = 1 Marla", "20 Marla = 1 Kanal", "8 Kanal = 1 Acre", "1 Killa = 1 Acre = ... 8 Kanal ... 160 Marla",
 *         "1 Marla = 30.25 Sq yard = 272.25 sq feet"
 *     - https://bhumicalculator.com/states/haryana  ("9 Sarsahi make 1 Marla in Haryana", "1 Kanal = 20 Marla",
 *         "1 Marla = 272.25 sq ft", "1 Acre = 8 Kanal = 1 Killa")
 *     - https://web.landeed.com/tools/area-converter/haryana  ("1 kanal = 20 marla · 1 marla = 272.25 sq ft",
 *         "1 acre is 8 kanal, which is 43,560 sq ft")
 *     - https://1acre.in/land-unit-converter/haryana  ("1 Marla = 272.25 sq.ft", "1 Kanal = 5,445 sq.ft")
 *     Cross-check: 8 kanal x 20 marla x 272.25 sq ft = 43,560 sq ft = 1 statute acre.
 *   1 sq ft = 0.09290304 m² exactly: the international foot is exactly 0.3048 m (1959 agreement),
 *     - https://en.wikipedia.org/wiki/Foot_(unit)
 * Not found: a Haryana government page stating these units; the figures above are the widely cited ones.
 * The karam (and so the marla) differed by district in old settlements; these are the standard 66-inch-karam values.
 * Bigha / biswa are NOT supported (their size differs by district).
 *
 * Partition law: Punjab Land Revenue Act, 1887 (as applicable in Haryana), Chapter IX "Partition", ss.110–126
 *     - https://prsindia.org/files/bills_acts/acts_states/haryana/1887/1887HR17.pdf
 *     - https://www.indiacode.nic.in/bitstream/123456789/6934/1/the_punjab_land_revenue_act%2c_1887.pdf
 */

import { parseQ, q, qAdd, qDiv, qMul, qSub, type Q } from "./proof.ts";

// NOTE: proof.ts imports this file too; keep every q() call inside a function (never at module top level).

/** Marla per unit, as [numerator, denominator]. */
const PER: Record<"kanal" | "marla" | "sarsai" | "acre" | "sqft" | "sqm", [bigint, bigint]> = {
  acre: [160n, 1n],
  kanal: [20n, 1n],
  marla: [1n, 1n],
  sarsai: [1n, 9n],
  sqft: [4n, 1089n], // 1 marla = 272.25 = 1089/4 sq ft
  sqm: [4n * 100_000_000n, 1089n * 9_290_304n], // 1 m² = 1/0.09290304 sq ft
};
export type AreaUnit = keyof typeof PER;
const per = (u: AreaUnit) => q(PER[u][0], PER[u][1]);

const WORDS: Record<string, AreaUnit> = {
  k: "kanal", kanal: "kanal", kanals: "kanal", "कनाल": "kanal",
  m: "marla", marla: "marla", marlas: "marla", "मरला": "marla",
  s: "sarsai", sarsai: "sarsai", sarsais: "sarsai", sarsahi: "sarsai", sarsahis: "sarsai", "सरसाई": "sarsai", "सरसाही": "sarsai",
  acre: "acre", acres: "acre", killa: "acre", killas: "acre", kila: "acre", "एकड़": "acre", "किला": "acre", "किल्ला": "acre",
  sqft: "sqft", sqm: "sqm",
};

const WORD = new Map(Object.entries(WORDS).map(([w, u]) => [w.normalize("NFC"), u] as const));

/** Convert an exact amount in a unit to marla. */
export const toMarla = (amount: Q, unit: AreaUnit): Q => qMul(amount, per(unit));
/** Convert exact marla to a unit. */
export const fromMarla = (marla: Q, unit: AreaUnit): Q => qDiv(marla, per(unit));

/**
 * "4K-10M", "4 kanal 10 marla", "8 kanal", "1 acre", "10 marla 3 sarsai", "1 killa", "272.25 sq ft", "25.29 m2"
 * → exact area in marla. Returns null for anything it cannot read for certain: a bare number ("4-10"),
 * an unknown unit (bigha), a unit given twice, metric mixed with kanal/marla, a negative or empty value.
 */
export function parseArea(s: string | null | undefined): Q | null {
  if (s == null) return null;
  let t = s.normalize("NFC").trim().toLowerCase();
  if (!t) return null;
  t = t
    .replace(/m²|m\^2|\bm2\b|\bsq\.?\s*m(?:etres?|eters?|trs?)?\b\.?|\bsquare\s+(?:metres?|meters?)\b/g, " sqm ")
    .replace(/\bsq\.?\s*f(?:ee)?t\b\.?|\bsquare\s+f(?:ee|oo)t\b|\bsqft\b/g, " sqft ")
    .replace(/\s+/g, " ").trim();
  const tok = /(\d+(?:\.\d+)?)\s*([\p{L}\p{M}]+)\.?/uy;
  const sep = /\s*(?:[-,+&]|\band\b)?\s*/uy;
  const seen = new Set<AreaUnit>();
  let total: Q | null = null;
  let i = 0;
  while (i < t.length) {
    if (total) { sep.lastIndex = i; const m = sep.exec(t); if (m) i = sep.lastIndex; if (i >= t.length) return null; }
    tok.lastIndex = i;
    const m = tok.exec(t);
    if (!m) return null;
    i = tok.lastIndex;
    const unit = WORD.get(m[2]!);
    const amount = parseQ(m[1]!);
    if (!unit || !amount || seen.has(unit)) return null;
    seen.add(unit);
    total = qAdd(total ?? q(0), toMarla(amount, unit));
  }
  if (!total) return null;
  if ((seen.has("sqft") || seen.has("sqm")) && seen.size > 1) return null;
  return total;
}

const floorQ = (a: Q): bigint => (a.n >= 0n ? a.n / a.d : -((-a.n + a.d - 1n) / a.d));

/** Exact marla → "4K-10M"; a remainder smaller than a marla is shown in sarsai: "2K-13M-3S", "0K-1M-1 1/2S". */
export function fmtArea(marla: Q): string {
  if (marla.n < 0n) return "-" + fmtArea(q(-marla.n, marla.d));
  const k = floorQ(qDiv(marla, q(20)));
  const restM = qSub(marla, q(k * 20n));
  const m = floorQ(restM);
  const s = qMul(qSub(restM, q(m)), q(9));
  const base = `${k}K-${m}M`;
  if (s.n === 0n) return base;
  const whole = floorQ(s), frac = qSub(s, q(whole));
  const sTxt = frac.n === 0n ? String(whole) : whole === 0n ? `${frac.n}/${frac.d}` : `${whole} ${frac.n}/${frac.d}`;
  return `${base}-${sTxt}S`;
}

/** Exact square metres for an area in marla (1 marla = 272.25 sq ft, 1 sq ft = 0.09290304 m²). */
export const marlaToSqm = (marla: Q): Q => fromMarla(marla, "sqm");
export const marlaToSqft = (marla: Q): Q => fromMarla(marla, "sqft");
