import { describe, expect, it } from "vitest";
import { STATES } from "@/lib/case/states";
import { coverageOf } from "./coverage";
import { MAP_STATES } from "./india-map-data";

describe("India map data", () => {
  it("has exactly one outline for each of the app's 36 states and UTs, with the app's own codes", () => {
    const codes = MAP_STATES.map((s) => s.code).sort();
    expect(new Set(codes).size).toBe(36);
    expect(codes).toEqual(Object.keys(STATES).sort());
  });
  it("every outline is real path data inside the 930x650 view box", () => {
    for (const s of MAP_STATES) {
      expect(s.d.length, s.code).toBeGreaterThan(30);
      expect(s.d, s.code).toMatch(/^M[\d. -]+/);
      expect(s.cx).toBeGreaterThan(0); expect(s.cx).toBeLessThan(930);
      expect(s.cy).toBeGreaterThan(0); expect(s.cy).toBeLessThan(650);
    }
  });
  it("coverage comes from the state table: Haryana researched; UP/MH/KA/TG have record formats; others generic; unknown is generic", () => {
    expect(coverageOf("HR")).toBe("researched");
    for (const c of ["UP", "MH", "KA", "TG"]) expect(coverageOf(c), c).toBe("formats");
    for (const c of ["BR", "KL", "AN", "LA"]) expect(coverageOf(c), c).toBe("generic");
    expect(coverageOf("XX")).toBe("generic");
  });
});
