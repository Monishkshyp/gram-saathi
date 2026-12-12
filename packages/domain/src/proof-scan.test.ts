import { describe, expect, it } from "vitest";
import { isoFromPrinted, mutationFromScan, caseChain, type MutationScanLike } from "./proof-case.ts";
import { sampleCase } from "./sample.ts";
import { runProof } from "./proof.ts";

const cell = (value: string | null, confidence = 0.95) => ({ value, confidence: value === null ? 0 : confidence });
const scan = (over: Partial<MutationScanLike["mutation"]> = {}, parties?: MutationScanLike["parties"]): MutationScanLike => ({
  isMutation: true, synthetic: true, quality: { readable: true, handwritten: false, note: "" },
  mutation: { mutationNo: cell("M-008"), kind: cell("inheritance"), eventDate: cell("04-01-2025"), entryDate: cell("20/02/2025"), status: cell("sanctioned"), khewat: cell("K-014"), fromName: cell("Aarav Kumar"), totalArea: cell(null), ...over },
  parties: parties ?? [
    { name: cell("Meera Kumar"), relation: cell("widow"), share: cell("1/4"), area: cell(null) },
    { name: cell("Rohan Kumar"), relation: cell("son"), share: cell("1/4", 0.6), area: cell(null) },
  ],
});

describe("dates from a printed mutation", () => {
  it("converts only unambiguous day-first dates", () => {
    expect(isoFromPrinted("04-01-2025")).toBe("2025-01-04");
    expect(isoFromPrinted("4/1/2025")).toBe("2025-01-04");
    expect(isoFromPrinted("2025-01-04")).toBe("2025-01-04");
    expect(isoFromPrinted("31-02-2025")).toBe("");
    expect(isoFromPrinted("04-01-25")).toBe(""); // two-digit years are ambiguous
    expect(isoFromPrinted("4 जनवरी 2025")).toBe("");
    expect(isoFromPrinted(null)).toBe("");
  });
});

describe("AI reading → draft", () => {
  const c = sampleCase();
  it("fills only what was read, matches names to the family list, never ticks", () => {
    const r = mutationFromScan(scan(), c.heirs, "ex1", "m1"); if (!r.ok) throw new Error();
    expect(r.draft.checked).toBe(false);
    expect(r.draft.eventDate).toBe("2025-01-04"); expect(r.draft.entryDate).toBe("2025-02-20");
    expect(r.draft.shares).toEqual({ h1: "1/4", h2: "1/4", h3: "" });
    expect(r.draft.fromPhoto!.low).toContain("share:h2");
    expect(r.draft.fromPhoto!.low).not.toContain("share:h1");
  });
  it("a draft from a photo is 'information missing' until the person ticks it", () => {
    const r = mutationFromScan(scan(), c.heirs, "ex1", "m1"); if (!r.ok) throw new Error();
    const x = sampleCase(); x.proof.mutations = [r.draft];
    expect(runProof(caseChain(x)).outcome).toBe("insufficient");
    x.proof.mutations[0]!.checked = true;
    expect(runProof(caseChain(x)).outcome).toBe("inconsistent");
  });
  it("people not in the family list are listed, not invented", () => {
    const r = mutationFromScan(scan({}, [{ name: cell("Unknown Person"), relation: cell(null), share: cell("1/2"), area: cell(null) }]), c.heirs, "e", "m"); if (!r.ok) throw new Error();
    expect(r.draft.fromPhoto!.unmatched).toEqual([{ name: "Unknown Person", share: "1/2" }]);
    expect(Object.values(r.draft.shares).every((v) => v === "")).toBe(true);
  });
  it("missing values stay blank and are flagged", () => {
    const r = mutationFromScan(scan({ entryDate: cell(null), mutationNo: cell(null) }), c.heirs, "e", "m"); if (!r.ok) throw new Error();
    expect(r.draft.entryDate).toBe(""); expect(r.draft.mutationNo).toBe("");
    expect(r.draft.fromPhoto!.low).toEqual(expect.arrayContaining(["entryDate", "mutationNo"]));
  });
  it("refuses pages that are not mutations, unreadable pages and kinds the form can't hold", () => {
    expect(mutationFromScan({ ...scan(), isMutation: false }, c.heirs, "e", "m")).toEqual({ ok: false, reason: "not_mutation" });
    expect(mutationFromScan({ ...scan(), quality: { readable: false, handwritten: true, note: "blur" } }, c.heirs, "e", "m")).toEqual({ ok: false, reason: "unreadable" });
    expect(mutationFromScan(scan({ kind: cell("partition") }), c.heirs, "e", "m")).toMatchObject({ ok: false, reason: "unsupported_kind" });
  });
  it("sale: seller matched to the family, buyer and share as read", () => {
    const r = mutationFromScan(scan({ kind: cell("sale"), fromName: cell("Rohan Kumar") }, [{ name: cell("Naresh"), relation: cell(null), share: cell("1/8"), area: cell(null) }]), c.heirs, "e", "m"); if (!r.ok) throw new Error();
    expect(r.draft).toMatchObject({ kind: "sale", fromId: "h2", toName: "Naresh", share: "1/8", checked: false });
  });
});
