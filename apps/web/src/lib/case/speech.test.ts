import { describe, expect, it } from "vitest";
import { micErrorMessage, speechChunks } from "./speech";

describe("speech", () => {
  it("splits long Hindi text at sentence ends, keeping every word", () => {
    const text = "नमस्ते, मैं साथी हूँ। ".repeat(20) + "आपका अगला क़दम: रिकॉर्ड जोड़ें।";
    const chunks = speechChunks(text);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 180)).toBe(true);
    expect(chunks.join(" ").replace(/\s+/g, " ")).toBe(text.replace(/\s+/g, " ").trim());
  });
  it("splits a single very long sentence without losing text", () => {
    const text = "शब्द ".repeat(120).trim();
    const chunks = speechChunks(text);
    expect(chunks.every((c) => c.length <= 180)).toBe(true);
    expect(chunks.join(" ")).toBe(text);
  });
  it("explains every mic failure in plain words, in Hindi and English", () => {
    for (const code of ["not-allowed", "service-not-allowed", "audio-capture", "network", "no-speech", "no-result", "language-not-supported", "something-new"]) {
      expect(micErrorMessage(code, "hi")).toMatch(/[ऀ-ॿ]/);
      expect(micErrorMessage(code, "en")).toMatch(/[a-z]/);
    }
    expect(micErrorMessage("not-allowed", "hi")).toMatch(/अनुमति/);
    expect(micErrorMessage("aborted", "hi")).toBeNull();
  });
});
