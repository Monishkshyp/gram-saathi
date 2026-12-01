import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useCase } from "@/lib/case/store";
import { cn } from "@/lib/utils";

type Msgs = { en: string[]; hi: string[] };

const SIGNED_OUT: Msgs = {
  en: ["Namaste! I'm Sahayak. Log in and I'll answer questions about your land papers.", "Click me to see how I can help.", "Land record confusing? Log in and ask me!"],
  hi: ["नमस्ते! मैं सहायक हूँ। लॉगिन करें, मैं आपके ज़मीन के काग़ज़ों पर सवालों के जवाब दूँगा।", "मुझ पर क्लिक करें, देखें मैं कैसे मदद करता हूँ।"],
};
const BY_TAB: Record<string, Msgs> = {
  overview: { en: ["Hi, I'm Sahayak! Not sure what to do next? Click me.", "Your next step is the green card. Stuck? Ask me!"], hi: ["नमस्ते, मैं सहायक! आगे क्या करें, पता नहीं? मुझ पर क्लिक करें।"] },
  scan: { en: ["Can't read a field? Click me and ask!", "Upload one paper, I'll help you check it."], hi: ["कोई जानकारी समझ नहीं आई? मुझसे पूछें!"] },
  family: { en: ["Not sure who counts as an heir? Ask me!"], hi: ["वारिस कौन होगा, पक्का नहीं? मुझसे पूछें!"] },
  issues: { en: ["A problem looks scary? Click me, I'll explain it simply."], hi: ["कोई रुकावट डरावनी लग रही है? मैं सरल भाषा में समझाऊँगा।"] },
  graph: { en: ["Confused by the family tree? Ask me!"], hi: ["परिवार का पेड़ समझ नहीं आया? मुझसे पूछें!"] },
  roadmap: { en: ["Which office should I visit first? Ask me!"], hi: ["पहले कौन-से दफ़्तर जाएँ? मुझसे पूछें!"] },
  schemes: { en: ["Wondering if you qualify for PMAY-G? Ask me!"], hi: ["PMAY-G मिलेगा या नहीं? मुझसे पूछें!"] },
  money: { en: ["Numbers confusing? Click me, I'll explain the gap."], hi: ["हिसाब उलझा है? मैं कमी समझा दूँगा।"] },
  value: { en: ["What is circle rate? Ask me!"], hi: ["सर्कल रेट क्या है? मुझसे पूछें!"] },
  approve: { en: ["Ready to print? Ask me what to carry."], hi: ["प्रिंट के लिए तैयार? पूछें क्या ले जाना है।"] },
};

