import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useCase } from "@/lib/case/store";
import { cn } from "@/lib/utils";

// Chapters follow the 10-second film: the paper nobody can read, someone sits down to explain it, then the GramSaathi name.
const CHAPTERS = [
  { from: 0, en: "A land paper nobody at home can read.", hi: "ज़मीन का काग़ज़, जिसे घर में कोई पढ़ नहीं पाता।" },
  { from: 3, en: "Someone sits down and explains it, in plain words.", hi: "कोई साथ बैठकर सरल भाषा में समझाता है।" },
  { from: 6.5, en: "GramSaathi does that for every family.", hi: "GramSaathi हर परिवार के लिए यही करता है।" },
];

export function StoryVideo() {
  const { lang } = useCase();
  const hi = lang === "hi";
  const ref = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [dur, setDur] = useState(10);
  const [userPaused, setUserPaused] = useState(false);
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  // Plays while on screen (muted, looping), pauses when scrolled away or when the person pauses it.
  useEffect(() => {
    const v = ref.current;
    const el = box.current;
    if (!v || !el || reduce || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting && !userPaused) void v.play().catch(() => undefined);
        else v.pause();
      },
      { threshold: 0.45 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduce, userPaused]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) { setUserPaused(false); void v.play().catch(() => undefined); } else { setUserPaused(true); v.pause(); }
  };
  const active = CHAPTERS.reduce((a, c, i) => (t >= c.from ? i : a), 0);

  return (
    <section id="story" className="mx-auto max-w-[1400px] px-5 pt-24 md:px-8 md:pt-32" aria-labelledby="story-h">
      <div className="grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-primary">{hi ? "एक कहानी" : "A short story"}</p>
          <h2 id="story-h" className="mt-3 font-display text-4xl font-bold leading-[1] tracking-tight md:text-6xl">
            {hi ? "काग़ज़ तो है। " : "The paper is there. "}
            <span className="font-serif font-normal italic text-primary">{hi ? "समझ कौन दे?" : "Who explains it?"}</span>
          </h2>
          <p className={cn("mt-5 max-w-md text-muted-foreground", hi && "font-deva")}>
            {hi
              ? "हर परिवार के पास ज़मीन के काग़ज़ हैं, पर उन्हें समझाने वाला हर बार नहीं मिलता। GramSaathi वही साथी बनने की कोशिश है।"
              : "Almost every family holds land papers. Few have someone to sit beside them and explain. GramSaathi is built to be that someone."}
          </p>
          <ol className="mt-8 space-y-3" aria-label={hi ? "कहानी के पड़ाव" : "Story chapters"}>
            {CHAPTERS.map((c, i) => (
              <li key={c.from} className={cn("flex items-start gap-3 transition-opacity duration-500", i === active ? "opacity-100" : "opacity-75")}>
                <span className={cn("mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold transition-colors", i === active ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground")}>{i + 1}</span>
                <span className={cn("text-lg font-medium", hi && "font-deva")}>{hi ? c.hi : c.en}</span>
              </li>
            ))}
          </ol>
        </div>

        <figure ref={box} className="relative overflow-hidden rounded-[2rem] bg-[#102f24] shadow-soft" data-testid="story-video">
          <video
            ref={ref}
            className="aspect-video w-full object-cover"
            src="/media/gramsaathi-story.mp4"
            poster="/media/gramsaathi-story-poster.jpg"
            muted={muted}
            loop
            playsInline
            preload="metadata"
            aria-label={hi ? "छोटी फ़िल्म: एक किसान को ज़मीन का काग़ज़ समझाया जा रहा है" : "Short film: a farmer is helped to understand his land paper"}
            onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDur(e.currentTarget.duration || 10)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent p-5 pt-16 md:p-7">
            <p key={active} className={cn("max-w-xl animate-rise font-display text-xl font-semibold leading-snug text-white md:text-2xl", hi && "font-deva")}>
              {hi ? CHAPTERS[active]?.hi : CHAPTERS[active]?.en}
            </p>
            <div className="mt-4 flex gap-1.5" aria-hidden="true">
              {CHAPTERS.map((c, i) => {
                const end = CHAPTERS[i + 1]?.from ?? dur;
                const pct = t >= end ? 100 : t < c.from ? 0 : ((t - c.from) / (end - c.from)) * 100;
                return (
                  <span key={c.from} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                    <span className="block h-full rounded-full bg-[#d5ee8e]" style={{ width: `${pct}%` }} />
                  </span>
                );
              })}
            </div>
          </div>
          <div className="absolute right-4 top-4 flex gap-2">
            <button type="button" onClick={toggle} aria-label={playing ? (hi ? "रोकें" : "Pause film") : hi ? "चलाएँ" : "Play film"} className="grid h-10 w-10 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/65">
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button type="button" onClick={() => setMuted((m) => !m)} aria-pressed={!muted} aria-label={muted ? (hi ? "आवाज़ चालू करें" : "Turn sound on") : hi ? "आवाज़ बंद करें" : "Turn sound off"} className="grid h-10 w-10 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/65">
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </figure>
      </div>
      <p className="mt-3 text-right text-xs text-muted-foreground">{hi ? "चित्रण के लिए AI से बनी फ़िल्म; असली परिवार नहीं।" : "Illustrative film made with AI; not real people or a real family."}</p>
    </section>
  );
}
