import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { About } from "./About";
import { CONTACT_EMAIL, FEATURES, SOURCES } from "./about-data";

const html = renderToStaticMarkup(<About />);
const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("About page", () => {
  it("opens with the agreed title and tagline", () => {
    expect(html).toMatch(/<h1>Understand your land papers\. Know what to check next\.<\/h1>/);
    expect(text).toContain("About Gram Saathi");
  });

  it("has every agreed section, and the top actions point at sections that exist", () => {
    for (const id of ["problem", "how", "haryana", "vision", "tested", "checked", "sources", "limits", "privacy", "team"]) expect(html).toContain(`id="${id}"`);
    const anchors = [...html.matchAll(/href="#([^"]+)"/g)].map(m => m[1]);
    for (const a of anchors) expect(html).toContain(`id="${a}"`);
  });

  it("never marks work from open pull requests as in the release", () => {
    for (const f of FEATURES.filter(f => /pull request #9[789]/.test(f.d))) expect(f.s).toEqual(["plan"]);
  });

  it("keeps the evidence honest: no accuracy figure, release and check date shown", () => {
    expect(text).toContain("No accuracy figure exists, and none is claimed");
    expect(text).toMatch(/Evidence last checked 16 Dec 2026/);
    expect(text).not.toMatch(/\d+(\.\d+)?\s?% (accura|correct)/i);
    expect(text).toContain("These are statements from our privacy page, not independent proof");
  });

  it("describes sources the team checked without claiming our environment rechecked them", () => {
    for (const s of SOURCES.filter(s => s.url.includes("revenueharyana"))) {
      expect(s.st[1]).toBe("Checked in team research");
      expect(s.more.join(" ")).toMatch(/not a sign the source is invalid/);
    }
  });

  it("has team and contact filled in, with no placeholders", () => {
    expect(text).toContain("Team All Is Well");
    expect(html).toContain(`href="mailto:${CONTACT_EMAIL}"`);
    expect(CONTACT_EMAIL).toBe("grahmsathi@gmail.com");
    expect(text).not.toMatch(/placeholder|to be added|to be confirmed|not yet supplied/i);
  });

  it("links to the in-app privacy page and has no upload or WhatsApp controls", () => {
    expect(html).toContain('href="/privacy"');
    expect(html).not.toMatch(/<input|<form|wa\.me/);
  });
});
