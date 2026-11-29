import { lazy, Suspense, useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, FileScan, Home as HomeIcon, Landmark, Mic, ShieldCheck, Volume2 } from "lucide-react";
import { AppLink } from "@/components/nav";
import { INDICATORS, MODULE_INFO, SOURCES, TRUST } from "@/components/site/data";
import { useCase } from "@/lib/case/store";
import { cn } from "@/lib/utils";
import { HomeNav } from "./HomeNav";

// The map carries ~70 KB of state outlines; load it only when the home page is shown.
const IndiaMap = lazy(() => import("./IndiaMap").then((m) => ({ default: m.IndiaMap })));

const COPY = {
  en: {
    kicker: "Digital village assistant · Land records · Housing · India",
    l1: "Your land.",
    l2: "Your home.",
    l3: "Your rights.",
    em: "made clear, in one place.",
    sub: "Scan a land record, see who it names, find what's blocking the family, and plan the path to a pucca house — in your preferred language.",
    stat: "Records of Rights are digitised. Families still can't read them.",
  },
  hi: {
    kicker: "डिजिटल ग्राम सहायक · भूमि रिकॉर्ड · आवास · भारत",
    l1: "आपकी ज़मीन।",
    l2: "आपका घर।",
    l3: "आपके अधिकार।",
    em: "सब साफ़, एक जगह।",
    sub: "भूमि रिकॉर्ड स्कैन करें, देखें उसमें किसका नाम है, परिवार की रुकावटें जानें और पक्के घर का रास्ता बनाएँ — अपनी भाषा में।",
    stat: "रिकॉर्ड डिजिटल हो गए। परिवार अब भी उन्हें पढ़ नहीं पाते।",
  },
};

function PlotLines() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-70" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <g fill="none" stroke="var(--leaf)" strokeWidth="1.4" strokeDasharray="6 8">
        <path d="M120 180 L520 120 L640 420 L260 520 Z">
          <animate attributeName="stroke-dashoffset" from="0" to="-140" dur="6s" repeatCount="indefinite" />
        </path>
        <path d="M640 420 L1040 360 L1120 700 L700 760 Z">
          <animate attributeName="stroke-dashoffset" from="0" to="140" dur="7s" repeatCount="indefinite" />
        </path>
        <path d="M1040 360 L1460 300 L1520 640 L1120 700 Z" />
        <path d="M260 520 L700 760 L560 980 L140 900 Z" />
      </g>
      <g fill="var(--leaf)">
        <circle cx="640" cy="420" r="5" />
        <circle cx="1040" cy="360" r="5" />
        <circle cx="1120" cy="700" r="5" />
      </g>
      <g fontFamily="IBM Plex Mono" fontSize="13" fill="var(--leaf)">
        <text x="660" y="410">KHASRA 112//5/2</text>
        <text x="1060" y="350">0.800 HA</text>
        <text x="1140" y="690">MUTATION · PENDING</text>
      </g>
    </svg>
  );
}

export function Home() {
  const { lang, t } = useCase();
  const c = COPY[lang === "hi" ? "hi" : "en"];
  const deva = lang === "hi";
  const [filter, setFilter] = useState<"all" | "land" | "registration">("all");
  const list = useMemo(() => INDICATORS.filter((i) => filter === "all" || i.group === filter), [filter]);
  const [active, setActive] = useState(0);
  const current = list[active] ?? list[0];

  return (
    <div className="night min-h-screen">
      <HomeNav />

      {/* HERO */}
      <section id="top" className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden pb-10 pt-32">
        <div className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/40 to-background" />
        <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/30 to-transparent" />
        <PlotLines />

        <div className="relative mx-auto w-full max-w-[1400px] px-5 md:px-8">
          <p className="mb-8 font-mono text-[11px] uppercase tracking-[0.25em] text-primary">{c.kicker}</p>
          <div className="grid items-end gap-10 lg:grid-cols-[1fr_auto]">
            <h1 className={cn("font-display font-extrabold uppercase leading-[0.85] tracking-[-0.04em]", deva ? "font-deva text-[clamp(3rem,9vw,8rem)] normal-case leading-[1]" : "text-[clamp(3.4rem,11vw,10.5rem)]")}>
              <span className="block animate-rise">{c.l1}</span>
              <span className="block animate-rise [animation-delay:120ms]">{c.l2}</span>
              <span className="block animate-rise text-outline [animation-delay:240ms]">{c.l3}</span>
              <span className={cn("mt-4 block animate-rise font-serif text-[0.42em] font-normal normal-case italic leading-none tracking-normal text-primary [animation-delay:360ms]", deva && "font-deva not-italic")}>
                {c.em}
              </span>
            </h1>
            <div className="hidden max-w-[260px] animate-rise text-right [animation-delay:500ms] lg:block">
              <p className="font-display text-7xl font-bold leading-none text-primary">40.19<span className="text-3xl"> cr</span></p>
              <p className={cn("mt-3 font-mono text-[11px] uppercase leading-relaxed tracking-widest text-muted-foreground", deva && "font-deva normal-case tracking-normal text-sm")}>{c.stat}</p>
            </div>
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
            </div>
          </div>
        </div>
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
            { side: "clarity", title: t("landClarity"), lead: "Understand who owns the land, who should inherit, and what to fix.", Icon: Landmark },
            { side: "home", title: t("landToHome"), lead: "Turn clear land into a home — schemes, money gaps and family approval.", Icon: HomeIcon },
          ] as const).map((p) => (
            <article key={p.side} className="group relative overflow-hidden rounded-[2rem] border border-border bg-card">
              <div className="relative h-64 overflow-hidden bg-secondary/20" />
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
            <div key={x.k} className="bg-background p-8">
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
            <div key={x.title} className="rounded-[1.5rem] border border-border p-7">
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
        <div className="relative mx-auto max-w-[1400px] overflow-hidden rounded-[2.5rem] bg-primary px-8 py-20 text-primary-foreground md:px-16 md:py-28">
          <p className="font-deva text-2xl opacity-70">एक काग़ज़ से शुरू करें</p>
          <h2 className="mt-2 font-display text-6xl font-extrabold uppercase leading-[0.9] tracking-[-0.04em] md:text-[8rem]">
            Start with <span className="font-serif font-normal normal-case italic">one paper.</span>
          </h2>
          <div className="mt-10 flex flex-wrap gap-3">
            <AppLink dest={{ to: "/login", guest: true }} className="inline-flex h-14 items-center gap-2 rounded-full bg-primary-foreground px-8 text-lg font-semibold text-primary transition-transform hover:-translate-y-0.5">
              {t("guest")} <ArrowRight className="h-5 w-5" />
            </AppLink>
            <AppLink dest={{ to: "/login" }} className="inline-flex h-14 items-center rounded-full border border-primary-foreground/40 px-8 text-lg font-semibold">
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