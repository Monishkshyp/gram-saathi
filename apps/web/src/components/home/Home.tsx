import { lazy, Suspense, useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, Camera, ClipboardCheck, FileScan, Home as HomeIcon, Landmark, Mic, Route, ShieldCheck, Users, Volume2, Wallet } from "lucide-react";
import { AppLink } from "@/components/nav";
import { INDICATORS, MODULE_INFO, SOURCES, TRUST } from "@/components/site/data";
import { useCase } from "@/lib/case/store";
import { cn } from "@/lib/utils";
import { useReveal } from "@/hooks/use-reveal";
import { HomeNav } from "./HomeNav";

// The map carries ~70 KB of state outlines; load it only when the home page is shown.
const HeroMap = lazy(() => import("./HeroMap").then((m) => ({ default: m.HeroMap })));
const HeroScene = lazy(() => import("./HeroScene").then((m) => ({ default: m.HeroScene })));
const IndiaMap = lazy(() => import("./IndiaMap").then((m) => ({ default: m.IndiaMap })));

const COPY = {
  en: {
    kicker: "Digital village assistant · Land records · Housing · India",
    l1: "Your land.",
    l2: "Your home.",
    em: "made clear, in one place.",
    sub: "Scan a land record, see who it names, find what's blocking the family, and plan the path to a pucca house — in your preferred language.",
  },
  hi: {
    kicker: "डिजिटल ग्राम सहायक · भूमि रिकॉर्ड · आवास · भारत",
    l1: "आपकी ज़मीन।",
    l2: "आपका घर।",
    em: "सब साफ़, एक जगह।",
    sub: "भूमि रिकॉर्ड स्कैन करें, देखें उसमें किसका नाम है, परिवार की रुकावटें जानें और पक्के घर का रास्ता बनाएँ — अपनी भाषा में।",
  },
};

