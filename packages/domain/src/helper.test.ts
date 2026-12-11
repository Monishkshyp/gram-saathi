import { describe, expect, it } from "vitest";
import { emptyCase } from "./defaults.ts";
import { familyShareText, familyStatus, planTrips, type FamilyRow } from "./helper.ts";
import { completion } from "./progress.ts";
import { buildRoadmap } from "./roadmap.ts";
import { sampleCase } from "./sample.ts";

const NOW = new Date("2026-12-02T10:00:00Z");

describe("familyStatus", () => {
  it("uses the family's own roadmap and progress", () => {
    const c = sampleCase();
    const s = familyStatus(c, NOW);
    const first = buildRoadmap(c).find((x) => !x.done)!;
    expect(s.next?.id).toBe(first.id);
    expect(s.completion).toBe(completion(c));
  });

  it("lists living heirs with missing papers and marks the family blocked", () => {
    const c = sampleCase();
    c.heirs = c.heirs.map((h, i) => ({ ...h, docStatus: i === 0 ? "missing" : "have" }));
    const s = familyStatus(c, NOW);
    expect(s.missingPapers).toEqual(c.heirs.filter((h) => h.alive && h.docStatus === "missing").map((h) => h.name));
    expect(s.blocked).toBe(s.missingPapers.length > 0);
  });

  it("an empty case starts with checking the record online", () => {
    const s = familyStatus(emptyCase(), NOW);
    expect(s.next?.id).toBe("check-record");
    expect(s.office).toBe("online");
    expect(s.missingPapers).toEqual([]);
  });
});

describe("planTrips", () => {
  const row = (id: string, office: "tehsil" | "panchayat" | null): FamilyRow => ({
    id, name: id,
    status: { completion: 0, next: office ? { id: "x", title: "T", titleHi: "त", where: "w", carry: ["a"] } : null, office, urgent: 0, toCheck: 0, missingPapers: [], heirsAway: 0, blocked: false },
  });
  it("groups by office, busiest first, and skips finished families", () => {
    const trips = planTrips([row("a", "panchayat"), row("b", "tehsil"), row("c", "tehsil"), row("d", null)]);
    expect(trips.map((t) => t.office)).toEqual(["tehsil", "panchayat"]);
    expect(trips[0]?.families.map((f) => f.id)).toEqual(["b", "c"]);
  });
});

describe("familyShareText", () => {
  it("contains the next step and no phone numbers", () => {
    const c = sampleCase();
    c.applicant.phone = "9876543210";
    const t = familyShareText(c, "en", "Kumar family", NOW);
    expect(t).toContain("Next step:");
    expect(t).not.toContain("9876543210");
    expect(t).toContain("not a legal decision");
  });
  it("Hindi version", () => {
    expect(familyShareText(sampleCase(), "hi", "कुमार परिवार", NOW)).toContain("अगला क़दम");
  });
});
