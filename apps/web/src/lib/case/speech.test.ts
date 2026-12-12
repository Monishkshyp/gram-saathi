import { afterEach, describe, expect, it, vi } from "vitest";
import { micErrorMessage, speechChunks, say, stopSpeaking, speechSnapshot } from "./speech";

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


describe("explicit speech lifecycle", () => {
  afterEach(() => { stopSpeaking(); vi.unstubAllGlobals(); });
  const setup = () => {
    const utterances: { onend?: () => void; onerror?: () => void }[] = [];
    const cancel=vi.fn();
    vi.stubGlobal("window", {speechSynthesis:{getVoices:()=>[],cancel,speak:(u: object)=>utterances.push(u),addEventListener:()=>{}}});
    vi.stubGlobal("SpeechSynthesisUtterance",class {constructor(public text:string) {}});
    return {utterances,cancel};
  };
  it("sets playing only on say, resets on completion and ignores stale callbacks", () => {
    const {utterances}=setup();
    expect(speechSnapshot()).toBe(false);
    say("First reading.","en"); const first=utterances[0]!;
    expect(speechSnapshot()).toBe(true);
    stopSpeaking();expect(speechSnapshot()).toBe(false);
    say("Second reading.","en");
    first.onend?.();expect(speechSnapshot()).toBe(true);
    utterances.at(-1)!.onend?.();expect(speechSnapshot()).toBe(false);
  });
  it("resets Play/Stop when the synthesis engine fails", () => {
    const {utterances,cancel}=setup();say("Read this.","en");
    utterances[0]!.onerror?.();expect(speechSnapshot()).toBe(false);expect(cancel).toHaveBeenCalled();
  });
});
