import { nameSimilarity } from "./text.ts";
import type { CaseState, Heir } from "./types.ts";

/** Tiny exact fraction so shares add up without rounding. */
export type Frac = { n: number; d: number };
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
export const frac = (n: number, d: number): Frac => {
  const g = gcd(n, d) || 1;
  return { n: n / g, d: d / g };
};
export const mul = (a: Frac, b: Frac) => frac(a.n * b.n, a.d * b.d);
export const add = (a: Frac, b: Frac) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const fmt = (f: Frac) => (f.n === 0 ? "0" : f.d === 1 ? String(f.n) : `${f.n}/${f.d}`);

const CLASS1_DIRECT = ["spouse", "wife", "husband", "mother", "son", "daughter"];
const CHILD = ["son", "daughter"];
const GRANDCHILD = ["grandson", "granddaughter"];

export type ShareLine = { heirId: string; name: string; fromDeceased: Frac; total: Frac };
export type ShareIllustration = {
  deceasedShare: Frac;
  lines: ShareLine[];
  basis: string;
  caveat: string;
};

/** Deceased owner's share of the parcel, read from the owner field ("Name — 1/2"). Defaults to whole. */
export function deceasedShareOf(c: CaseState): Frac {
  const parts = c.record.owner.value.split(/[;\n]/);
  for (const p of parts) {
    const name = p.replace(/[—–-]\s*\d+\s*\/\s*\d+.*$/, "").trim();
    if (c.deceasedName && nameSimilarity(name, c.deceasedName) >= 0.85) {
      const m = p.match(/(\d+)\s*\/\s*(\d+)/);
      if (m) return frac(Number(m[1]), Number(m[2]));
    }
  }
  return frac(1, 1);
}

function ownShareOf(c: CaseState, h: Heir): Frac {
  for (const p of c.record.owner.value.split(/[;\n]/)) {
    const name = p.replace(/[—–-]\s*\d+\s*\/\s*\d+.*$/, "").trim();
    if (nameSimilarity(name, h.name) >= 0.85) {
      const m = p.match(/(\d+)\s*\/\s*(\d+)/);
      if (m) return frac(Number(m[1]), Number(m[2]));
    }
  }
  return frac(0, 1);
}

/**
 * ILLUSTRATION ONLY: equal division among Class I heirs as in the Hindu Succession Act, 1956
 * (spouse, mother, each child; a predeceased child's branch passes to that child's children).
 * Never a legal determination — personal law, state tenancy law and wills can change everything.
 */
export function illustrateShares(c: CaseState): ShareIllustration | null {
  if (!c.ownerDeceased || !c.deceasedName) return null;
  const rel = (h: Heir) => h.relation.toLowerCase();
  const branches: { heirs: Heir[] }[] = [];
  for (const h of c.heirs) {
    if (!CLASS1_DIRECT.includes(rel(h))) continue;
    if (h.alive) branches.push({ heirs: [h] });
    else if (CHILD.includes(rel(h))) {
      const kids = c.heirs.filter((g) => g.alive && GRANDCHILD.includes(rel(g)) && g.parentId === h.id);
      if (kids.length) branches.push({ heirs: kids });
    }
  }
  const ds = deceasedShareOf(c);
  const lines: ShareLine[] = [];
  branches.forEach((b) => {
    const each = mul(ds, frac(1, branches.length * b.heirs.length));
    b.heirs.forEach((h) => lines.push({ heirId: h.id, name: h.name, fromDeceased: each, total: add(ownShareOf(c, h), each) }));
  });
  return {
    deceasedShare: ds,
    lines,
    basis: "Equal division among Class I heirs (Hindu Succession Act, 1956, as amended 2005)",
    caveat: "Illustration only. Muslim, Christian and Parsi personal law, state agricultural-land rules and any will can give different shares. Only the revenue office or a court decides.",
  };
}