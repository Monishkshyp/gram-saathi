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
});

describe("partition: area conservation (PLRA 1887 Ch. IX, Haryana units)", () => {
  const chainOf = (id: string) => JSON.parse(JSON.stringify(PROOF_DEMOS.find((d) => d.id === id)!.chain));
  const codes = (r: ReturnType<typeof runProof>, i = 0) => r.steps[i]!.checks.map((c) => `${c.code}:${c.state}`);
  it("two brothers, 4K-0M each of an 8K-0M khewat: consistent, with notional before and parcels after", () => {
    const r = demo("partition-ok"); expect(r.outcome).toBe("consistent");
    const s = r.steps[0]!;
    expect(codes(r)).toEqual(expect.arrayContaining(["entry_after:ok", "partition_owners_ok:ok", "undivided:ok", "area_conserved:ok", "area_matches_share:ok", "total_ok:ok"]));
    expect(s.areaBefore).toEqual([{ name: "Jagdish", area: "4K-0M" }, { name: "Ramesh", area: "4K-0M" }]);
    expect(s.areaAfter).toEqual([{ name: "Jagdish", area: "4K-0M" }, { name: "Ramesh", area: "4K-0M" }]);
    expect(s.checks.find((c) => c.code === "undivided")!.detail).toMatch(/fraction of the whole khewat \(8K-0M\).*notional.*Only the partition creates separate parcels/);
  });
  it("parcels adding to more than the khewat: inconsistent, both numbers in K-M", () => {
    const r = demo("partition-mismatch"); expect(r.outcome).toBe("inconsistent");
    expect(r.steps[0]!.checks.find((c) => c.code === "area_not_conserved")!.detail).toMatch(/add up to 8K-10M, but the khewat's recorded area is 8K-0M \(difference 0K-10M\)/);
  });
  it("parcels adding to less is also inconsistent", () => {
    const c = chainOf("partition-ok"); c.entries[0].parcels[1].area = { value: "3K-15M", confirmed: true };
    expect(runProof(c).steps[0]!.checks.find((x) => x.code === "area_not_conserved")!.detail).toMatch(/7K-15M.*8K-0M.*0K-5M/);
  });
  it("one parcel unread: insufficient, never a guess", () => {
    const r = demo("partition-missing"); expect(r.outcome).toBe("insufficient");
    expect(r.steps[0]!.checks.filter((c) => c.state === "missing").map((c) => c.detail)).toEqual([expect.stringMatching(/Parcel area for Ramesh: not filled in/)]);
    expect(codes(r)).not.toContain("area_conserved:ok"); expect(codes(r).some((x) => x.startsWith("area_not_conserved"))).toBe(false);
  });
  it("unconfirmed or absent khewat total area: insufficient", () => {
    const c = chainOf("partition-ok"); c.area = { value: "8K-0M", confirmed: false }; expect(runProof(c).outcome).toBe("insufficient");
    delete c.area; const r = runProof(c); expect(r.outcome).toBe("insufficient");
    expect(r.steps[0]!.checks.find((x) => x.code === "missing")!.detail).toMatch(/Total recorded area of the khewat/);
  });
  it("an area that is not a land measure fails 'not an area'", () => {
    const c = chainOf("partition-ok"); c.entries[0].parcels[0].area = { value: "4 bigha", confirmed: true };
    const r = runProof(c); expect(r.outcome).toBe("inconsistent");
    expect(r.steps[0]!.checks.find((x) => x.code === "not_area")!.detail).toMatch(/Parcel area for Jagdish: "4 bigha" is not an area/);
  });
  it("a co-owner left out of the partition fails, naming them", () => {
    const c = chainOf("partition-ok"); c.entries[0].parcels = [{ personId: "jagdish", area: { value: "8K-0M", confirmed: true } }];
    const r = runProof(c); expect(r.outcome).toBe("inconsistent");
    expect(r.steps[0]!.checks.find((x) => x.code === "partition_left_out")!.detail).toBe("Ramesh held a share before the partition but got no parcel.");
  });
  it("someone with no share who gets a parcel fails, naming them", () => {
    const c = chainOf("partition-ok"); c.people.push({ id: "z", name: "Outsider" });
    c.entries[0].parcels = [{ personId: "jagdish", area: { value: "4K-0M", confirmed: true } }, { personId: "ramesh", area: { value: "2K-0M", confirmed: true } }, { personId: "z", area: { value: "2K-0M", confirmed: true } }];
    const r = runProof(c); expect(r.outcome).toBe("inconsistent");
    expect(r.steps[0]!.checks.find((x) => x.code === "partition_outsider")!.detail).toMatch(/Outsider held no share in khewat 204/);
  });
  it("unequal but conserved partition goes to an expert, never 'fail'", () => {
    const r = demo("partition-unequal"); expect(r.outcome).toBe("expert_review");
    const s = r.steps[0]!; expect(s.checks.some((c) => c.state === "fail")).toBe(false);
    expect(s.areaBefore!.map((x) => x.area)).toEqual(["2K-13M-3S", "2K-13M-3S", "2K-13M-3S"]);
    expect(s.areaAfter!.map((x) => x.area)).toEqual(["3K-0M", "2K-10M", "2K-10M"]);
    const d = s.checks.find((c) => c.code === "area_differs_share")!;
    expect(d.state).toBe("review"); expect(d.detail).toMatch(/Jagdish: parcel 3K-0M, notional share × total 2K-13M-3S/);
    expect(checkText(d.code, d.p, "hi", d.items).detail).toMatch(/Jagdish: टुकड़ा 3K-0M/);
  });
  it("entries after a partition go to an expert instead of share arithmetic", () => {
    const c = chainOf("partition-ok");
    c.entries.push({ kind: "sale", id: "s2", mutationNo: "6301", fromId: "jagdish", toId: "ramesh", share: { value: "1", confirmed: true }, deedDate: { value: "2020-01-01", confirmed: true }, entryDate: { value: "2020-02-01", confirmed: true } });
    const r = runProof(c); expect(r.steps[0]!.outcome).toBe("consistent"); expect(r.outcome).toBe("expert_review");
    const s = r.steps[1]!; expect(codes(r, 1)).toEqual(["entry_after:ok", "after_partition:review"]);
    expect(s.checks[1]!.detail).toMatch(/partitioned at mutation 6120\. After partition each parcel is its own holding; not modelled/);
    expect(s.after).toEqual(s.before); // no share arithmetic happened (the oversale is not checked against the old khewat)
  });
  it("a chain with an area but no partition behaves exactly as before", () => {
    const plain = JSON.parse(JSON.stringify(PROOF_DEMOS[0]!.chain)); const withArea = { ...plain, area: { value: "8K-0M", confirmed: true } };
    const a = runProof(plain), b = runProof(withArea); expect(JSON.stringify(b)).toBe(JSON.stringify(a)); expect(b.steps[0]!.areaBefore).toBeUndefined();
  });
  it("deterministic", () => {
    for (const id of ["partition-ok", "partition-mismatch", "partition-missing", "partition-unequal"]) expect(JSON.stringify(runProof(chainOf(id)))).toBe(JSON.stringify(runProof(chainOf(id))));
  });
});
