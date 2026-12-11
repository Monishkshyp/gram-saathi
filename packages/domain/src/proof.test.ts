import { describe, expect, it } from "vitest";
import { checkText } from "./proof-text.ts";
import { classOneShares, parseQ, q, qAdd, qEq, qFmt, qSum, runProof, type Member } from "./proof.ts";
import { PROOF_DEMOS } from "./proof-demos.ts";

const demo = (id: string) => runProof(PROOF_DEMOS.find((d) => d.id === id)!.chain);

describe("exact fractions", () => {
  it("1/3 three times is exactly 1", () => expect(qEq(qSum([q(1, 3), q(1, 3), q(1, 3)]), q(1))).toBe(true));
  it("reduces and formats", () => { expect(qFmt(q(6, 8))).toBe("3/4"); expect(qFmt(qAdd(q(1, 12), q(1, 4)))).toBe("1/3"); });
  it("parses shares", () => { expect(qFmt(parseQ("2/8")!)).toBe("1/4"); expect(qFmt(parseQ("0.25")!)).toBe("1/4"); expect(parseQ("1/0")).toBeNull(); expect(parseQ("half")).toBeNull(); });
  it("does not lose precision on tiny shares", () => {
    let s = q(0); for (let i = 0; i < 997; i++) s = qAdd(s, q(1, 997)); expect(qEq(s, q(1))).toBe(true);
  });
});

describe("Class I rules (HSA s.8–10)", () => {
  const m = (id: string, relation: Member["relation"], alive = true, via?: string): Member => ({ id, name: id, relation, alive, via });
  it("widow, sons, daughter and mother take one share each", () => {
    const r = classOneShares([m("w", "widow"), m("s", "son"), m("d", "daughter"), m("mo", "mother")], q(1));
    if ("unsupported" in r) throw new Error();
    expect([...r.shares.values()].map(qFmt)).toEqual(["1/4", "1/4", "1/4", "1/4"]);
  });
  it("two widows share one portion", () => {
    const r = classOneShares([m("w1", "widow"), m("w2", "widow"), m("s", "son")], q(1));
    if ("unsupported" in r) throw new Error();
    expect(qFmt(r.shares.get("w1")!)).toBe("1/4"); expect(qFmt(r.shares.get("s")!)).toBe("1/2");
  });
  it("father and brothers are not Class I; with no Class I heir alive it needs an expert", () => {
    expect("unsupported" in classOneShares([m("f", "father"), m("b", "brother")], q(1))).toBe(true);
  });
  it("shares always add to the estate", () => {
    const r = classOneShares([m("w", "widow"), m("a", "son"), m("b", "son", false), m("c", "grandson", true, "b"), m("d", "granddaughter", true, "b"), m("e", "son's widow", true, "b"), m("f", "daughter")], q(3, 7));
    if ("unsupported" in r) throw new Error();
    expect(qEq(qSum([...r.shares.values()]), q(3, 7))).toBe(true);
  });
});

describe("demo chains", () => {
  it("clean inheritance is consistent", () => { const r = demo("clean"); expect(r.outcome).toBe("consistent"); expect(r.steps[0]!.after).toHaveLength(4); });
  it("daughter left out is inconsistent and says who", () => {
    const r = demo("daughter-left-out"); expect(r.outcome).toBe("inconsistent");
    expect(r.steps[0]!.checks.find((c) => c.rule === "Shares match Class I rules")!.detail).toMatch(/Geeta: left out, rule gives 1\/4/);
  });
  it("predeceased son's branch divides correctly", () => expect(demo("predeceased-son").outcome).toBe("consistent"));
  it("death before 2005 goes to an expert, not a verdict", () => {
    const r = demo("before-2005"); expect(r.outcome).toBe("expert_review");
    expect(r.steps[0]!.checks.some((c) => c.state === "fail")).toBe(false);
  });
  it("selling more than you hold is inconsistent", () => {
    const r = demo("oversold"); expect(r.outcome).toBe("inconsistent"); expect(r.steps[0]!.outcome).toBe("consistent");
    expect(r.steps[1]!.checks.find((c) => c.rule === "Seller held enough")!.detail).toMatch(/held only 1\/4/);
  });
  it("missing or unconfirmed values give insufficient, never a guess", () => {
    const r = demo("unknown"); expect(r.outcome).toBe("insufficient");
    expect(r.steps[0]!.checks.filter((c) => c.state === "missing")).toHaveLength(2);
  });
  it("mutation entered before the death is inconsistent", () => {
    const c = JSON.parse(JSON.stringify(PROOF_DEMOS[0]!.chain)); const e = c.entries[0] as any; e.entryDate = { value: "2011-01-01", confirmed: true };
    expect(runProof(c).outcome).toBe("inconsistent");
  });
  it("every check has Hindi text with no leftover placeholders", () => {
    for (const d of PROOF_DEMOS) for (const s of runProof(d.chain).steps) for (const c of s.checks) {
      const t = checkText(c.code, c.p, "hi", c.items); expect(t.rule + t.detail).not.toMatch(/[{}]|undefined/); expect(t.detail).toMatch(/[\u0900-\u097F]/);
    }
  });
  it("Hindi names who was left out", () => {
    const c = demo("daughter-left-out").steps[0]!.checks.find((x) => x.code === "class1_fail")!;
    expect(checkText(c.code, c.p, "hi", c.items).detail).toMatch(/Geeta: नाम छूटा, नियम से 1\/4/);
  });
  it("never claims proof", () => {
    for (const d of PROOF_DEMOS) expect(JSON.stringify(runProof(d.chain))).not.toMatch(/\bprove[nd]?\b|\blegal(ly)? valid\b/i);
  });
});

