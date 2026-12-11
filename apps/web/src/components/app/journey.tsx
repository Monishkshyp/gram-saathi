import { ArrowLeft, ArrowRight, BadgeCheck, Check, FileScan, Network, Route, Scale, TriangleAlert, Users, Wallet, Landmark } from "lucide-react";
import type { ComponentType } from "react";
import { AppLink } from "@/components/nav";
import { MODULES, type ModuleId } from "@/lib/case/progress";
import { cn } from "@/lib/utils";

/** The nine screens grouped into the two things a family actually wants to do, each phrased as the question they are asking. */
export const PATHS = [
  { id: "clarity", en: "1 · Understand my land", hi: "1 · मेरी ज़मीन समझें", steps: ["scan", "family", "issues", "graph", "roadmap"] as ModuleId[] },
  { id: "home", en: "2 · Plan my home", hi: "2 · मेरा घर बनाएँ", steps: ["schemes", "money", "value", "approve"] as ModuleId[] },
] as const;

export const STEP: Record<ModuleId, { Icon: ComponentType<{ className?: string }>; en: string; hi: string; hintEn: string; hintHi: string; cta: { en: string; hi: string } }> = {
  scan: { Icon: FileScan, en: "Read my land record", hi: "ज़मीन का रिकॉर्ड पढ़ें", hintEn: "Take a photo or upload the PDF. You check every field.", hintHi: "फ़ोटो या PDF डालें। हर जानकारी आप जाँचते हैं।", cta: { en: "Add my record", hi: "रिकॉर्ड जोड़ें" } },
  family: { Icon: Users, en: "Who is in the family?", hi: "परिवार में कौन है?", hintEn: "Add the owner and the heirs, alive or away.", hintHi: "मालिक और वारिस जोड़ें, जीवित या बाहर।", cta: { en: "Add family", hi: "परिवार जोड़ें" } },
  issues: { Icon: TriangleAlert, en: "What is blocking us?", hi: "क्या रुकावट है?", hintEn: "Problems found in the record, with what to do.", hintHi: "रिकॉर्ड की दिक़्क़तें और उनका हल।", cta: { en: "See the problems", hi: "रुकावटें देखें" } },
  graph: { Icon: Network, en: "Who should inherit?", hi: "वारिस कौन होगा?", hintEn: "A simple family tree with each share.", hintHi: "परिवार का पेड़ और हर किसी का हिस्सा।", cta: { en: "See family tree", hi: "पेड़ देखें" } },
  roadmap: { Icon: Route, en: "Where do I go, what do I carry?", hi: "कहाँ जाना है, क्या ले जाना है?", hintEn: "Office to visit and papers to take. Read aloud in Hindi.", hintHi: "कौन-सा दफ़्तर और कौन-से काग़ज़। हिंदी में सुनें।", cta: { en: "Open my checklist", hi: "सूची खोलें" } },
  schemes: { Icon: Landmark, en: "Can I get a housing scheme?", hi: "क्या आवास योजना मिल सकती है?", hintEn: "A first check against PMAY-G rules.", hintHi: "PMAY-G नियमों से पहली जाँच।", cta: { en: "Check house schemes", hi: "आवास योजना जाँचें" } },
  money: { Icon: Wallet, en: "How much will it cost?", hi: "कितना खर्च आएगा?", hintEn: "Spend vs instalments, and the gap to cover.", hintHi: "खर्च बनाम किस्तें, और कमी कितनी।", cta: { en: "Plan the money", hi: "पैसे का हिसाब" } },
  value: { Icon: Scale, en: "What is the land worth?", hi: "ज़मीन की क़ीमत कितनी है?", hintEn: "Circle-rate reference, kept apart from market price.", hintHi: "सर्कल रेट का संदर्भ, बाज़ार भाव से अलग।", cta: { en: "See the value", hi: "क़ीमत देखें" } },
  approve: { Icon: BadgeCheck, en: "Get family OK and print", hi: "परिवार की मंज़ूरी और प्रिंट", hintEn: "Everyone agrees, then print or share the case packet.", hintHi: "सब सहमत हों, फिर पैकेट प्रिंट या शेयर करें।", cta: { en: "Finish and print", hi: "पूरा करें और प्रिंट" } },
};

export const label = (s: { en: string; hi: string }, hi: boolean) => (hi ? s.hi : s.en);

/** First screen the family has not finished, in the order of the journey. */
export function nextStep(done: Record<ModuleId, boolean>): ModuleId | null {
  return MODULES.find((m) => !done[m]) ?? null;
}

