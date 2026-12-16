import { describe, expect, it } from "vitest";
import { emptyCase } from "@gram-saathi/domain/defaults";
import { illustrateShares, shareBasis } from "@gram-saathi/domain/shares";
import { HOME_COPY, HOME_SAMPLE, SHOWN_GLYPH } from "./copy";

/** The homepage sample family as a case, with exactly the facts the homepage states. */
function sampleAsCase() {
  const c = emptyCase(); c.jurisdiction = "HR"; c.ownerDeceased = true; c.deceasedName = HOME_SAMPLE.deceasedName; c.deathDate = HOME_SAMPLE.deathDate;
  c.record.owner = { value: HOME_SAMPLE.owner, source: "confirmed" };
  c.heirs = HOME_SAMPLE.heirs.map(([name, relation], i) => ({ id: `h${i}`, name, relation, alive: true, away: name === "Sita" }));
  const k = HOME_SAMPLE.conditions;
  c.proof = { deceasedSex: k.deceasedSex, religion: k.religion, will: k.will, property: k.property, mutations: [] };
  c.proof.shareCheck = { hsa: k.hsa, mother: k.mother, family: k.family, basis: shareBasis(c) };
  return c;
}

describe("homepage sample follows the conditional share rules", () => {
  it("the share engine gives exactly the share the homepage shows, for every listed person", () => {
    // s. 10 Rules 1–2: widow 1 + two sons + one daughter = 4 shares (mother died before him); 1/4 of the whole khewat each.
    const r = illustrateShares(sampleAsCase())!;
    expect(r.status).toBe("illustration");
    if (r.status !== "illustration") return;
    expect(r.lines.map((l) => [l.name, l.ofHolding])).toEqual(HOME_SAMPLE.heirs.map(([n]) => [n, HOME_SAMPLE.shown]));
    expect(SHOWN_GLYPH[HOME_SAMPLE.shown]).toBe("¼");
  });
  it("if any stated condition were different, the homepage could not show numbers", () => {
    for (const change of [
      (c: ReturnType<typeof sampleAsCase>) => { c.proof.will = "yes"; },
      (c: ReturnType<typeof sampleAsCase>) => { c.proof.property = "ancestral"; },
      (c: ReturnType<typeof sampleAsCase>) => { c.deathDate = "2004-01-01"; },
      (c: ReturnType<typeof sampleAsCase>) => { c.proof.shareCheck!.mother = "yes"; },
    ]) {
      const c = sampleAsCase(); change(c); const r = illustrateShares(c)!;
      expect(r.status === "illustration" && r.lines.every((l) => l.ofHolding === HOME_SAMPLE.shown)).toBe(false); // no numbers, or (mother alive) 1/5 each
    }
  });
  for (const lang of ["en", "hi"] as const) it(`${lang}: the text states the conditions, says "on paper, not plots", and makes no unsupported requirement`, () => {
    const t = HOME_COPY[lang]; const all = JSON.stringify(t);
    const family = t.steps[1]![1];
    if (lang === "en") {
      expect(family).toMatch(/his mother died before him/); expect(family).toMatch(/If the Act applies, there is no will, the land was his own and the list is complete/); expect(family).toMatch(/on paper, not plots/);
      expect(t.sharesNote).toMatch(/only if the conditions hold\. Not a verified entitlement or mutation order\./); expect(t.steps[0]![1]).toMatch(/the whole khewat/);
      expect(t.steps[3]![1]).toMatch(/published guide lists the death certificate and an application with the heirs' list; confirm anything else with the office/);
      expect(all).toMatch(/Revenue officers decide mutations/); expect(all).toMatch(/civil court/);
    } else {
      expect(family).toMatch(/उनकी माँ उनसे पहले गुज़र चुकी थीं/); expect(family).toMatch(/अगर अधिनियम लागू होता है, वसीयत नहीं है, ज़मीन उनकी अपनी थी और सूची पूरी है/); expect(family).toMatch(/काग़ज़ पर, खेत के टुकड़े नहीं/);
      expect(t.sharesNote).toMatch(/सिर्फ़ तब जब शर्तें पूरी हों/); expect(all).toMatch(/दीवानी अदालत/);
    }
    // nothing the checklist deliberately does not claim: required consent or affidavit, family ID, a plain "illustrative quarter", the tehsil "deciding"
    expect(all).not.toMatch(/consent (is )?needed|consent affidavit|family ID|illustrative quarter|Illustrative shares|The tehsil decides|सहमति चाहिए|सहमति शपथ पत्र|परिवार पहचान पत्र|अनुमानित चौथाई|फ़ैसला तहसील का|फ़ैसला पटवारी और तहसील का/);
  });
});