describe("the family's own case", () => {
  it("sample case: the typed mutation leaves Sia out, and the check says so", async () => {
    const { sampleCase } = await import("./sample.ts");
    const { caseChain, proofGaps } = await import("./proof-case.ts");
    const c = sampleCase();
    expect(proofGaps(c)).toEqual([]);
    const r = runProof(caseChain(c));
    expect(r.outcome).toBe("inconsistent");
    const s = r.steps[0]!;
    expect(s.before).toEqual([{ name: "Aarav Kumar", share: "1/2" }, { name: "Meera Kumar", share: "1/2" }]);
    expect(s.checks.find((x) => x.code === "class1_fail")!.detail).toMatch(/Meera Kumar: written 1\/4, rule gives 1\/6.*Sia Kumar: left out, rule gives 1\/6/);
  });
  it("fixed mutation is consistent and Meera ends with 1/2 + 1/6 = 2/3", async () => {
    const { sampleCase } = await import("./sample.ts");
    const { caseChain } = await import("./proof-case.ts");
    const c = sampleCase(); c.proof.mutations[0]!.shares = { h1: "1/6", h2: "1/6", h3: "1/6" };
    const r = runProof(caseChain(c)); expect(r.outcome).toBe("consistent");
    expect(r.steps[0]!.after.find((x) => x.name === "Meera Kumar")!.share).toBe("2/3");
  });
  it("nothing counts until a person ticks 'checked against the paper'", async () => {
    const { sampleCase } = await import("./sample.ts");
    const { caseChain } = await import("./proof-case.ts");
    const c = sampleCase(); c.proof.mutations[0]!.checked = false;
    expect(runProof(caseChain(c)).outcome).toBe("insufficient");
  });
  it("unanswered questions give 'information missing', not a guess", async () => {
    const { sampleCase } = await import("./sample.ts");
    const { caseChain } = await import("./proof-case.ts");
    const c = sampleCase(); c.proof.religion = "";
    expect(runProof(caseChain(c)).outcome).toBe("insufficient");
  });
  it("a sale typed after the inheritance is checked against what the seller then held", async () => {
    const { sampleCase } = await import("./sample.ts");
    const { caseChain } = await import("./proof-case.ts");
    const c = sampleCase(); c.proof.mutations[0]!.shares = { h1: "1/6", h2: "1/6", h3: "1/6" };
    c.proof.mutations.push({ id: "s1", kind: "sale", mutationNo: "M-010", eventDate: "2025-06-01", entryDate: "2025-06-20", shares: {}, fromId: "h2", toName: "Buyer", share: "1/4", checked: true });
    const r = runProof(caseChain(c)); expect(r.outcome).toBe("inconsistent");
    expect(r.steps[1]!.checks.find((x) => x.code === "seller_short")!.detail).toMatch(/Rohan Kumar transferred 1\/4 but held only 1\/6/);
  });
});

describe("audit cases (12 Dec)", () => {
  const base = () => JSON.parse(JSON.stringify(PROOF_DEMOS[0]!.chain));
  it("deterministic: the same input gives the identical result", () => {
    const a = JSON.stringify(runProof(base())), b = JSON.stringify(runProof(base()));
    expect(a).toBe(b);
  });
  it("incorrect fractions: shares written add to more than the owner held", () => {
    const c = base(); c.entries[0].recorded = c.entries[0].recorded.map((r: any) => ({ ...r, share: { value: "1/3", confirmed: true } }));
    const r = runProof(c); expect(r.outcome).toBe("inconsistent");
    expect(r.steps[0]!.checks.find((x) => x.code === "not_conserved")!.detail).toMatch(/add up to 4\/3, but Ram Singh held 1/);
  });
  it("the starting record must add to exactly 1", () => {
    const c = base(); c.start = [{ personId: "ram", share: "1/2" }, { personId: "kamla", share: "1/3" }];
    expect(runProof(c).steps[0]!.checks.find((x) => x.code === "start_not_one")!.detail).toMatch(/add up to 5\/6, not 1/);
  });
  it("unsupported property type: ancestral (joint-family) land goes to an expert", () => {
    const c = base(); c.entries[0].property = { value: "ancestral", confirmed: true };
    const r = runProof(c); expect(r.outcome).toBe("expert_review");
    expect(r.steps[0]!.checks.some((x) => x.code === "ancestral" && x.law === "HSA s.6(3)")).toBe(true);
  });
  it("'don't know' about the property type goes to an expert, not a guess", () => {
    const c = base(); c.entries[0].property = { value: "unknown", confirmed: true };
    expect(runProof(c).outcome).toBe("expert_review");
  });
  it("a family member we can't place in the Schedule (e.g. a son's widow typed as 'Other') goes to an expert", () => {
    const c = base(); c.entries[0].family.push({ id: "x", name: "Sunita", relation: "other", alive: true });
    const r = runProof(c); expect(r.outcome).toBe("expert_review");
    expect(r.steps[0]!.checks.find((x) => x.code === "unplaced")!.detail).toMatch(/Sunita/);
  });
  it("Class II relatives (father, brother) get nothing while a Class I heir lives (s.9)", () => {
    const c = base(); c.entries[0].family.push({ id: "f", name: "Father", relation: "father", alive: true }, { id: "b", name: "Brother", relation: "brother", alive: true });
    expect(runProof(c).outcome).toBe("consistent");
  });
  it("missing information: no mutation at all is 'insufficient'", () => {
    const c = base(); c.entries = []; expect(runProof(c).outcome).toBe("insufficient");
  });
  it.todo("area conservation across a partition (NOT IMPLEMENTED: mutations carry no area yet)");
});
