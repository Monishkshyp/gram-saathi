import { describe, expect, it } from "vitest";
import { emptyCase } from "./defaults.ts";
import { planMoney } from "./money.ts";
import { valueLand } from "./value.ts";
import { illustrateShares, frac, fmt, deceasedShareOf } from "./shares.ts";
import { toHectares } from "./issues.ts";
import type { CaseState, Heir } from "./types.ts";

// GOLDEN TESTS: every expected number below was worked out by hand (arithmetic shown in comments), NOT copied from program output.

const heir = (id: string, name: string, relation: string, alive = true, parentId?: string): Heir => ({ id, name, relation, alive, away: false, ...(parentId ? { parentId } : {}) } as Heir);
const withOwner = (owner: string, deceased: string, heirs: Heir[]): CaseState => {
  const c = emptyCase(); c.ownerDeceased = true; c.deceasedName = deceased; c.record.owner = { value: owner, source: "self" }; c.heirs = heirs; return c;
};

describe("area conversion", () => {
  it("1 ha=1 ha; 1 acre=0.404686 ha; 10,000 sq m = 1 ha", () => {
    expect(toHectares("1", "hectare")).toBe(1); expect(toHectares("1", "acre")).toBeCloseTo(0.404686, 6); expect(toHectares("10000", "sq m")).toBeCloseTo(1, 9);
  });
  it("unknown or missing units do not guess", () => { expect(toHectares("", "acre")).toBeNull(); expect(toHectares("5", "bigha")).toBeNull(); });
});

describe("land valuation", () => {
  const mk = (area: string, unit: string, vUnit: "acre" | "hectare" | "sq m", circle: number, prices: number[]) => {
    const c = emptyCase(); c.record.area = { value: area, source: "self" }; c.record.unit = { value: unit, source: "self" };
    c.value = { circleRatePerUnit: circle, unit: vUnit, comparables: prices.map((p, i) => ({ id: String(i), place: "x", pricePerUnit: p, date: "2026-01-01" })) }; return c;
  };
  it("2 ha at a circle rate of ₹5,00,000/ha = ₹10,00,000 (2 x 500000)", () => { const v = valueLand(mk("2", "hectare", "hectare", 500000, [])); expect(v.areaInUnit).toBe(2); expect(v.reference).toBe(1000000); });
  it("5 acres valued per acre: reference = 5 x 200000 = ₹10,00,000 EXACTLY (an acre-to-acre round trip must not drift)", () => { const v = valueLand(mk("5", "acre", "acre", 200000, [])); expect(Math.round(v.reference!)).toBe(1000000); expect(v.areaInUnit!).toBeCloseTo(5, 9); });
  it("1 ha expressed in acres = 2.47105 acres; in sq m = 10,000", () => { expect(valueLand(mk("1", "hectare", "acre", 0, [])).areaInUnit!).toBeCloseTo(2.47105, 5); expect(valueLand(mk("1", "hectare", "sq m", 0, [])).areaInUnit!).toBeCloseTo(10000, 6); });
  it("market range from 3 comparables [90k,100k,130k] x 2 ha: low 180000, mid (median 100000) 200000, high 260000; confidence low", () => {
    const m = valueLand(mk("2", "hectare", "hectare", 0, [90000, 100000, 130000])).market; expect(m).toMatchObject({ available: true, low: 180000, mid: 200000, high: 260000, confidence: "low", count: 3 });
  });
  it("even count median: [80k,100k,120k,140k] -> median 110k; five comparables -> medium confidence", () => {
    expect((valueLand(mk("1", "hectare", "hectare", 0, [80000, 100000, 120000, 140000])).market as any).mid).toBe(110000);
    expect((valueLand(mk("1", "hectare", "hectare", 0, [1, 2, 3, 4, 5].map((x) => x * 1000))).market as any).confidence).toBe("medium");
  });
  it("refuses an estimate with fewer than 3 comparables or without an area; ignores non-positive prices", () => {
    expect(valueLand(mk("2", "hectare", "hectare", 0, [100, 200])).market.available).toBe(false);
    expect(valueLand(mk("2", "hectare", "hectare", 0, [100, 200, 0, -5])).market.available).toBe(false);
    expect(valueLand(mk("", "hectare", "hectare", 0, [1, 2, 3])).market.available).toBe(false);
  });
});