/** A friendly, formal helper drawn for GramSaathi (flat style; an original figure, not a copy of any existing mascot). */
function Doodle({ waving, looking }: { waving: boolean; looking: boolean }) {
  const ink = "#1c2b24";
  return (
    <svg viewBox="0 0 100 124" className="sah-svg" aria-hidden="true" focusable="false">
      {/* jacket */}
      <path d="M6 124 C6 96 26 84 50 84 C74 84 94 96 94 124 Z" fill="#245b40" />
      <path d="M36 85 L50 104 L64 85 Z" fill="#fffdf3" />
      <path d="M50 104 L50 124" stroke="#1a4a33" strokeWidth="2" />
      <circle cx="70" cy="103" r="6" fill="#d5ee8e" />
      <text x="70" y="106.6" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#1a3e2d" fontFamily="Mukta, sans-serif">स</text>
      {/* waving arm */}
      <g className={cn("sah-arm", waving && "is-waving")}>
        <path d="M82 104 C94 96 98 84 95 70" fill="none" stroke="#245b40" strokeWidth="11" strokeLinecap="round" />
        <circle cx="95" cy="64" r="7.5" fill="#e3ab80" />
      </g>
      {/* neck, head */}
      <rect x="43" y="72" width="14" height="16" rx="5" fill="#d99c70" />
      <ellipse cx="50" cy="52" rx="21" ry="24" fill="#e8b48a" />
      <circle cx="29.5" cy="54" r="4.5" fill="#e3ab80" />
      <circle cx="70.5" cy="54" r="4.5" fill="#e3ab80" />
      {/* hair */}
      <path d="M28 50 C26 27 40 20 52 20 C67 20 75 31 72 50 C69 41 60 36 50 36 C41 36 33 41 28 50 Z" fill={ink} />
      {/* glasses */}
      <g fill="none" stroke={ink} strokeWidth="1.7">
        <circle cx="41.5" cy="53" r="7" />
        <circle cx="58.5" cy="53" r="7" />
        <path d="M48.5 52.5 H51.5" />
      </g>
      <g className={cn("sah-pupils", looking && "is-looking")}>
        <circle cx="41.5" cy="53.5" r="2.5" fill={ink} />
        <circle cx="58.5" cy="53.5" r="2.5" fill={ink} />
      </g>
      <path d="M43 64 Q50 70 57 64" fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const MAX_APPEARANCES = 6;

export function SahayakDoodle({ open, onOpen }: { open: boolean; onOpen: () => void }) {
  const { user, mode, lang } = useCase();
  const loc = useLocation();
  const hi = lang === "hi";
  const tab = new URLSearchParams(loc.searchStr ?? "").get("tab") ?? "overview";
  const signedIn = !!user && mode === "account";
  const list = useMemo(() => {
    if (!signedIn) return SIGNED_OUT;
    if (loc.pathname.startsWith("/app")) return BY_TAB[tab] ?? BY_TAB.overview;
    return { en: ["Hi, I'm Sahayak! Click me, I can help with your case."], hi: ["नमस्ते, मैं सहायक हूँ! मुझ पर क्लिक करें।"] };
  }, [signedIn, loc.pathname, tab]);
  const texts = hi ? list.hi : list.en;

  const [pop, setPop] = useState(false); // fully out with a speech bubble
  const [gone, setGone] = useState(true); // completely off-screen
  const [still, setStill] = useState(true); // no sliding while it is moved to the other side
  const [side, setSide] = useState<"right" | "left">("right");
  const [sneak, setSneak] = useState(false);
  const [idx, setIdx] = useState(0);
  const timers = useRef<number[]>([]);
  const appearances = useRef(0);
  const sideRef = useRef<"right" | "left">("right");

  const later = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };
  const clearAll = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };

  // Slide out of sight on the current side, hop to the other side unseen, then come back in (slowly, "sneaking", after the first time).
  const appear = (after: number, withSneak: boolean) => {
    later(after, () => {
      if (appearances.current >= MAX_APPEARANCES) { setGone(false); setPop(false); return; }
      appearances.current += 1;
      setPop(false);
      setGone(true);
      later(850, () => {
        const next = appearances.current === 1 ? "right" : sideRef.current === "right" ? "left" : "right";
        sideRef.current = next;
        setStill(true);
        setSide(next);
        setSneak(withSneak);
        setIdx((i) => i + 1);
        later(80, () => {
          setStill(false);
          setGone(false);
          later(withSneak ? 1300 : 0, () => setPop(true));
          later((withSneak ? 1300 : 0) + 10000, () => { setPop(false); appear(18000, true); });
        });
      });
    });
  };

  useEffect(() => {
    clearAll();
    if (open) { setPop(false); return; }
    appear(loc.pathname === "/" ? 15000 : 3000, false); // on the home page the film-like hero scene already shows Sahayak, so the edge doodle waits for one full loop
    return clearAll;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, loc.pathname, tab]);

  if (open) return null;
  const msg = texts[idx % texts.length] ?? texts[0];
  const shut = () => { clearAll(); setPop(false); setGone(true); appear(5100 + Math.random() * 2000, true); };

  return (
    <div
      className={cn("sah print:hidden", side === "left" ? "sah-left" : "sah-right", pop && "is-pop", gone && "is-gone", sneak && "is-sneak", still && "is-still")}
      data-testid="sahayak-doodle"
    >
      <div className="sah-bubble" role="status" aria-live="off" hidden={!pop}>
        <span>{msg}</span>
        <button type="button" onClick={shut} className="sah-x" aria-label={hi ? "बंद करें" : "Close this message"}>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <button
        type="button"
        onClick={onOpen}
        onFocus={() => { if (!gone) setPop(true); }}
        className="sah-btn"
        aria-label="Open Sahayak"
        title={hi ? "सहायक से पूछें" : "Ask Sahayak"}
        tabIndex={gone ? -1 : 0}
      >
        <Doodle waving={pop} looking={sneak && !pop} />
      </button>
    </div>
  );
}
