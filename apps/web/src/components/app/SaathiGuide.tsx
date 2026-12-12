import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, ChevronUp, Mic, MicOff, Volume2, Square, X } from "lucide-react";
import type { Tab } from "@/components/nav";
import { askSaathi } from "./ui";
import { STEP } from "./journey";
import { detectIssues, issueHi } from "@/lib/case/issues";
import { MODULES, moduleDone, type ModuleId } from "@/lib/case/progress";
import { buildRoadmap } from "@/lib/case/roadmap";
import { listen, say, stopSpeaking, voiceSupported, subscribeSpeech, speechSnapshot } from "@/lib/case/speech";
import { useCase } from "@/lib/case/store";
import { cn } from "@/lib/utils";

/**
 * Saathi shows what each screen is for and reads its guidance only when requested. The one
 * thing to do next, highlights that button, and listens for simple spoken commands ("आगे", "फ़ोटो", "परिवार",
 * "दोहराओ"...). Anything it does not recognise is passed to Sahayak as a question.
 */
const KEY = "gram-saathi-guide"; // Legacy "on"/"quiet" both show the guide; speech is always manual.
export type GuideMode = "on" | "quiet" | "off";
export function readGuideMode(): GuideMode { try { const v = localStorage.getItem(KEY); return v === "quiet" || v === "off" ? v : "on"; } catch { return "on"; } }
function writeGuideMode(m: GuideMode) { try { localStorage.setItem(KEY, m); } catch { /* ignore */ } window.dispatchEvent(new CustomEvent("saathi:guide", { detail: m })); }

type Script = { text: string; action?: { label: string; run: () => void }; target?: string };

const WORDS: [RegExp, Tab | "next" | "back" | "repeat" | "stop" | "add" | "photo"][] = [
  [/(आगे|अगला|next|aage|agla|चलो|ok|ठीक)/i, "next"],
  [/(पीछे|वापस|back|piche|wapas)/i, "back"],
  [/(दोहरा|फिर से बोल|सुनाओ|repeat|again|dobara)/i, "repeat"],
  [/(रुको|बंद|चुप|stop|ruko)/i, "stop"],
  [/(जोड़|जोड|add|naya)/i, "add"],
  [/(फ़ोटो|फोटो|स्कैन|काग़ज़|कागज|photo|scan|camera|कैमरा)/i, "photo"],
  [/(परिवार|वारिस|family|parivar)/i, "family"],
  [/(समस्या|रुकावट|दिक्कत|परेशानी|problem|issue)/i, "issues"],
  [/(पेड़|हिस्सा|हिस्से|tree|share)/i, "graph"],
  [/(दफ़्तर|दफ्तर|कहाँ जा|रास्ता|तहसील|office|roadmap|where)/i, "roadmap"],
  [/(घर|आवास|योजना|house|scheme|awas)/i, "schemes"],
  [/(पैसा|पैसे|खर्च|money|cost|paisa)/i, "money"],
  [/(क़ीमत|कीमत|value|price|rate)/i, "value"],
  [/(प्रिंट|मंज़ूरी|मंजूरी|print|approve|packet)/i, "approve"],
  [/(होम|शुरू|सारांश|home|overview|start)/i, "overview"],
];

