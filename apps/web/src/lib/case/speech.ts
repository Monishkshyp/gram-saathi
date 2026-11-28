import type { Lang } from "./i18n";

const VOICE_LOCALE: Record<Lang, string> = {
  en: "en-IN", hi: "hi-IN", pa: "pa-IN", bn: "bn-IN", mr: "mr-IN", gu: "gu-IN",
  ta: "ta-IN", te: "te-IN", kn: "kn-IN", ml: "ml-IN", or: "or-IN", as: "as-IN",
};

export function say(text: string, lang: Lang = "hi"): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = VOICE_LOCALE[lang];
  utterance.rate = 0.9;
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

type Recog = {
  lang: string;
  interimResults: boolean;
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

export function listen(lang: Lang, onText: (t: string) => void, onEnd: () => void, onError?: (reason: string) => void): (() => void) | null {
  if (!voiceSupported()) return null;
  const w = window as unknown as Record<string, new () => Recog>;
  const Ctor = w["SpeechRecognition"] ?? w["webkitSpeechRecognition"]!;
  const recog = new Ctor();
  recog.lang = VOICE_LOCALE[lang];
  recog.interimResults = false;
  recog.onresult = (event) => {
    const transcript = Array.from(event.results).map((item) => item[0]?.transcript ?? "").join(" ");
    if (transcript) onText(transcript);
  };
  recog.onend = onEnd;
  recog.onerror = (event) => {
    onError?.(event?.error ?? "speech-recognition-error");
    onEnd();
  };
  recog.start();
  return () => recog.stop();
}
