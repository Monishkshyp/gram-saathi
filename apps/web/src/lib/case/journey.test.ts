import { describe, expect, it } from "vitest";
import { sampleCase } from "./sample";
import { emptyCase } from "./defaults";
import { LAND_STEPS, canComplete, completeReview, journeyDone, prerequisite } from "./journey";

const reviewedSample = () => { const c = sampleCase(); for (const f of Object.values(c.record)) f.source = "confirmed"; return c; };

describe("case journey", () => {
  it("keeps an empty case at documents and leaves home tools independent", () => {
    const c = emptyCase();
    expect(prerequisite(c, "family")).toBe("scan");
    expect(prerequisite(c, "roadmap")).toBe("scan");
    expect(prerequisite(c, "schemes")).toBeNull();
    expect(prerequisite(c, "approve")).toBeNull();
  });
  it("data alone never completes review-only steps", () => {
    const c = reviewedSample();
    expect(journeyDone(c).scan).toBe(true);
    expect(journeyDone(c).family).toBe(false);
    expect(journeyDone(c).issues).toBe(false);
    expect(prerequisite(c, "graph")).toBe("family");
  });
  it("rejects jumping ahead, then unlocks exactly one step at a time", () => {
    let c = reviewedSample();
    expect(completeReview(c, "issues")).toBe(c);
    for (const id of LAND_STEPS.slice(1)) {
      expect(prerequisite(c, id)).toBeNull();
      c = completeReview(c, id);
      expect(journeyDone(c)[id]).toBe(true);
    }
    expect(LAND_STEPS.every(id => journeyDone(c)[id])).toBe(true);
    expect(journeyDone(JSON.parse(JSON.stringify(c))).roadmap).toBe(true);
    expect(prerequisite(emptyCase(), "issues")).toBe("scan");
  });
  it("requires named family members and applicant before completion", () => {
    const c = reviewedSample();
    c.heirs[0]!.name = " ";
    expect(canComplete(c, "family")).toBe(false);
    expect(completeReview(c, "family")).toBe(c);
  });
  it("changed source information reopens reviews without deleting unrelated checks", () => {
    let c = reviewedSample();
    c.checks["road:example"] = true;
    for (const id of LAND_STEPS.slice(1)) c = completeReview(c, id);
    c.heirs[0]!.name = "Updated name";
    expect(journeyDone(c).family).toBe(false);
    expect(prerequisite(c, "roadmap")).toBe("family");
    c = completeReview(c, "family");
    expect(c.checks["road:example"]).toBe(true);
    expect(Object.keys(c.checks).filter(k => k.startsWith("journey:v1:family:")).length).toBe(1);
    expect(journeyDone(c).issues).toBe(false);
  });
  it("keeps reviews valid across server field ordering and nullable metadata", () => {
    let c = completeReview(reviewedSample(), "family");
    c.record = Object.fromEntries(Object.entries(c.record).reverse().map(([k, f]) => [k, { source: f.source, value: f.value, confidence: 0.9 }])) as typeof c.record;
    c.heirs.reverse();
    expect(journeyDone(c).family).toBe(true);
  });

});
