import { describe, expect, it } from "vitest";
import { emptyCase } from "./defaults.ts";
import { KIND_TEXT, NO_NUMBERS_NOTE } from "./hsa-illustration.ts";
import { buildPacket } from "./packet.ts";
import { calculationReport } from "./report.ts";
import { illustrateShares, shareBasis, type CaseShares } from "./shares.ts";
import type { CaseState, Heir } from "./types.ts";

// Website share example. Every expected fraction is worked out by hand in the comment beside it, not copied from program output.
// Synthetic people only.

const heir = (id: string, name: string, relation: string, alive = true, parentId?: string): Heir => ({ id, name, relation, alive, away: false, ...(parentId ? { parentId } : {}) });
/** A man who died in 2025 owning 1/2 of the khewat (owner field checked), wife + son + daughter, all conditions answered. */
function supported(): CaseState {
  const c = emptyCase(); c.jurisdiction = "HR"; c.ownerDeceased = true; c.deceasedName = "Ram Lal"; c.deathDate = "2025-01-04";
  c.record.owner = { value: "Ram Lal — 1/2; Shyam — 1/2", source: "confirmed" };
  c.heirs = [heir("w", "Sita Devi", "Spouse"), heir("s", "Mohan", "Son"), heir("d", "Radha", "Daughter")];
  c.proof = { deceasedSex: "male", religion: "hindu", will: "no", property: "self", mutations: [] };
  answer(c, { hsa: "yes", mother: "no", family: "no" });
  return c;
}
function answer(c: CaseState, a: { hsa?: "yes" | "no" | "unsure"; mother?: "yes" | "no" | "unsure"; family?: "yes" | "no" | "unsure" }) {
  const kept = c.proof.shareCheck?.basis === shareBasis(c) ? c.proof.shareCheck : { hsa: "", mother: "", family: "", basis: "" };
  c.proof.shareCheck = { ...kept, ...a, basis: shareBasis(c) } as any;
}
const table = (r: CaseShares | null) => (r?.status === "illustration" ? r.lines.map((l) => [l.name, l.ofInterest, l.ofHolding]) : null);
const codes = (r: CaseShares | null) => (r?.status === "unavailable" ? r.reasons.map((x) => `${x.code}:${x.kind}`) : null);

describe("supported case: the same rules as WhatsApp", () => {
  it("wife, son, daughter, mother not alive; 1/2 interest -> 3 shares: 1/3 of the interest = 1/6 of the khewat each", () => {
    // s. 10 Rules 1–2: widow 1 share, son 1, daughter 1 = 3 shares. 1/3 x 1/2 = 1/6.
    expect(table(illustrateShares(supported()))).toEqual([["Sita Devi", "1/3", "1/6"], ["Mohan", "1/3", "1/6"], ["Radha", "1/3", "1/6"]]);
  });
  it("mother alive but not listed -> 4 shares: 1/4 = 1/8 each, her line has no person attached", () => {
    const c = supported(); answer(c, { mother: "yes" }); const r = illustrateShares(c)!; // 1/4 x 1/2 = 1/8
    expect(table(r)).toEqual([["Sita Devi", "1/4", "1/8"], ["Mohan", "1/4", "1/8"], ["Radha", "1/4", "1/8"], ["", "1/4", "1/8"]]);
    expect(r.status === "illustration" && r.lines[3]!.heirId).toBe(null);
  });
  it("mother listed and alive counts as an heir; listed but not alive does not", () => {
    const c = supported(); c.heirs.push(heir("m", "Kamla", "Mother")); answer(c, { hsa: "yes", family: "no" }); // a new list: answer again
    expect(table(illustrateShares(c))!.map((l) => l[2])).toEqual(["1/8", "1/8", "1/8", "1/8"]);
    c.heirs[3]!.alive = false; answer(c, { hsa: "yes", family: "no" });
    expect(table(illustrateShares(c))!.map((l) => l[2])).toEqual(["1/6", "1/6", "1/6"]);
  });
  it("whole khewat in his name: 1/3 of the interest = 1/3 of the khewat", () => {
    const c = supported(); c.record.owner = { value: "Ram Lal — 1", source: "self" };
    expect(table(illustrateShares(c))!.map((l) => l[2])).toEqual(["1/3", "1/3", "1/3"]);
  });
  it("older cases that say 'wife' are read as the spouse", () => {
    const c = supported(); c.heirs[0]!.relation = "wife"; answer(c, { hsa: "yes", mother: "no", family: "no" });
    expect(table(illustrateShares(c))![0]).toEqual(["Sita Devi", "1/3", "1/6"]);
  });
  it("no example unless the owner is recorded as deceased", () => { const c = supported(); c.ownerDeceased = false; expect(illustrateShares(c)).toBeNull(); });
});

