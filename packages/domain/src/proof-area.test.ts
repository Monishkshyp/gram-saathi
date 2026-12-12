import { describe, expect, it } from "vitest";
import { fmtArea, fromMarla, marlaToSqft, marlaToSqm, parseArea, toMarla } from "./proof-area.ts";
import { q, qEq, qFmt } from "./proof.ts";

const m = (s: string) => { const v = parseArea(s); if (!v) throw new Error(`could not read ${s}`); return qFmt(v); };

describe("Haryana area units (exact)", () => {
  it("1 acre = 1 killa = 8 kanal = 160 marla = 1440 sarsai", () => {
    expect(m("1 acre")).toBe("160"); expect(m("1 killa")).toBe("160"); expect(m("8 kanal")).toBe("160");
    expect(qFmt(fromMarla(q(160), "sarsai"))).toBe("1440");
  });
  it("reads K-M and words", () => {
    expect(m("4K-10M")).toBe("90"); expect(m("4 kanal 10 marla")).toBe("90"); expect(m("4k 10m")).toBe("90");
    expect(m("4 Kanal, 10 Marla")).toBe("90"); expect(m("4 kanal and 10 marla")).toBe("90");
    expect(m("10 marla 3 sarsai")).toBe("31/3"); expect(m("9 sarsai")).toBe("1");
    expect(m("1.5 acre")).toBe("240"); expect(m("4 कनाल 10 मरला")).toBe("90");
  });
  it("sarsai remainder is exact: 4K-10M-3S = 90 1/3 marla", () => expect(m("4K-10M-3S")).toBe("271/3"));
  it("formats back as K-M with a sarsai remainder", () => {
    expect(fmtArea(q(90))).toBe("4K-10M"); expect(fmtArea(q(160))).toBe("8K-0M"); expect(fmtArea(q(0))).toBe("0K-0M");
    expect(fmtArea(q(160, 3))).toBe("2K-13M-3S"); // 1/3 of 8 kanal
    expect(fmtArea(q(1, 18))).toBe("0K-0M-1/2S"); expect(fmtArea(q(19, 18))).toBe("0K-1M-1/2S");
    expect(fmtArea(q(3, 2))).toBe("0K-1M-4 1/2S");
  });
  it("round-trips", () => { for (const s of ["4K-10M", "8K-0M", "2K-13M-3S", "0K-19M-8S"]) expect(fmtArea(parseArea(s)!)).toBe(s); });
  it("square feet and square metres are exact (1 marla = 272.25 sq ft, 1 sq ft = 0.09290304 m²)", () => {
    expect(qFmt(marlaToSqft(q(1)))).toBe("1089/4");
    expect(qEq(marlaToSqm(q(1)), q(2529285264n, 100000000n))).toBe(true); // 25.29285264 m²
    expect(qEq(marlaToSqm(q(160)), q(40468564224n, 10000000n))).toBe(true); // 1 acre = 4046.8564224 m²
    expect(qFmt(marlaToSqft(q(160)))).toBe("43560");
    expect(m("272.25 sq ft")).toBe("1"); expect(m("5445 sqft")).toBe("20"); expect(m("25.29285264 m2")).toBe("1"); expect(m("25.29285264 sq m")).toBe("1");
    expect(qEq(toMarla(q(1), "sqm"), parseArea("1 m²")!)).toBe(true);
  });
  it("rejects anything it cannot read for certain", () => {
    for (const s of ["", "  ", "4-10", "4", "four kanal", "4 bigha", "4K-4K", "4K 10", "-4K", "4K-", "4K-10M junk", "1 acre 10 sq ft", "4/2 kanal", "kanal", "1e3 marla"]) expect(parseArea(s)).toBeNull();
    expect(parseArea(null)).toBeNull(); expect(parseArea(undefined)).toBeNull();
  });
});
