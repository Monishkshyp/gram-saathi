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

/** Hand-drawn helper in the spirit of the "paheli" corner characters: an original figure, not a copy of any existing mascot. */
function Doodle({ waving }: { waving: boolean }) {
  const ink = "#1a3e2d";
  return (
    <svg viewBox="0 0 140 170" className="sah-svg" aria-hidden="true" focusable="false">
      <g stroke={ink} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        {/* kurta */}
        <path d="M22 170 C22 128 40 112 70 112 C100 112 118 128 118 170 Z" fill="#8fd16b" />
        <path d="M70 112 L70 150" fill="none" strokeWidth="2.4" />
        <circle cx="70" cy="126" r="2.2" fill={ink} stroke="none" />
        <circle cx="70" cy="140" r="2.2" fill={ink} stroke="none" />
        {/* gamchha scarf */}
        <path d="M44 114 C58 126 82 126 96 114 L100 124 C84 138 56 138 40 124 Z" fill="#f4b73f" />
        {/* paper in the left hand */}
        <g className="sah-paper">
          <rect x="6" y="104" width="30" height="38" rx="3" fill="#fffdf3" transform="rotate(-12 21 123)" />
          <path d="M12 116 H30 M12 124 H30 M12 132 H24" fill="none" strokeWidth="2" transform="rotate(-12 21 123)" />
        </g>
        {/* waving arm */}
        <g className={cn("sah-arm", waving && "is-waving")}>
          <path d="M104 126 C118 112 124 96 120 80" fill="none" strokeWidth="9" stroke={ink} />
          <path d="M104 126 C118 112 124 96 120 80" fill="none" strokeWidth="4" stroke="#8fd16b" />
          <circle cx="120" cy="76" r="9" fill="#f2b98a" />
        </g>
        {/* neck + head */}
        <path d="M62 106 H78 V116 H62 Z" fill="#f2b98a" />
        <ellipse cx="70" cy="70" rx="36" ry="38" fill="#f2b98a" />
        {/* ears */}
        <circle cx="34" cy="74" r="6" fill="#f2b98a" />
        <circle cx="106" cy="74" r="6" fill="#f2b98a" />
        {/* turban */}
        <path d="M32 58 C30 30 52 16 72 16 C94 16 110 32 108 58 C96 48 80 44 70 44 C58 44 44 48 32 58 Z" fill="#f4b73f" />
        <path d="M40 50 C56 34 86 32 102 48 M46 38 C62 28 84 28 98 38" fill="none" strokeWidth="2.2" />
        <path d="M104 40 C122 36 128 52 120 62 C114 56 110 52 104 52" fill="#f4b73f" />
        {/* face */}
        <g className="sah-eyes">
          <ellipse cx="55" cy="72" rx="4.6" ry="6" fill={ink} stroke="none" />
          <ellipse cx="85" cy="72" rx="4.6" ry="6" fill={ink} stroke="none" />
          <circle cx="56.6" cy="69.8" r="1.5" fill="#fff" stroke="none" />
          <circle cx="86.6" cy="69.8" r="1.5" fill="#fff" stroke="none" />
        </g>
        <path d="M54 88 C60 100 80 100 86 88 C78 92 62 92 54 88 Z" fill="#fff" />
        <path d="M48 62 C52 58 58 58 61 61 M79 61 C82 58 88 58 92 62" fill="none" strokeWidth="2.4" />
        <circle cx="46" cy="84" r="5" fill="#ef8a6b" stroke="none" opacity=".55" />
        <circle cx="94" cy="84" r="5" fill="#ef8a6b" stroke="none" opacity=".55" />
        {/* moustache */}
        <path d="M58 82 C64 78 68 80 70 83 C72 80 76 78 82 82" fill="none" strokeWidth="2.6" />
      </g>
    </svg>
  );
}

const SEEN = "gs-sahayak-quiet";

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

  const [pop, setPop] = useState(false);
  const [side, setSide] = useState<"right" | "left">("right");
  const [idx, setIdx] = useState(0);
  const [quiet, setQuiet] = useState(() => {
    try { return sessionStorage.getItem(SEEN) === "1"; } catch { return false; }
  });
  const rounds = useRef(0);

  // Pop out, talk for a while, tuck back in; a few rounds only, then it just peeks and waits to be clicked.
  useEffect(() => {
    if (open || quiet) { setPop(false); return; }
    let t1: number, t2: number, alive = true;
    const cycle = (delay: number) => {
      t1 = window.setTimeout(() => {
        if (!alive || rounds.current >= 4) return;
        rounds.current += 1;
        setIdx((i) => (i + 1) % Math.max(texts.length, 1));
        setSide((s) => (rounds.current % 2 === 0 ? (s === "right" ? "left" : "right") : s));
        setPop(true);
        t2 = window.setTimeout(() => { setPop(false); cycle(28000); }, 10000);
      }, delay);
    };
    cycle(rounds.current === 0 ? 3000 : 12000);
    return () => { alive = false; window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [open, quiet, texts.length, loc.pathname, tab]);

  if (open) return null;
  const msg = texts[idx % texts.length] ?? texts[0];
  const shut = () => { setQuiet(true); setPop(false); try { sessionStorage.setItem(SEEN, "1"); } catch { /* private mode */ } };

  return (
    <div className={cn("sah print:hidden", side === "left" ? "sah-left" : "sah-right", pop && "is-pop")} data-testid="sahayak-doodle">
      <div className="sah-bubble" role="status" aria-live="off" hidden={!pop}>
        <span>{msg}</span>
        <button type="button" onClick={shut} className="sah-x" aria-label={hi ? "सहायक को शांत करें" : "Stop Sahayak popping up"}>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <button
        type="button"
        onClick={onOpen}
        onMouseEnter={() => !quiet && setPop(true)}
        onFocus={() => setPop(true)}
        className="sah-btn"
        aria-label="Open Sahayak"
        title={hi ? "सहायक से पूछें" : "Ask Sahayak"}
      >
        <Doodle waving={pop} />
      </button>
    </div>
  );
}