// Regression evidence: each line is a case where the old calculator printed numbers (see docs/evaluation/WEB_SHARES.md).
describe("old calculator defects: now no numbers, with the reason", () => {
  const cases: [string, (c: CaseState) => void, string[]][] = [
    ["two wives (old: a full share each)", (c) => c.heirs.push(heir("w2", "Asha", "Spouse")), ["several-spouses:coverage"]],
    ["son died earlier, his child listed (old: child took his share, his widow ignored)", (c) => { c.heirs[1]!.alive = false; c.heirs.push(heir("g", "Tinu", "Grandson", true, "s")); }, ["deceased-child:coverage", "branch:coverage"]],
    ["no share written for him (old: assumed the whole khewat)", (c) => { c.record.owner = { value: "Ram Lal", source: "confirmed" }; }, ["interest-unknown:unknown"]],
    ["share only from an unchecked scan (old: used it)", (c) => { c.record.owner = { ...c.record.owner, source: "extracted" }; }, ["interest-unconfirmed:unknown"]],
    ["a woman (old: same rules as a man)", (c) => { c.proof.deceasedSex = "female"; }, ["female:coverage"]],
    ["a will (old: ignored)", (c) => { c.proof.will = "yes"; }, ["will:coverage"]],
    ["died before 9 Sep 2005 (old: ignored)", (c) => { c.deathDate = "1999-06-01"; }, ["before-2005:coverage"]],
    ["no date of death (old: ignored)", (c) => { c.deathDate = ""; }, ["date-unknown:unknown"]],
    ["ancestral land (old: ignored)", (c) => { c.proof.property = "ancestral"; }, ["coparcenary:coverage"]],
    ["not Hindu, Sikh, Jain or Buddhist (old: ignored)", (c) => { c.proof.religion = "other"; }, ["hsa-not-applicable:coverage"]],
    ["outside Haryana (old: ignored)", (c) => { c.jurisdiction = "UP"; }, ["jurisdiction:coverage"]],
    ["mother not listed and not asked (old: silently left out)", (c) => answer(c, { mother: "" as any }), ["mother-unknown:unknown"]],
    ["sex, will and land type not answered (old: ignored)", (c) => { c.proof.deceasedSex = ""; c.proof.will = ""; c.proof.property = ""; }, ["sex-unknown:unknown", "will-unknown:unknown", "property-unknown:unknown"]],
    ["another relation in the list", (c) => c.heirs.push(heir("o", "Bholu", "Other")), ["other-relation:coverage"]],
  ];
  for (const [what, change, expected] of cases) it(what, () => {
    const c = supported(); change(c); const r = illustrateShares(c);
    expect(r?.status).toBe("unavailable"); expect(codes(r)).toEqual(expect.arrayContaining(expected));
  });
  it("a brother or father in the list does not stop the example (Class I heirs exclude them, s. 9)", () => {
    const c = supported(); c.heirs.push(heir("b", "Shyam", "Brother"), heir("f", "Hari", "Father")); answer(c, { hsa: "yes", mother: "no", family: "no" });
    expect(table(illustrateShares(c))!.map((l) => l[0])).toEqual(["Sita Devi", "Mohan", "Radha"]);
  });
});

