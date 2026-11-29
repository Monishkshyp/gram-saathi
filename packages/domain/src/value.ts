import { HECTARES_PER_ACRE, toHectares } from "./issues.ts";
import type { CaseState } from "./types.ts";

const PER_HA: Record<CaseState["value"]["unit"], number> = { hectare: 1, acre: 1 / HECTARES_PER_ACRE, "sq m": 10000 };

export type Valuation = {
  areaInUnit: number | null;
  reference: number | null;
  market:
    | { available: true; low: number; mid: number; high: number; confidence: "low" | "medium"; count: number }
    | { available: false; reason: string; count: number };
};

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
};

/** Government reference value and market range are kept separate. Never a certified valuation. */
export function valueLand(c: CaseState): Valuation {
  const ha = toHectares(c.record.area.value, c.record.unit.value);
  const areaInUnit = ha === null ? null : ha * PER_HA[c.value.unit];
  const reference = areaInUnit !== null && c.value.circleRatePerUnit > 0 ? areaInUnit * c.value.circleRatePerUnit : null;
  const prices = c.value.comparables.map((x) => x.pricePerUnit).filter((x) => x > 0);
  if (areaInUnit === null) return { areaInUnit, reference, market: { available: false, reason: "Area missing on the record", count: prices.length } };
  if (prices.length < 3)
    return {
      areaInUnit,
      reference,
      market: { available: false, reason: `Market estimate unavailable — needs at least 3 recent comparable sales (have ${prices.length}).`, count: prices.length },
    };
  return {
    areaInUnit,
    reference,
    market: {
      available: true,
      low: Math.min(...prices) * areaInUnit,
      mid: median(prices) * areaInUnit,
      high: Math.max(...prices) * areaInUnit,
      confidence: prices.length >= 5 ? "medium" : "low",
      count: prices.length,
    },
  };
}