/** Big "do this next" card at the top of the dashboard. */
export function NextStepCard({ done, hi }: { done: Record<ModuleId, boolean>; hi: boolean }) {
  const n = nextStep(done);
  const finished = MODULES.filter((m) => done[m]).length;
  if (!n)
    return (
      <div className="mb-6 rounded-[1.75rem] bg-primary p-6 text-primary-foreground md:p-8" data-testid="next-step">
        <p className="font-display text-2xl font-bold md:text-3xl">{hi ? "सब कदम पूरे हुए" : "All steps done"}</p>
        <p className="mt-2 opacity-80">{hi ? "अब केस पैकेट प्रिंट या शेयर करें। फ़ैसला अधिकारी और परिवार का रहता है।" : "Print or share the case packet. Decisions stay with the authorities and the family."}</p>
        <AppLink dest={{ to: "/app", tab: "approve" }} className="mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-[#d5ee8e] px-6 font-semibold text-[#1a3e2d]">{hi ? "पैकेट खोलें" : "Open the packet"} <ArrowRight className="h-4 w-4" /></AppLink>
      </div>
    );
  const s = STEP[n];
  return (
    <div className="mb-6 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#153c2d] to-[#245b40] p-6 text-[#fbf8ee] md:p-8" data-testid="next-step">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#d5ee8e]">{hi ? `अगला कदम · ${finished}/${MODULES.length} पूरे` : `Your next step · ${finished} of ${MODULES.length} done`}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#d5ee8e] text-[#1a3e2d]"><s.Icon className="h-7 w-7" /></span>
          <div>
            <p className="font-display text-2xl font-bold leading-tight md:text-3xl">{label(s, hi)}</p>
            <p className="mt-1 max-w-md text-sm opacity-80">{hi ? s.hintHi : s.hintEn}</p>
          </div>
        </div>
        <AppLink dest={{ to: "/app", tab: n }} guide="next" className="inline-flex h-13 min-h-12 items-center gap-2 rounded-full bg-[#d5ee8e] px-7 text-base font-semibold text-[#1a3e2d] transition-transform hover:-translate-y-0.5">
          {label(s.cta, hi)} <ArrowRight className="h-4 w-4" />
        </AppLink>
      </div>
    </div>
  );
}

/** The whole journey as two labelled paths of numbered cards. */
export function JourneyGrid({ done, hi }: { done: Record<ModuleId, boolean>; hi: boolean }) {
  const next = nextStep(done);
  return (
    <div className="space-y-8">
      {PATHS.map((p) => (
        <section key={p.id} aria-label={hi ? p.hi : p.en}>
          <h2 className="mb-3 font-display text-xl font-bold">{hi ? p.hi : p.en}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {p.steps.map((m) => {
              const s = STEP[m];
              return (
                <li key={m}>
                  <AppLink dest={{ to: "/app", tab: m }} className={cn("group flex h-full items-start gap-4 rounded-2xl border bg-card p-4 transition hover:-translate-y-0.5 hover:border-primary hover:shadow-soft", next === m ? "border-primary ring-2 ring-primary/20" : "border-border")}>
                    <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl", done[m] ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground")}>
                      {done[m] ? <Check className="h-5 w-5" /> : <s.Icon className="h-5 w-5" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug">{label(s, hi)}</span>
                      <span className="mt-1 block text-sm text-muted-foreground">{hi ? s.hintHi : s.hintEn}</span>
                      {next === m && <span className="mt-2 inline-block rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground">{hi ? "अगला" : "Next"}</span>}
                    </span>
                  </AppLink>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Back / Next bar at the bottom of every screen so nobody has to hunt for the sidebar. */
export function StepFooter({ tab, hi }: { tab: ModuleId; hi: boolean }) {
  const i = MODULES.indexOf(tab);
  const prev = i > 0 ? MODULES[i - 1] : null;
  const next = i < MODULES.length - 1 ? MODULES[i + 1] : null;
  return (
    <nav aria-label={hi ? "कदम" : "Steps"} className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6 print:hidden" data-testid="step-footer">
      {prev ? (
        <AppLink dest={{ to: "/app", tab: prev }} className="inline-flex h-12 items-center gap-2 rounded-full border border-border px-5 text-sm font-semibold hover:border-primary"><ArrowLeft className="h-4 w-4" /> {label(STEP[prev], hi)}</AppLink>
      ) : <AppLink dest={{ to: "/app", tab: "overview" }} className="inline-flex h-12 items-center gap-2 rounded-full border border-border px-5 text-sm font-semibold hover:border-primary"><ArrowLeft className="h-4 w-4" /> {hi ? "डैशबोर्ड" : "Dashboard"}</AppLink>}
      {next ? (
        <AppLink dest={{ to: "/app", tab: next }} className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-transform hover:-translate-y-0.5">{hi ? "अगला: " : "Next: "}{label(STEP[next], hi)} <ArrowRight className="h-4 w-4" /></AppLink>
      ) : <AppLink dest={{ to: "/app", tab: "overview" }} className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">{hi ? "डैशबोर्ड पर लौटें" : "Back to dashboard"}</AppLink>}
    </nav>
  );
}
