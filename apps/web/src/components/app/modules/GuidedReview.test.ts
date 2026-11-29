import { describe, expect, it } from "vitest";
import { REVIEW_STEPS, keysForStep } from "./GuidedReview";
import { RECORD_KEYS } from "@/lib/case/types";

describe("guided record review steps", () => {
  const all = [...RECORD_KEYS];
  it("every record field appears in exactly one step (nothing is hidden by the guided view)", () => {
    const seen = REVIEW_STEPS.flatMap((_, i) => keysForStep(i, all));
    expect([...seen].sort()).toEqual([...all].sort());
    expect(new Set(seen).size).toBe(seen.length);
  });
  it("-1 shows everything; steps follow the live site's grouping", () => {
    expect(keysForStep(-1, all)).toEqual(all);
    expect(keysForStep(0, all)).toEqual(["village", "tehsil", "district"]);
    expect(keysForStep(3, all)).toEqual(["remarks"]);
  });
  it("state-hidden fields stay hidden", () => { const hidden = all.filter((k) => k !== "khatauni"); expect(keysForStep(1, hidden)).not.toContain("khatauni"); });
});
