import { describe, expect, it } from "vitest";
import { emptyCase as defaultCase } from "./defaults.ts";
import { screenPmayG, pmayAssistance } from "./pmay.ts";
import { HILL_NE_STATES, PMAY_FACTS, assistanceFor, isHillOrNeState } from "./pmay-facts.ts";
import { planMoney } from "./money.ts";
import type { CaseState, StateCode } from "./types.ts";

// Expected values below are written from the OFFICIAL texts (PIB 9 Aug 2024 / Ministry reply 3 Dec 2024), not copied from code output.
const ALL: StateCode[] = ["AN","AP","AR","AS","BR","CH","CG","GA","GJ","HR","HP","JK","JH","KA","KL","LA","LD","MP","MH","MN","ML","MZ","NL","DL","OD","PY","PB","RJ","SK","TN","TG","DD","TR","UK","UP","WB"];
const base = (over: Partial<CaseState["pmay"]> = {}, house: Partial<CaseState["housing"]> = {}, st: StateCode = "HR"): CaseState => {
  const c = defaultCase(); c.jurisdiction = st;
  c.housing = { ...c.housing, currentHouse: "kutcha", rooms: 2, ...house }; c.pmay = { ...c.pmay, onAwaasList: "yes", ...over }; return c;
};

describe("assistance by state (PIB 9 Aug 2024: NE states + HP, UK, J&K, Ladakh get ₹1.30 lakh; others ₹1.20 lakh)", () => {
  const hill = ["AR", "AS", "MN", "ML", "MZ", "NL", "SK", "TR", "HP", "UK", "JK", "LA"];
  it("exactly the 12 official states are hill/NE", () => {
    expect([...HILL_NE_STATES].sort()).toEqual([...hill].sort());
    for (const s of ALL) expect(isHillOrNeState(s), s).toBe(hill.includes(s));
  });
  it("amounts", () => {
    for (const s of ALL) expect(assistanceFor(s), s).toBe(hill.includes(s) ? 130000 : 120000);
    expect(pmayAssistance(base({}, {}, "HR"))).toBe(120000);
    expect(pmayAssistance(base({}, {}, "UK"))).toBe(130000);
    expect(screenPmayG(base({}, {}, "AS")).assistance).toBe(130000);
    expect(screenPmayG(base({}, {}, "MH")).hillRate).toBe(false);
  });
  it("a manual 'hilly' flag in old saved cases cannot change the money", () => {
    const c = base({}, { hilly: true } as never, "HR"); expect(screenPmayG(c).assistance).toBe(120000);
  });
});

describe("exclusion rules and their boundaries (Ministry reply 3 Dec 2024)", () => {
  const status = (o: Partial<CaseState["pmay"]>, h: Partial<CaseState["housing"]> = {}) => screenPmayG(base(o, h)).status;
  it("clean household is likely eligible", () => expect(status({})).toBe("likely"));
  it("KCC: ₹49,999 ok, ₹50,000 excluded", () => { expect(status({ kccLimit: 49999 })).toBe("likely"); expect(status({ kccLimit: 50000 })).toBe("excluded"); });
  it("income: ₹15,000 ok, ₹15,001 excluded", () => { expect(status({ highestMonthlyIncome: 15000 })).toBe("likely"); expect(status({ highestMonthlyIncome: 15001 })).toBe("excluded"); });
  it("irrigated land: below 2.5 acres allowed, at or above excluded", () => { expect(status({ irrigatedAcres: 2.49 })).toBe("likely"); expect(status({ irrigatedAcres: 2.5 })).toBe("excluded"); expect(status({ irrigatedAcres: 2.51 })).toBe("excluded"); });
  it("rooms: 2 ok, 3 excluded; houseless ignores rooms; pucca excluded", () => {
    expect(status({}, { rooms: 2 })).toBe("likely"); expect(status({}, { rooms: 3 })).toBe("excluded");
    expect(status({}, { currentHouse: "houseless", rooms: 5 })).toBe("likely"); expect(status({}, { currentHouse: "pucca", rooms: 1 })).toBe("excluded");
  });
  it.each([["govtEmployee"], ["registeredEnterprise"], ["taxPayer"], ["motorVehicle"], ["mechanisedFarmEquip"]])("%s excludes", (k) => expect(status({ [k]: true } as never)).toBe("excluded"));
  it("refrigerator and landline ownership no longer exclude", () => {
    expect(status({ refrigerator: true, landline: true })).toBe("likely");
  });
  it("unirrigated land: below 5 acres allowed; at and above 5 excluded", () => {
    expect(status({ unirrigatedAcres: 4.99 })).toBe("likely");
    expect(status({ unirrigatedAcres: 5 })).toBe("excluded");
    expect(status({ unirrigatedAcres: 12 })).toBe("excluded");
  });
  it("excluded household gets ₹0; semi-pucca is unknown, not excluded", () => {
    expect(screenPmayG(base({ kccLimit: 60000 })).assistance).toBe(0); expect(status({}, { currentHouse: "semi-pucca" })).toBe("unknown");
  });
  it("old saved cases without refrigerator/landline fields still screen", () => { const c = base(); delete (c.pmay as any).refrigerator; delete (c.pmay as any).landline; expect(screenPmayG(c).status).toBe("likely"); });
});

describe("fact table integrity", () => {
  it("every fact has an https official source; unconfirmed/not-found entries are never presented as official", () => {
    for (const f of PMAY_FACTS) { expect(f.sourceUrl).toMatch(/^https:\/\//); expect(["official", "unconfirmed", "not-found"]).toContain(f.status); }
    expect(PMAY_FACTS.filter((f) => f.status === "official").every((f) => /pib\.gov\.in/.test(f.sourceUrl))).toBe(true);
    expect(PMAY_FACTS.find((f) => f.id === "instalments.count")!.status).toBe("not-found");
  });
});

describe("money plan with the assistance (illustrative thirds)", () => {
  it("instalment = assistance / 3, and equals 40,000 for plain / 43,333.33 for hill", () => {
    const c = base(); expect(planMoney(c, 120000).instalment).toBe(40000); expect(planMoney(c, 130000).instalment).toBeCloseTo(43333.33, 2);
  });
});