describe("a changed fact never leaves an earlier example in place", () => {
  const changes: [string, (c: CaseState) => void][] = [
    ["a family member added", (c) => c.heirs.push(heir("d2", "Gita", "Daughter"))],
    ["a family member removed", (c) => c.heirs.pop()],
    ["a family member marked not alive", (c) => { c.heirs[2]!.alive = false; }],
    ["a relation changed", (c) => { c.heirs[2]!.relation = "Son"; }],
    ["a name changed", (c) => { c.heirs[1]!.name = "Mohan Lal"; }],
    ["the person who died changed", (c) => { c.deceasedName = "Ram Lal Sharma"; c.record.owner = { value: "Ram Lal Sharma — 1/2", source: "confirmed" }; }],
    ["the state changed", (c) => { c.jurisdiction = "PB"; }],
  ];
  for (const [what, change] of changes) it(`${what}: the extra answers are set aside and no numbers are shown until answered again`, () => {
    const c = supported(); expect(illustrateShares(c)?.status).toBe("illustration");
    change(c); const r = illustrateShares(c)!;
    expect(r.status).toBe("unavailable"); expect(r.stale).toBe(true);
    expect(codes(r)).toEqual(expect.arrayContaining(["family-unsure:unknown"]));
  });
  it("answering again after a family change gives the example for the new family", () => {
    const c = supported(); c.heirs.push(heir("d2", "Gita", "Daughter")); answer(c, { hsa: "yes", mother: "no", family: "no" });
    expect(table(illustrateShares(c))!.map((l) => l[2])).toEqual(["1/8", "1/8", "1/8", "1/8"]); // 4 shares x 1/2
  });
  const direct: [string, (c: CaseState) => void, (r: CaseShares) => void][] = [
    ["ownership fraction 1/2 -> 1/3 (recomputed: 1/3 x 1/3 = 1/9)", (c) => { c.record.owner = { value: "Ram Lal — 1/3; Shyam — 2/3", source: "confirmed" }; }, (r) => expect(table(r)!.map((l) => l[2])).toEqual(["1/9", "1/9", "1/9"])],
    ["applicability -> no", (c) => answer(c, { hsa: "no" }), (r) => expect(codes(r)).toContain("hsa-not-applicable:coverage")],
    ["applicability -> not sure", (c) => answer(c, { hsa: "unsure" }), (r) => expect(codes(r)).toContain("hsa-unknown:unknown")],
    ["property -> ancestral", (c) => { c.proof.property = "ancestral"; }, (r) => expect(codes(r)).toContain("coparcenary:coverage")],
    ["property -> not sure", (c) => { c.proof.property = "unknown"; }, (r) => expect(codes(r)).toContain("property-unknown:unknown")],
    ["family completeness -> one of these applies", (c) => answer(c, { family: "yes" }), (r) => expect(codes(r)).toContain("complex-family:coverage")],
    ["mother -> alive (recomputed: 1/4 x 1/2 = 1/8)", (c) => answer(c, { mother: "yes" }), (r) => expect(table(r)!.map((l) => l[2])).toEqual(["1/8", "1/8", "1/8", "1/8"])],
    ["will -> yes", (c) => { c.proof.will = "yes"; }, (r) => expect(codes(r)).toContain("will:coverage")],
    ["date of death -> 2001", (c) => { c.deathDate = "2001-02-03"; }, (r) => expect(codes(r)).toContain("before-2005:coverage")],
  ];
  for (const [what, change, check] of direct) it(`${what}: the screen, the packet and Sahayak all change together`, () => {
    const c = supported(); change(c); const r = illustrateShares(c)!; check(r);
    const packet = buildPacket(c); const report = calculationReport(c, ["shares"]);
    expect(packet).not.toMatch(/1\/6 of the whole khewat/); expect(JSON.stringify(report)).not.toMatch(/"1\/6"/);
    if (r.status === "unavailable") { expect(packet).toMatch(/SHARE EXAMPLE — not given/); expect(report.shares).toMatchObject({ available: false }); expect(report.figures).toEqual([]); }
  });
});

describe("wording: limits of this tool, never a finding about rights", () => {
  it("every excluded case is labelled 'a limit of this tool' or 'not known yet'; none is a legal bar", () => {
    expect(Object.values(KIND_TEXT).map((k) => k[1])).toEqual(["not known yet", "a limit of this tool"]);
  });
  it("the packet and Sahayak repeat that no numbers is not a loss of rights (before 2005 says so itself)", () => {
    const c = supported(); c.deathDate = "1999-06-01";
    const packet = buildPacket(c); const rep = calculationReport(c, ["shares"]);
    expect(packet).toContain(NO_NUMBERS_NOTE[1]); expect(packet).toMatch(/That does not mean the heirs have no rights\. \(a limit of this tool\)/);
    expect((rep.shares as any).reason).toContain(NO_NUMBERS_NOTE[1]); expect((rep.shares as any).reason).toMatch(/does not mean the heirs have no rights/);
    expect(packet + JSON.stringify(rep)).not.toMatch(/legal bar|not entitled|cannot inherit|legal reason/i);
  });
  it("the example itself always carries the label, the conditions and the caveat", () => {
    const c = supported(); const packet = buildPacket(c); const rep = calculationReport(c, ["shares"]) as any;
    expect(packet).toMatch(/SHARE EXAMPLE — Conditional illustration — not a verified entitlement or mutation order/);
    expect(packet).toMatch(/If the Hindu Succession Act applies, there is no effective will/); expect(packet).toMatch(/Sita Devi \(spouse\): 1\/3 of Ram Lal's share = 1\/6 of the whole khewat/);
    expect(packet).toMatch(/neither a mutation nor the Jamabandi is final proof of ownership/);
    expect(rep.shares).toMatchObject({ available: true, kind: "conditional-illustration", deceasedShare: "1/2" }); expect(rep.figures).toEqual(["1/2", "1/3", "1/6", "1/3", "1/6", "1/3", "1/6"]);
  });
});

describe("who decides: mutation (revenue officers, a record entry) vs ownership disputes (a civil court)", () => {
  it("the example, the packet and Sahayak separate the two and never lump them together", () => {
    const c = supported(); const packet = buildPacket(c); const rep = JSON.stringify(calculationReport(c, ["shares"]));
    for (const t of [packet, rep]) {
      expect(t).toMatch(/Revenue officers decide whether to record a mutation, which only updates the record and does not decide ownership/);
      expect(t).toMatch(/A dispute about ownership, the heirs or the shares is decided by a civil court/);
      expect(t).not.toMatch(/revenue office or a court|tehsil or a court/i);
    }
    const no = supported(); no.proof.will = "yes";
    expect(buildPacket(no)).toMatch(/Revenue officers decide mutations \(the record entry\); a dispute about ownership, the heirs or a will is decided by a civil court\./);
  });
});
