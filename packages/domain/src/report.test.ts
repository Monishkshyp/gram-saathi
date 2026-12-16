import { describe, expect, it } from "vitest";
import { calculationReport } from "./report.ts";
import { sampleCase } from "./sample.ts";
import { planMoney } from "./money.ts";
import { screenPmayG } from "./pmay.ts";
import { valueLand } from "./value.ts";
import { illustrateShares, shareBasis } from "./shares.ts";
import { emptyCase } from "./defaults.ts";

// The web screens call these primitives directly; Sahayak receives calculationReport(). They must agree to the rupee.
describe("calculationReport equals the functions the screens use", () => {
  const c = sampleCase();
  c.jurisdiction = "HR"; c.record.owner = { ...c.record.owner, source: "confirmed" };
  c.proof.shareCheck = { hsa: "yes", mother: "no", family: "no", basis: shareBasis(c) };
  c.money.stages = [{ label: "a", spend: 123456, month: 1 }, { label: "b", spend: 234567, month: 3 }, { label: "c", spend: 50000, month: 4 }];
  c.value.circleRatePerUnit = 750000;
  const rep = calculationReport(c, ["shares", "money", "value", "pmay"]);

  it("money", () => {
    const m = planMoney(c, screenPmayG(c).assistance);
    expect(rep.money).toMatchObject({ available: true, totalCostInr: Math.round(m.totalCost), gapInr: Math.round(m.gap), peakShortfallInr: Math.round(m.peakShortfall), peakMonth: m.peakMonth, bridgeInterestInr: Math.round(m.bridgeInterest) });
  });
  it("value", () => {
    const v = valueLand(c);
    expect(rep.value).toMatchObject({ available: true, governmentReferenceValueInr: v.reference === null ? null : Math.round(v.reference) });
  });
  it("shares", () => {
    const s = illustrateShares(c)!; if (s.status !== "illustration") throw new Error("expected an example");
    expect(rep.shares).toMatchObject({ available: true, kind: "conditional-illustration", deceasedShare: s.interest, label: "Conditional illustration — not a verified entitlement or mutation order" });
    expect((rep.shares as any).lines.map((l: any) => [l.ofDeceasedShare, l.ofWholeKhewat])).toEqual(s.lines.map((l) => [l.ofInterest, l.ofHolding]));
  });
  it("pmay", () => {
    const p = screenPmayG(c);
    expect(rep.pmay).toMatchObject({ status: p.status, assistanceInr: p.assistance, exclusionsFound: p.exclusions, hillOrNorthEastRate: p.hillRate });
  });
  it("figures list contains every reported rupee amount and fraction (what the grounding check trusts)", () => {
    const m = rep.money as any;
    for (const v of [m.totalCostInr, m.gapInr, m.peakShortfallInr]) expect(rep.figures).toContain(`Rs ${v}`);
    for (const l of (rep.shares as any).lines) expect(rep.figures).toContain(l.ofWholeKhewat);
  });
  it("an empty case reports unavailable, never zeros that look like answers", () => {
    const r = calculationReport(emptyCase(), ["shares", "money", "value"]);
    expect(r.money).toMatchObject({ available: false }); expect(r.shares).toMatchObject({ available: false }); expect(r.value).toMatchObject({ available: false }); expect(r.figures).toEqual([]);
  });
});