export function SaathiGuide({ tab }: { tab: Tab }) {
  const { c, lang, mode } = useCase();
  const hi = lang !== "en";
  const navigate = useNavigate();
  const [gm, setGm] = useState<GuideMode>(() => readGuideMode());
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  /** phones only: the guide is folded to one short row until tapped */
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [tab]);
  const stopRef = useRef<(() => void) | null>(null);
  const L = (en: string, h: string) => (hi ? h : en);
  const go = useCallback((t: Tab) => { void navigate({ to: "/app", search: { tab: t } as never }); }, [navigate]);
  const done = moduleDone(c);
  const nextOf = (t: Tab): ModuleId | null => { const i = t === "overview" ? -1 : MODULES.indexOf(t); return MODULES[i + 1] ?? null; };
  const firstOpen = MODULES.find((m) => !done[m]) ?? null;

  const script = ((): Script => {
    const issues = detectIssues(c);
    if (tab === "overview") {
      const intro = L("Hello, I am Saathi. I will guide you one step at a time. ", "नमस्ते, मैं साथी हूँ। मैं आपको एक-एक क़दम में बताऊँगा। ");
      const probs = issues.length ? L(`Your case has ${issues.length} problems to sort out. `, `आपके केस में ${issues.length} रुकावटें हैं। `) : "";
      if (!firstOpen) return { text: intro + probs + L("All steps are done. You can print or share the case packet.", "सब क़दम पूरे हैं। अब केस पैकेट प्रिंट या शेयर करें।"), action: { label: L("Open the packet", "पैकेट खोलें"), run: () => go("approve") } };
      const s = STEP[firstOpen];
      return { text: intro + probs + L(`Your next step: ${s.en}. Say “next” or press the button.`, `आपका अगला क़दम: ${s.hi}। “आगे” बोलें या बटन दबाएँ।`), action: { label: hi ? s.cta.hi : s.cta.en, run: () => go(firstOpen) }, target: "next" };
    }
    if (tab === "scan") {
      if (mode === "guest") return { text: L("This is the sample family, so photos can’t be added. To read your own papers, sign in first. Say “next” to see the family.", "यह नमूना परिवार है, इसलिए यहाँ फ़ोटो नहीं जुड़ती। अपने काग़ज़ पढ़ने के लिए पहले साइन इन करें। परिवार देखने के लिए “आगे” बोलें।"), action: { label: L("Next: family", "आगे: परिवार"), run: () => go("family") } };
      return { text: L("Take a clear photo of your Jamabandi. Keep the paper flat, in daylight, with the whole page in view. Then press the green button.", "अपनी जमाबंदी की साफ़ फ़ोटो लें। काग़ज़ सीधा रखें, रोशनी में, पूरा पन्ना दिखे। फिर हरा बटन दबाएँ।"), action: { label: L("Take the photo", "फ़ोटो लें"), run: () => window.dispatchEvent(new CustomEvent("saathi:photo")) }, target: "scan-photo" };
    }
    if (tab === "family") {
      const n = c.heirs.length;
      return { text: L(`Add everyone in the family, one question at a time. Include daughters, married or not. ${n ? `${n} people are added so far.` : ""} Say “add” to start.`, `परिवार के सभी लोगों को जोड़ें, एक-एक सवाल में। बेटियों को भी, शादीशुदा हों तब भी। ${n ? `अभी ${n} लोग जुड़े हैं।` : ""} शुरू करने के लिए “जोड़ें” बोलें।`), action: { label: L("Add a family member", "सदस्य जोड़ें"), run: () => window.dispatchEvent(new CustomEvent("saathi:add-person")) }, target: "add-person" };
    }
    if (tab === "issues") {
      if (!issues.length) return { text: L("No problems found in your papers so far.", "अभी तक आपके काग़ज़ों में कोई रुकावट नहीं मिली।"), action: { label: L("Next", "आगे"), run: () => go("graph") } };
      const f = issues[0]!; const h = issueHi(f.id);
      return { text: L(`${issues.length} problems found. The first: ${f.title}. What to do: ${f.action}`, `${issues.length} रुकावटें मिलीं। पहली: ${h?.title ?? f.title}। क्या करें: ${h?.action ?? f.action}`), action: { label: L("Where do I go?", "कहाँ जाना है?"), run: () => go("roadmap") } };
    }
    if (tab === "roadmap") {
      const step = buildRoadmap(c).find((s) => !s.done);
      if (!step) return { text: L("All office steps are done.", "दफ़्तर के सभी क़दम पूरे हैं।") };
      return { text: L(`First: ${step.title}. Where: ${step.where}. Carry: ${step.carry.join(", ")}.`, `पहले: ${step.titleHi}। साथ ले जाएँ: ${step.carry.join(", ")}।`), action: { label: L("Next", "आगे"), run: () => go(nextOf(tab) ?? "overview") } };
    }
    const s = STEP[tab];
    const nx = nextOf(tab);
    return { text: L(`${s.en}. ${s.hintEn} Say “next” when you are ready.`, `${s.hi}। ${s.hintHi} तैयार हों तो “आगे” बोलें।`), action: nx ? { label: L(`Next: ${STEP[nx].en}`, `आगे: ${STEP[nx].hi}`), run: () => go(nx) } : { label: L("Back to home", "होम पर लौटें"), run: () => go("overview") } };
  })();

  // A saved guide preference never grants permission to speak on a new screen.
  const speaking = useSyncExternalStore(subscribeSpeech, speechSnapshot, () => false);
  const play = () => speaking ? stopSpeaking() : say(script.text, lang);
  useEffect(() => {
    return () => { stopRef.current?.(); stopSpeaking(); };
  }, [tab, lang]);
  // highlight the button the guide is talking about
  useEffect(() => {
    if (gm === "off" || !script.target) return;
    const els = [...document.querySelectorAll<HTMLElement>(`[data-guide="${script.target}"]`)];
    els.forEach((e) => e.classList.add("guide-pulse"));
    return () => els.forEach((e) => e.classList.remove("guide-pulse"));
  }, [tab, gm, script.target]);
  useEffect(() => () => { stopRef.current?.(); stopSpeaking(); }, []);

  const command = (text: string) => {
    setHeard(text);
    const hit = WORDS.find(([re]) => re.test(text))?.[1];
    if (!hit) { askSaathi(text); return; }
    if (hit === "repeat") return void say(script.text, lang);
    if (hit === "stop") return stopSpeaking();
    if (hit === "next") return script.action ? script.action.run() : go(nextOf(tab) ?? "overview");
    if (hit === "back") { const i = tab === "overview" ? 0 : MODULES.indexOf(tab); return go(i > 0 ? MODULES[i - 1]! : "overview"); }
    if (hit === "add") return tab === "family" ? window.dispatchEvent(new CustomEvent("saathi:add-person")) : go("family");
    if (hit === "photo") { if (tab === "scan") { say(L("Press the green button to open the camera.", "कैमरा खोलने के लिए हरा बटन दबाएँ।"), lang); return; } return go("scan"); }
    go(hit);
  };
  const mic = () => {
    if (listening) { stopRef.current?.(); setListening(false); return; }
    stopSpeaking();
    const stop = listen(lang, command, () => setListening(false), () => setListening(false));
    if (stop) { stopRef.current = stop; setListening(true); setHeard(""); }
  };
  const setMode = (m: GuideMode) => { setGm(m); setOpen(false); writeGuideMode(m); if (m !== "on") stopSpeaking(); };

  if (gm === "off")
    return (
      <button onClick={() => setMode("on")} className="fixed bottom-24 left-4 z-30 inline-flex h-12 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold shadow-soft lg:bottom-6 lg:left-[284px] print:hidden" data-testid="guide-on">
        <Volume2 className="h-4 w-4" /> {L("Turn on the guide", "गाइड चालू करें")}
      </button>
    );
  const micBtn = (compact: boolean) => voiceSupported() && (
    <button onClick={mic} aria-pressed={listening} aria-label={compact ? (listening ? L("Stop listening", "सुनना बंद करें") : L("Speak", "बोलें")) : undefined}
      className={cn("inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border text-sm font-semibold", compact ? "w-11 justify-center" : "px-4", listening ? "border-[#d5ee8e] bg-[#d5ee8e]/15" : "border-white/30")} data-testid="guide-mic">
      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}{!compact && (listening ? L("Listening…", "सुन रहा हूँ…") : L("Speak", "बोलें"))}
    </button>
  );
  return (
    <>
    {!open && (
      <div role="region" aria-label={L("Saathi guide", "साथी गाइड")} aria-live="polite" data-testid="saathi-guide-compact"
        className="fixed inset-x-2 bottom-[80px] z-30 flex items-center gap-2 rounded-2xl border border-primary/25 bg-[#173d2c] p-2 text-[#f7f4e8] shadow-soft sm:hidden print:hidden">
        <button onClick={() => setOpen(true)} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-expanded={false} aria-label={L("Open the guide", "गाइड खोलें")} data-testid="guide-expand">
          <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#d5ee8e] font-display text-sm font-bold text-[#173d2c]", listening && "animate-pulse")} aria-hidden>स</span>
          <span className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-snug" data-testid="guide-text-compact">{script.text}</span>
          <ChevronUp className="h-4 w-4 shrink-0 text-[#cfe3cf]" aria-hidden />
        </button>
        {script.action && <button onClick={script.action.run} className="inline-flex h-11 max-w-[42%] shrink-0 items-center gap-1 rounded-full bg-[#d5ee8e] px-3 text-sm font-bold text-[#173d2c]" data-testid="guide-action-compact"><span className="truncate">{script.action.label}</span> <ArrowRight className="h-4 w-4 shrink-0" /></button>}
        <button onClick={play} aria-label={speaking ? L("Stop reading", "पढ़ना बंद करें") : L("Play guidance", "गाइड सुनें")} aria-pressed={speaking} data-testid="guide-play-compact" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/30">{speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}</button>
        {micBtn(true)}
      </div>
    )}
    <div role="region" aria-label={L("Saathi guide", "साथी गाइड")} aria-live="polite" data-testid="saathi-guide"
      className={cn(open ? "flex" : "hidden sm:flex", "fixed inset-x-3 bottom-[84px] z-30 flex-col rounded-3xl border border-primary/25 bg-[#173d2c] p-3 pr-11 text-[#f7f4e8] shadow-soft lg:inset-x-auto lg:bottom-6 lg:left-[284px] lg:w-[min(640px,calc(100vw-320px))] print:hidden")}>
      <div className="absolute right-2 top-2 flex flex-col gap-1">
        <button onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-full text-[#cfe3cf] hover:bg-white/10 sm:hidden" aria-label={L("Fold the guide", "गाइड छोटा करें")} data-testid="guide-collapse"><ChevronDown className="h-4 w-4" /></button>
        <button onClick={() => setMode("off")} className="grid h-8 w-8 place-items-center rounded-full text-[#cfe3cf] hover:bg-white/10" aria-label={L("Hide the guide", "गाइड छिपाएँ")} data-testid="guide-off"><X className="h-4 w-4" /></button>
      </div>
      <div className="flex items-start gap-3">
        <span className={cn("mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#d5ee8e] font-display text-lg font-bold text-[#173d2c]", listening && "animate-pulse")} aria-hidden>स</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-snug md:text-base" data-testid="guide-text">{script.text}</p>
          {heard && <p className="mt-1 text-xs text-[#cfe3cf]">{L("You said:", "आपने कहा:")} “{heard}”</p>}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {script.action && <button onClick={script.action.run} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#d5ee8e] px-4 text-sm font-bold text-[#173d2c]" data-testid="guide-action">{script.action.label} <ArrowRight className="h-4 w-4" /></button>}
            {micBtn(false)}
            <button onClick={play} className="inline-flex h-11 items-center gap-1.5 rounded-full border border-white/30 px-3 text-sm font-semibold" aria-label={speaking ? L("Stop reading", "पढ़ना बंद करें") : L("Play guidance", "गाइड सुनें")} aria-pressed={speaking} data-testid="guide-play">{speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}<span className="hidden sm:inline">{speaking ? L("Stop", "रोकें") : L("Play", "सुनें")}</span></button>
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
