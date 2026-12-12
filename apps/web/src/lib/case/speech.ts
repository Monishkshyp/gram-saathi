import { toast } from "sonner";
import type { Lang } from "./i18n";

const VOICE_LOCALE: Record<Lang, string> = {
  en: "en-IN", hi: "hi-IN", pa: "pa-IN", bn: "bn-IN", mr: "mr-IN", gu: "gu-IN",
  ta: "ta-IN", te: "te-IN", kn: "kn-IN", ml: "ml-IN", or: "or-IN", as: "as-IN",
};

/* ---------- speaking (SpeechSynthesis) ---------- */

let voices: SpeechSynthesisVoice[] = [];
const loadVoices = () => { try { voices = window.speechSynthesis.getVoices(); } catch { voices = []; } };
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  loadVoices();
  // Chrome fills the list later, asynchronously.
  window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
}

/** The best installed voice for a language: exact locale first (hi-IN), then the language (hi), local voices before network ones. */
export function voiceFor(lang: Lang): SpeechSynthesisVoice | null {
  if (!voices.length) loadVoices();
  const locale = VOICE_LOCALE[lang].toLowerCase(), base = locale.split("-")[0]!;
  const norm = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace("_", "-");
  const pick = (xs: SpeechSynthesisVoice[]) => xs.find((v) => v.localService) ?? xs[0] ?? null;
  return pick(voices.filter((v) => norm(v) === locale)) ?? pick(voices.filter((v) => norm(v).split("-")[0] === base));
}

/** Splits long text at sentence ends so no single utterance runs long (Chrome cuts off utterances after ~15 s). */
export function speechChunks(text: string, max = 180): string[] {
  const parts = text.replace(/\s+/g, " ").trim().split(/(?<=[।.?!])\s+/);
  const out: string[] = [];
  for (const p of parts) {
    if (!p) continue;
    if (p.length <= max) { out.push(p); continue; }
    let rest = p;
    while (rest.length > max) {
      const cut = Math.max(rest.lastIndexOf(",", max), rest.lastIndexOf(" ", max));
      const at = cut > max / 3 ? cut + 1 : max;
      out.push(rest.slice(0, at).trim()); rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

let warnedNoVoice = false;
let speaking = false, generation = 0;
const speechListeners = new Set<() => void>();
const setSpeaking = (value: boolean) => { speaking = value; speechListeners.forEach(fn => fn()); };
export const speechSnapshot = () => speaking;
export const subscribeSpeech = (fn: () => void) => { speechListeners.add(fn); return () => { speechListeners.delete(fn); }; };

/** Speaks text in the language's voice. Returns false when the browser cannot speak at all. */
export function say(text: string, lang: Lang = "hi"): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const synth = window.speechSynthesis;
  stopSpeaking();
  const run = generation;
  const voice = voiceFor(lang);
  if (!voice && lang !== "en" && !warnedNoVoice && voices.length) {
    warnedNoVoice = true;
    toast(lang === "hi"
      ? "इस डिवाइस में हिंदी आवाज़ नहीं मिली। आवाज़ किसी और भाषा में या बिना आवाज़ के हो सकती है। फ़ोन की सेटिंग में हिंदी आवाज़ जोड़ें।"
      : "No voice for this language is installed on this device, so speech may sound wrong or be silent.");
  }
  const chunks = speechChunks(text);
  if (!chunks.length) return false;
  setSpeaking(true);
  for (const [i, chunk] of chunks.entries()) {
    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = VOICE_LOCALE[lang];
    if (voice) u.voice = voice;
    u.rate = 0.9;
    const finish = () => { if (run === generation) setSpeaking(false); };
    if (i === chunks.length - 1) u.onend = finish;
    u.onerror = () => { if (run === generation) stopSpeaking(); };
    try { synth.speak(u); } catch { stopSpeaking(); return false; }
  }
  return true;
}

export function stopSpeaking() {
  generation++;
  setSpeaking(false);
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

/* ---------- listening (SpeechRecognition) ---------- */

type Recog = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event?: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
};

export function voiceSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return !!(w["SpeechRecognition"] || w["webkitSpeechRecognition"]);
}

/** Plain-language message for a SpeechRecognition error code (null = say nothing, e.g. the person stopped it). */
export function micErrorMessage(code: string, lang: Lang): string | null {
  const hi = lang === "hi";
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return hi ? "माइक की अनुमति बंद है। ब्राउज़र के ऊपर पते के पास ताले वाले निशान पर दबाएँ और माइक्रोफ़ोन को “अनुमति दें” करें।" : "Microphone permission is off. Tap the lock icon next to the address and allow the microphone.";
    case "audio-capture":
      return hi ? "कोई माइक नहीं मिला। माइक जोड़ें या लिखकर बताएँ।" : "No microphone was found. Connect one, or type instead.";
    case "network":
      return hi ? "बोलकर लिखने के लिए इंटरनेट चाहिए। नेटवर्क जाँचें या लिखकर बताएँ।" : "Speech recognition needs an internet connection. Check the network, or type instead.";
    case "no-speech":
    case "no-result":
      return hi ? "कुछ सुनाई नहीं दिया। माइक दबाकर फिर से बोलें।" : "I didn't hear anything. Tap the mic and try again.";
    case "language-not-supported":
      return hi ? "यह ब्राउज़र हिंदी में बोलकर लिखना नहीं जानता। Chrome इस्तेमाल करें या लिखकर बताएँ।" : "This browser can't recognise this language. Try Chrome, or type instead.";
    case "aborted":
      return null;
    default:
      return hi ? "माइक नहीं चल पाया। लिखकर बताएँ।" : "The microphone didn't work. Please type instead.";
  }
}

/**
 * Listens once. Calls onText with what was heard, onEnd when listening stops, and onError with the error code.
 * Every failure (permission, no mic, no speech, network) is also shown to the person as a short message.
 * Returns a stop function, or null when the browser has no speech recognition.
 */
export function listen(lang: Lang, onText: (t: string) => void, onEnd: () => void, onError?: (reason: string) => void): (() => void) | null {
  if (!voiceSupported()) {
    toast(lang === "hi" ? "यह ब्राउज़र बोलकर लिखना नहीं जानता। Chrome इस्तेमाल करें या लिखकर बताएँ।" : "This browser can't do speech input. Try Chrome, or type instead.");
    return null;
  }
  const w = window as unknown as Record<string, new () => Recog>;
  const Ctor = w["SpeechRecognition"] ?? w["webkitSpeechRecognition"]!;
  const recog = new Ctor();
  recog.lang = VOICE_LOCALE[lang];
  recog.interimResults = false;
  recog.maxAlternatives = 1;
  let heard = false, failed = false, ended = false;
  const fail = (code: string) => {
    if (failed) return;
    failed = true;
    const msg = micErrorMessage(code, lang);
    if (msg) toast(msg);
    onError?.(code);
  };
  const end = () => { if (ended) return; ended = true; if (!heard && !failed) fail("no-result"); onEnd(); };
  recog.onresult = (event) => {
    const transcript = Array.from(event.results).map((item) => item[0]?.transcript ?? "").join(" ").trim();
    if (transcript) { heard = true; onText(transcript); }
  };
  recog.onend = end;
  recog.onerror = (event) => fail(event?.error ?? "unknown");
  try {
    recog.start();
  } catch {
    fail("unknown"); end();
    return null;
  }
  return () => { failed = true; try { recog.stop(); } catch { /* already stopped */ } };
}