export function Home() {
  const { lang, t } = useCase();
  useReveal();
  const c = COPY[lang === "hi" ? "hi" : "en"];
  const deva = lang === "hi";
  const [filter, setFilter] = useState<"all" | "land" | "registration">("all");
  const list = useMemo(() => INDICATORS.filter((i) => filter === "all" || i.group === filter), [filter]);
  const [active, setActive] = useState(0);
  const current = list[active] ?? list[0];

  return (
    <div className="paper min-h-screen">
      <HomeNav />

      {/* HERO */}
      <section id="top" className="hero-green relative flex flex-col justify-end overflow-hidden pb-14 pt-36">
        <Suspense fallback={null}><HeroMap dim /></Suspense>
        <Suspense fallback={null}><HeroScene /></Suspense>

        <div className="relative mx-auto w-full max-w-[1400px] px-5 md:px-8">
          <p className="mb-8 font-mono text-[11px] uppercase tracking-[0.25em] text-primary">{c.kicker}</p>
          <div>
            <h1 className={cn("font-display font-extrabold uppercase leading-[0.85] tracking-[-0.04em]", deva ? "font-deva text-[clamp(2.8rem,6.4vw,6rem)] normal-case leading-[1]" : "text-[clamp(3.2rem,6.6vw,6.5rem)]")}>
              <span className="block animate-rise">{c.l1}</span>
              <span className="block animate-rise [animation-delay:120ms]">{c.l2}</span>
              <span className={cn("mt-4 block animate-rise font-serif text-[0.42em] font-normal normal-case italic leading-none tracking-normal text-primary [animation-delay:240ms]", deva && "font-deva not-italic")}>
                {c.em}
              </span>
            </h1>
          </div>

          <div className="mt-12 grid gap-8 border-t border-border pt-8 md:grid-cols-[1.2fr_1fr] md:items-end">
            <p className={cn("max-w-xl text-lg leading-relaxed text-foreground/80", deva && "font-deva")}>{c.sub}</p>
            <div className="flex flex-wrap gap-3 md:justify-end">
              <AppLink dest={{ to: "/login", guest: true }} className="group inline-flex h-14 items-center gap-2 rounded-full bg-primary px-7 text-base font-semibold text-primary-foreground shadow-glow transition-transform hover:-translate-y-0.5">
                {t("guest")} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </AppLink>
              <AppLink dest={{ to: "/login" }} className="inline-flex h-14 items-center rounded-full border border-foreground/30 px-7 text-base font-semibold transition-colors hover:border-primary hover:text-primary">
                {t("login")}
              </AppLink>
              <AppLink dest={{ to: "/simple" }} className="inline-flex h-14 items-center gap-2 rounded-full border border-[#d5ee8e]/60 px-7 font-deva text-base font-semibold text-[#d5ee8e] transition-colors hover:bg-[#d5ee8e]/10">
                सरल हिंदी में <ArrowRight className="h-4 w-4" />
              </AppLink>
            </div>
          </div>
        </div>
      </section>

      {/* WHAT DO YOU NEED TODAY */}
      <section id="start" className="mx-auto max-w-[1400px] px-5 pt-20 md:px-8 md:pt-28" aria-labelledby="start-h">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-primary">{deva ? "शुरू करें" : "Start here"}</p>
        <h2 id="start-h" className="mt-3 max-w-3xl font-display text-4xl font-bold leading-[1] tracking-tight md:text-6xl">
          {deva ? "आज आपको क्या करना है?" : "What do you need today?"}
        </h2>
        <AppLink dest={{ to: "/simple" }} className="mt-8 flex items-center justify-between gap-4 rounded-[1.5rem] bg-[#e7f5b8] p-5 text-[#153c2d] transition hover:-translate-y-0.5 md:p-6">
          <span><span className="block font-deva text-2xl font-extrabold">सरल हिंदी में शुरू करें</span><span className="mt-1 block text-sm">{deva ? "बिना लॉगिन, बड़े बटन, आवाज़ में सुनें" : "No login, big buttons, listen in Hindi: the easiest way in"}</span></span>
          <ArrowRight className="h-7 w-7 shrink-0" />
        </AppLink>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {([
            { tab: "scan", Icon: Camera, en: "Read my land record", hi: "ज़मीन का रिकॉर्ड पढ़ें", d: "Photo or PDF in, plain words out.", dh: "फ़ोटो या PDF दें, सरल भाषा में पाएँ।" },
            { tab: "family", Icon: Users, en: "Who will inherit?", hi: "वारिस कौन होगा?", d: "Add the family, see each share.", dh: "परिवार जोड़ें, हर का हिस्सा देखें।" },
            { tab: "schemes", Icon: Landmark, en: "Can I get a house scheme?", hi: "क्या आवास योजना मिलेगी?", d: "First check against PMAY-G rules.", dh: "PMAY-G नियमों से पहली जाँच।" },
            { tab: "money", Icon: Wallet, en: "How much will it cost?", hi: "कितना खर्च आएगा?", d: "Spend, instalments and the gap.", dh: "खर्च, किस्तें और कमी।" },
          ] as const).map((x) => (
            <li key={x.tab} className="rv">
              <AppLink dest={{ to: "/app", tab: x.tab }} className="group flex h-full flex-col rounded-[1.5rem] border border-border bg-card p-6 transition hover:-translate-y-1 hover:border-primary hover:shadow-soft">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-secondary text-secondary-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><x.Icon className="h-6 w-6" /></span>
                <span className={cn("mt-6 font-display text-2xl font-bold leading-tight", deva && "font-deva")}>{deva ? x.hi : x.en}</span>
                <span className={cn("mt-2 text-sm text-muted-foreground", deva && "font-deva")}>{deva ? x.dh : x.d}</span>
                <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-primary">{deva ? "शुरू करें" : "Start"} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
              </AppLink>
            </li>
          ))}
        </ul>
        <ol className="mt-10 grid gap-4 rounded-[1.5rem] bg-secondary/60 p-6 md:grid-cols-3 md:p-8" aria-label={deva ? "तीन कदम" : "How it works"}>
          {[
            { Icon: FileScan, en: "Add your paper", hi: "काग़ज़ डालें", d: "Upload a photo or type it in. Nothing is saved unless you agree.", dh: "फ़ोटो डालें या खुद लिखें। आपकी सहमति के बिना कुछ सेव नहीं होता।" },
            { Icon: ClipboardCheck, en: "You check it", hi: "आप जाँचें", d: "Saathi reads it; you confirm every field.", dh: "साथी पढ़ता है; हर जानकारी आप पक्की करते हैं।" },
            { Icon: Route, en: "Get your path", hi: "रास्ता पाएँ", d: "Problems, papers to carry and the office to visit.", dh: "रुकावटें, ले जाने के काग़ज़ और जाने का दफ़्तर।" },
          ].map((x, i) => (
            <li key={x.en} className="flex items-start gap-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary font-display font-bold text-primary-foreground">{i + 1}</span>
              <span>
                <span className={cn("flex items-center gap-2 font-display text-xl font-semibold", deva && "font-deva")}><x.Icon className="h-5 w-5 text-primary" aria-hidden="true" /> {deva ? x.hi : x.en}</span>
                <span className={cn("mt-1 block text-sm text-muted-foreground", deva && "font-deva")}>{deva ? x.dh : x.d}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* TWO PATHS */}
      <section id="paths" className="mx-auto max-w-[1400px] px-5 py-24 md:px-8 md:py-32">
        <div className="mb-14 flex flex-wrap items-end justify-between gap-6">
          <h2 className="max-w-3xl font-display text-5xl font-bold leading-[0.95] tracking-tight md:text-7xl">
            Two problems. <span className="font-serif font-normal italic text-primary">One assistant.</span>
          </h2>
          <p className="max-w-sm text-muted-foreground">Both paths share one case — your record, your family and your papers flow from one to the other.</p>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          {([
            { side: "clarity", title: t("landClarity"), lead: "Understand who owns the land, who should inherit, and what to fix.", Icon: Landmark, img: "/img/land-clarity.jpg", alt: "A farmer and his daughter going through land records together" },
            { side: "home", title: t("landToHome"), lead: "Turn clear land into a home — schemes, money gaps and family approval.", Icon: HomeIcon, img: "/img/land-to-home.jpg", alt: "A rural house under construction with workers on the roof" },
          ] as const).map((p) => (
            <article key={p.side} className="rv group relative overflow-hidden rounded-[2rem] border border-border bg-card">
              <div className="relative aspect-[1100/580] overflow-hidden bg-secondary/20">
                <img src={p.img} alt={p.alt} width={1100} height={580} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
              </div>
              <div className="p-8 pt-2">
                <div className="flex items-center gap-3">
                  <p.Icon className="h-6 w-6 text-primary" />
                  <h3 className="font-display text-4xl font-bold tracking-tight">{p.title}</h3>
                </div>
                <p className="mt-3 max-w-md text-muted-foreground">{p.lead}</p>
                <ul className="mt-6 divide-y divide-border border-y border-border">
                  {MODULE_INFO.filter((m) => m.side === p.side).map((m) => (
                    <li key={m.id}>
                      <AppLink dest={{ to: "/app", tab: m.id }} className="grid grid-cols-[2.5rem_8rem_1fr_auto] items-center gap-3 py-3.5 text-sm transition-colors hover:text-primary">
                        <span className="font-mono text-xs text-muted-foreground">0{MODULE_INFO.indexOf(m) + 1}</span>
                        <span className="font-semibold">{t(m.id)}</span>
                        <span className="hidden text-muted-foreground sm:block">{m.desc}</span>
                        <ArrowUpRight className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-60" />
                      </AppLink>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* AGENTIC STRIP */}
      <section className="border-y border-border bg-card/40">
        <div className="mx-auto grid max-w-[1400px] gap-px bg-border md:grid-cols-4">
          {[
            { Icon: FileScan, k: "Reads documents", v: "Gemini extracts every field from a photo or PDF — with a confidence score." },
            { Icon: ShieldCheck, k: "Checks, never decides", v: "Rules flag issues with evidence. Authorities decide title & approval." },
            { Icon: Volume2, k: "Reads aloud", v: "Roadmap and answers spoken in Hindi for families who prefer listening." },
            { Icon: Mic, k: "Listens", v: "Ask Saathi by voice — Hindi, English or Hinglish." },
          ].map((x) => (
            <div key={x.k} className="rv bg-background p-8">
              <x.Icon className="h-6 w-6 text-primary" strokeWidth={1.5} />
              <p className="mt-6 font-display text-xl font-semibold">{x.k}</p>
              <p className="mt-2 text-sm text-muted-foreground">{x.v}</p>
            </div>
          ))}
        </div>
      </section>

      {/* RECORDS DATA */}
      <section className="relative overflow-hidden py-24 md:py-32">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-50" />
        <div className="relative mx-auto max-w-[1400px] px-5 md:px-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-primary">DILRMP-MIS 4.0 · as reported 11.11.2026</p>
          <h2 className="mt-4 max-w-4xl font-display text-5xl font-bold leading-[0.95] tracking-tight md:text-7xl">
            Digitised does not mean <span className="font-serif font-normal italic text-primary">done.</span>
          </h2>
          <div className="mt-14 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <div className="flex w-fit rounded-full border border-border p-1">
                {(["all", "land", "registration"] as const).map((f) => (
                  <button key={f} onClick={() => { setFilter(f); setActive(0); }} className={cn("rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition-colors", filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                    {f === "all" ? "All indicators" : f === "land" ? "Land records" : "Registration"}
                  </button>
                ))}
              </div>
              <ul key={filter} className="mt-8 space-y-1.5">
                {list.map((i, idx) => (
                  <li key={i.label}>
                    <button onMouseEnter={() => setActive(idx)} onFocus={() => setActive(idx)} onClick={() => setActive(idx)} className={cn("w-full rounded-lg px-3 py-2 text-left transition-colors", current?.label === i.label ? "bg-secondary" : "hover:bg-secondary/50")}>
                      <div className="flex justify-between gap-4 text-sm">
                        <span className={current?.label === i.label ? "" : "text-muted-foreground"}>{i.label}</span>
                        <span className="font-mono">{i.value.toFixed(1)}%</span>
                      </div>
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-secondary">
                        <div className={cn("h-full animate-grow-x rounded-full", i.value < 20 ? "bg-clay" : "bg-primary")} style={{ width: `${i.value}%`, animationDelay: `${idx * 50}ms` }} />
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            {current && (
              <aside className="flex flex-col justify-between rounded-[2rem] border border-border bg-card p-8">
                <div>
                  <p className="font-display text-[7rem] font-bold leading-none tracking-tight text-primary">
                    {current.value.toFixed(1)}<span className="text-4xl">%</span>
                  </p>
                  <p className="mt-4 font-display text-2xl font-semibold">{current.label}</p>
                  <p className="mt-2 text-muted-foreground">{current.detail}</p>
                </div>
                <div className="mt-10 border-t border-border pt-6 text-xs leading-relaxed text-muted-foreground">
                  Progress for different DILRMP components, each with its own unit. Not dispute or fraud rates.{" "}
                  <a href="https://dilrmp.gov.in/" target="_blank" rel="noreferrer" className="font-semibold text-foreground underline-offset-4 hover:underline">
                    Official dashboard ↗
                  </a>
                </div>
              </aside>
            )}
          </div>
        </div>
      </section>

      {/* SOURCES MARQUEE */}
      <section className="overflow-hidden border-y border-border py-8">
        <div className="flex w-max animate-marquee gap-10">
          {[...SOURCES, ...SOURCES, ...SOURCES].map((s, i) => (
            <a key={i} href={`https://${s.url}`} target="_blank" rel="noreferrer" className="flex shrink-0 items-baseline gap-3 font-display text-2xl text-foreground/70 transition-colors hover:text-primary">
              {s.name}
              <span className="font-mono text-xs text-muted-foreground">{s.url}</span>
              <span className="text-primary">✦</span>
            </a>
          ))}
        </div>
      </section>

      {/* TRUST */}
      <section className="mx-auto max-w-[1400px] px-5 py-24 md:px-8">
        <div className="grid gap-4 md:grid-cols-4">
          {TRUST.map((x, i) => (
            <div key={x.title} className="rv rounded-[1.5rem] border border-border p-7">
              <span className="font-mono text-xs text-primary">0{i + 1}</span>
              <p className="mt-8 font-display text-2xl font-semibold">{x.title}</p>
              <p className="mt-2 text-sm text-muted-foreground">{x.text}</p>
            </div>
          ))}
        </div>
      </section>

      <Suspense fallback={<div className="mx-auto max-w-[1400px] px-5 py-20 text-sm text-muted-foreground md:px-8" role="status">Loading map…</div>}><IndiaMap /></Suspense>

      {/* CTA */}
      <section className="px-5 pb-8 md:px-8">
        <div className="cta-green relative mx-auto max-w-[1400px] overflow-hidden rounded-[2.5rem] px-8 py-20 md:px-16 md:py-28">
          <p className="font-deva text-2xl opacity-70">एक काग़ज़ से शुरू करें</p>
          <h2 className="mt-2 font-display text-6xl font-extrabold uppercase leading-[0.9] tracking-[-0.04em] md:text-[8rem]">
            Start with <span className="font-serif font-normal normal-case italic">one paper.</span>
          </h2>
          <div className="mt-10 flex flex-wrap gap-3">
            <AppLink dest={{ to: "/login", guest: true }} className="inline-flex h-14 items-center gap-2 rounded-full bg-[#d5ee8e] px-8 text-lg font-semibold text-[#1a3e2d] transition-transform hover:-translate-y-0.5">
              {t("guest")} <ArrowRight className="h-5 w-5" />
            </AppLink>
            <AppLink dest={{ to: "/login" }} className="inline-flex h-14 items-center rounded-full border border-white/40 px-8 text-lg font-semibold">
              {t("login")}
            </AppLink>
          </div>
        </div>
      </section>
      <footer className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-5 py-10 text-sm text-muted-foreground md:px-8">
        <span className="font-display text-lg font-bold text-foreground">GramSaathi</span>
        <span>Prepares the case. Decisions stay with the authorities and the family.</span>
        <span><a href="/privacy" className="underline">Privacy</a> · © 2026</span>
      </footer>
    </div>
  );
}