import { describe, expect, it } from "vitest";
import { classIIllustration, type InheritanceFacts } from "./hsa-illustration.ts";
import { q, qAdd, qFmt } from "./proof.ts";

const base = (over: Partial<InheritanceFacts> = {}): InheritanceFacts => ({
  hsaApplies: "yes", diedOnOrAfter2005: "yes", deceasedSex: "male", will: "none", property: "separate", interest: q(1),
  family: [{ name: "Meera", relation: "Spouse" }, { name: "Kamla", relation: "Mother" }, { name: "Raju", relation: "Son" }, { name: "Sita", relation: "Daughter" }],
  motherAlive: "listed", complications: "no", ...over,
});

describe("conditional Class I illustration (HSA ss. 8-10)", () => {
  it("wife, mother, son, daughter: four equal shares that add up exactly to the deceased's interest", () => {
    const r = classIIllustration(base(), "HR");
    expect(r.status).toBe("illustration");
    if (r.status !== "illustration") return;
    expect(r.lines.map(l => qFmt(l.ofInterest))).toEqual(["1/4", "1/4", "1/4", "1/4"]);
    expect(qFmt(r.lines.map(l => l.ofHolding).reduce(qAdd, q(0)))).toBe("1");
  });
  it("only the deceased's part of a joint holding is divided: 1/4 of a 1/2 interest is 1/8 of the whole, not 1/4", () => {
    const r = classIIllustration(base({ interest: q(1, 2) }), "HR");
    if (r.status !== "illustration") throw new Error("expected illustration");
    expect(r.lines.every(l => qFmt(l.ofInterest) === "1/4" && qFmt(l.ofHolding) === "1/8")).toBe(true);
    expect(qFmt(r.lines.map(l => l.ofHolding).reduce(qAdd, q(0)))).toBe("1/2");
  });
  it("daughters take the same share as sons (marriage or residence is not an input at all)", () => {
    const r = classIIllustration(base({ family: [{ name: "A", relation: "Son" }, { name: "B", relation: "Daughter" }, { name: "C", relation: "Daughter" }], motherAlive: "no" }), "HR");
    if (r.status !== "illustration") throw new Error("expected illustration");
    expect(new Set(r.lines.map(l => qFmt(l.ofInterest)))).toEqual(new Set(["1/3"]));
  });
  it("a mother not in the list but reported alive gets her share", () => {
    const r = classIIllustration(base({ family: [{ name: "Raju", relation: "Son" }], motherAlive: "yes" }), "HR");
    if (r.status !== "illustration") throw new Error("expected illustration");
    expect(r.lines.map(l => [l.relation, qFmt(l.ofInterest)])).toEqual([["Son", "1/2"], ["Mother", "1/2"]]);
  });
  const reasons = (f: Partial<InheritanceFacts>, j = "HR") => { const r = classIIllustration(base(f), j); return r.status === "unavailable" ? r.reasons : []; };
  it.each([
    [{ hsaApplies: "unsure" }, "hsa-unknown", "unknown"], [{ hsaApplies: "no" }, "hsa-not-applicable", "coverage"],
    [{ will: "unsure" }, "will-unknown", "unknown"], [{ will: "exists" }, "will", "coverage"], [{ will: "disputed" }, "will", "coverage"],
    [{ deceasedSex: "female" }, "female", "coverage"], [{ property: "ancestral" }, "coparcenary", "coverage"], [{ property: "unsure" }, "property-unknown", "unknown"],
    [{ interest: null }, "interest-unknown", "unknown"], [{ complications: "yes" }, "complex-family", "coverage"], [{ complications: "unsure" }, "family-unsure", "unknown"],
    [{ diedOnOrAfter2005: "no" }, "before-2005", "coverage"], [{ motherAlive: "unsure", family: [{ name: "R", relation: "Son" }] }, "mother-unknown", "unknown"],
    [{ family: [{ name: "A", relation: "Spouse" }, { name: "B", relation: "Spouse" }] }, "several-spouses", "coverage"],
    [{ family: [{ name: "A", relation: "Grandson" }] }, "branch", "coverage"], [{ family: [{ name: "A", relation: "Brother" }], motherAlive: "no" }, "no-class1", "coverage"],
  ] as const)("no number when %o (%s, %s)", (f, code, kind) => {
    expect(reasons(f as Partial<InheritanceFacts>)).toContainEqual({ code, kind });
  });
  it("other states are not covered", () => { expect(reasons({}, "UP")).toContainEqual({ code: "jurisdiction", kind: "coverage" }); });
});