describe("ownership shares (Hindu Succession Act, equal Class I division — illustration)", () => {
  it("owner of the whole: spouse + 2 sons + 1 daughter -> 4 equal parts of 1/4", () => {
    const c = withOwner("Ram Lal", "Ram Lal", [heir("w", "Sita Devi", "wife"), heir("s1", "Mohan", "son"), heir("s2", "Sohan", "son"), heir("d", "Radha", "daughter")]);
    const r = illustrateShares(c)!; expect(fmt(r.deceasedShare)).toBe("1"); expect(r.lines.map((l) => fmt(l.total))).toEqual(["1/4", "1/4", "1/4", "1/4"]);
  });
  it("owner of 1/2 with 3 heirs -> 1/2 x 1/3 = 1/6 each; heirs' totals add up to 1/2", () => {
    const c = withOwner("Ram Lal — 1/2; Shyam — 1/2", "Ram Lal", [heir("w", "Sita Devi", "wife"), heir("s1", "Mohan", "son"), heir("d", "Radha", "daughter")]);
    const r = illustrateShares(c)!; expect(fmt(r.deceasedShare)).toBe("1/2"); expect(r.lines.map((l) => fmt(l.fromDeceased))).toEqual(["1/6", "1/6", "1/6"]);
    const sum = r.lines.map((l) => l.fromDeceased).reduce((a, b) => frac(a.n * b.d + b.n * a.d, a.d * b.d), frac(0, 1)); expect(fmt(sum)).toBe("1/2");
  });
  it("predeceased son's two children share his branch: spouse 1/3, living son 1/3, grandchildren 1/6 each (whole parcel)", () => {
    const c = withOwner("Ram Lal", "Ram Lal", [heir("w", "Sita Devi", "wife"), heir("s1", "Mohan", "son"), heir("s2", "Sohan", "son", false), heir("g1", "Gita", "granddaughter", true, "s2"), heir("g2", "Geet", "grandson", true, "s2")]);
    const r = illustrateShares(c)!; const by = Object.fromEntries(r.lines.map((l) => [l.name, fmt(l.total)]));
    expect(by).toEqual({ "Sita Devi": "1/3", Mohan: "1/3", Gita: "1/6", Geet: "1/6" });
  });
  it("heir who already owns part adds the new share: widow already holds 1/4 and inherits 1/4 of the other half? (record: Ram 1/2, Sita 1/4, Shyam 1/4; heirs Sita + 1 son)", () => {
    const c = withOwner("Ram Lal — 1/2; Sita Devi — 1/4; Shyam — 1/4", "Ram Lal", [heir("w", "Sita Devi", "wife"), heir("s1", "Mohan", "son")]);
    const r = illustrateShares(c)!; const sita = r.lines.find((l) => l.name === "Sita Devi")!; expect(fmt(sita.fromDeceased)).toBe("1/4"); expect(fmt(sita.total)).toBe("1/2"); // 1/4 own + (1/2 x 1/2) = 1/2
    expect(fmt(r.lines.find((l) => l.name === "Mohan")!.total)).toBe("1/4");
  });
  it("no illustration unless the owner is recorded as deceased; non-Class-I relatives (brother) get nothing", () => {
    const c = withOwner("Ram Lal", "Ram Lal", [heir("w", "Sita Devi", "wife"), heir("b", "Shyam", "brother")]); expect(illustrateShares(c)!.lines.map((l) => l.name)).toEqual(["Sita Devi"]);
    c.ownerDeceased = false; expect(illustrateShares(c)).toBeNull();
  });
  it("deceased share defaults to whole when the owner text has no fraction", () => { expect(fmt(deceasedShareOf(withOwner("Ram Lal", "Ram Lal", [])))).toBe("1"); });
});

describe("construction funding plan (worked example)", () => {
  // stages: month1 ₹60,000; month3 ₹90,000; month5 ₹50,000 => cost ₹2,00,000.  Assistance ₹1,20,000 => instalments ₹40,000 in months 1,3,5.
  // MGNREGA 90 days x ₹300 = ₹27,000 spread over months 1..5 = ₹5,400/month.  Toilet ₹12,000 in the last month. Savings ₹10,000 in month 1. Bridge 12% a year.
  const c = emptyCase(); c.money = { stages: [{ label: "a", spend: 60000, month: 1 }, { label: "b", spend: 90000, month: 3 }, { label: "c", spend: 50000, month: 5 }], instalmentMonths: [1, 3, 5], savings: 10000, otherSupport: 0, mgnregaDays: 90, mgnregaWage: 300, toiletSupport: true, bridgeRatePct: 12 };
  const p = planMoney(c, 120000);
  it("totals: cost 200000; support 120000+27000+12000+10000 = 169000; gap 31000", () => { expect(p.totalCost).toBe(200000); expect(p.mgnrega).toBe(27000); expect(p.toilet).toBe(12000); expect(p.totalSupport).toBe(169000); expect(p.gap).toBe(31000); });
  it("month balances: -4600, 800, -43800, -38400, -31000", () => { expect(p.timeline.map((t) => t.balance)).toEqual([-4600, 800, -43800, -38400, -31000]); });
  it("peak shortfall 43800 in month 3; bridge interest = 43800 x 12% x 3/12 = ₹1,314", () => { expect(p.peakShortfall).toBe(43800); expect(p.peakMonth).toBe(3); expect(p.bridgeInterest).toBeCloseTo(1314, 6); });
  it("no gap when support exceeds cost; never negative", () => { const d = emptyCase(); d.money = { ...c.money, savings: 500000 }; expect(planMoney(d, 120000).gap).toBe(0); });
  it("negative spend or negative MGNREGA days cannot create money", () => { const d = emptyCase(); d.money = { ...c.money, mgnregaDays: -10, stages: [{ label: "x", spend: -5000, month: 1 }] }; const q = planMoney(d, 120000); expect(q.totalCost).toBe(0); expect(q.mgnrega).toBe(0); });
});
