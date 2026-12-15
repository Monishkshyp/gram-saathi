import { useEffect, useState } from "react";
import { CheckCircle2, Circle, Clock, ExternalLink, Phone, Printer, Square, Volume2 } from "lucide-react";
import { HELPLINES, buildRoadmap, roadmapSpeech } from "@/lib/case/roadmap";
import { say, stopSpeaking } from "@/lib/case/speech";
import { useCase } from "@/lib/case/store";
import { cn } from "@/lib/utils";
import { Btn, Disclaimer, Panel, Pill, Stat, useL } from "../ui";

const PRI = { now: { en: "Do now", hi: "अभी करें", tone: "high" }, next: { en: "Next", hi: "इसके बाद", tone: "medium" }, later: { en: "Later", hi: "बाद में", tone: "low" } } as const;

export function RoadmapModule() {
  const { c, update, lang } = useCase();
  const L = useL();
  const [speaking, setSpeaking] = useState<"en" | "hi" | null>(null);
  const steps = buildRoadmap(c).map((s) => ({ ...s, automaticDone: s.done, done: s.done || !!c.checks[`road:${s.id}`] }));
  const open = steps.filter((s) => !s.done);
  const days = open.reduce((n, s) => n + s.etaDays, 0);

  useEffect(() => () => stopSpeaking(), []);

  const play = (l: "en" | "hi") => {
    if (speaking === l) {
      stopSpeaking();
      setSpeaking(null);
      return;
    }
    if (say(roadmapSpeech(steps, l) || (l === "hi" ? "सभी कदम पूरे हैं।" : "All steps are done."), l)) {
      setSpeaking(l);
      const poll = window.setInterval(() => {
        if (!window.speechSynthesis.speaking) {
          setSpeaking(null);
          window.clearInterval(poll);
        }
      }, 500);
    }
  };

  return (
    <div className="space-y-5 print-area" data-testid="office-checklist">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden"><p className="max-w-xl text-sm leading-relaxed text-muted-foreground">{L("Review where to go and what to carry. Mark an action done only after you have actually completed it.", "कहाँ जाना है और क्या ले जाना है, जाँचें। कोई काम असल में पूरा होने के बाद ही उसे पूरा चिह्नित करें।")}</p><Btn variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" />{L("Print checklist", "सूची प्रिंट करें")}</Btn></div>
      <h2 className="hidden font-display text-2xl font-bold print:block">{L("Office visit checklist", "दफ़्तर जाने की सूची")}</h2>
      <p className="hidden text-sm print:block">{c.record.village.value} · {L("Khasra / survey number", "खसरा / सर्वे नंबर")}: {c.record.khasra.value}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={L("Steps left", "बचे कदम")} value={`${open.length} / ${steps.length}`} />
        <Stat label={L("Rough time if done one by one", "एक-एक कर लगभग समय")} value={days > 60 ? `~${Math.round(days / 30)} ${L("months", "महीने")}` : `~${days} ${L("days", "दिन")}`} />
        <div className="flex flex-col justify-center gap-2 rounded-2xl border border-border bg-background p-4">
          <p className="text-xs text-muted-foreground">{L("Listen to the plan", "योजना सुनें")}</p>
          <div className="flex flex-wrap gap-2">
            <Btn variant={speaking === "en" ? "dark" : "outline"} className="h-9 px-4" onClick={() => play("en")}>{speaking === "en" ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-4 w-4" />} English</Btn>
            <Btn variant={speaking === "hi" ? "dark" : "outline"} className="h-9 px-4 font-deva" onClick={() => play("hi")}>{speaking === "hi" ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-4 w-4" />} हिन्दी</Btn>
          </div>
        </div>
      </div>

      <ol className="relative space-y-4 border-l-2 border-border pl-6 md:ml-4">
        {steps.map((s, i) => (
          <li key={s.id} className="relative">
            <span className={cn("absolute -left-[37px] top-6 grid h-6 w-6 place-items-center rounded-full border-2 bg-card", s.done ? "border-ok text-ok" : "border-primary text-primary")}>
              {s.done ? <CheckCircle2 className="h-4 w-4" /> : <span className="font-mono text-[10px] font-bold">{i + 1}</span>}
            </span>
            <Panel className={cn(s.done && "border-primary/25")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill tone={s.done ? "good" : PRI[s.priority].tone}>{s.done ? L("Done", "पूरा") : lang === "hi" ? PRI[s.priority].hi : PRI[s.priority].en}</Pill>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3.5 w-3.5" /> {s.eta}</span>
                  </div>
                  <h3 className={cn("mt-2 font-display text-xl font-semibold", lang === "hi" && "font-deva")}>{lang === "hi" ? s.titleHi : s.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{lang === "hi" ? s.whyHi : s.why}</p>
                </div>
                <div className="flex gap-2 print:hidden">
                  <button onClick={() => say(lang === "hi" ? `${s.titleHi}. ${s.whyHi}` : `${s.title}. ${s.why}. Where: ${s.where}. Time: ${s.eta}.`, lang)} aria-label={L("Read this step aloud", "यह कदम सुनें")} className="grid h-9 w-9 place-items-center rounded-full border border-border hover:border-primary hover:text-primary">
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button disabled={s.automaticDone} aria-pressed={s.done} aria-label={s.automaticDone ? L(`Already checked from your case: ${s.title}`, `आपके केस से जाँचा गया: ${s.titleHi}`) : c.checks[`road:${s.id}`] ? L(`Mark not done: ${s.title}`, `अधूरा चिह्नित करें: ${s.titleHi}`) : L(`Mark done: ${s.title}`, `पूरा चिह्नित करें: ${s.titleHi}`)} onClick={() => update((d) => ({ ...d, checks: { ...d.checks, [`road:${s.id}`]: !d.checks[`road:${s.id}`] } }))} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold hover:border-primary">
                    {c.checks[`road:${s.id}`] ? <CheckCircle2 className="h-4 w-4 text-ok" /> : <Circle className="h-4 w-4" />} {s.automaticDone ? L("Checked from your case", "आपके केस से जाँचा गया") : c.checks[`road:${s.id}`] ? L("Mark not done", "अधूरा चिह्नित करें") : L("Mark done", "पूरा करें")}
                  </button>
                </div>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <div className="rounded-2xl bg-background p-3 text-sm">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{L("Where", "कहाँ")}</p>
                  <p className="mt-1">{s.where}</p>
                </div>
                <div className="rounded-2xl bg-background p-3 text-sm">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{L("Who to contact", "किससे मिलें")}</p>
                  <p className="mt-1 font-medium">{s.authority.name}</p>
                  <p className="text-xs text-muted-foreground">{s.authority.detail}</p>
                  {s.authority.url && <a href={s.authority.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary underline">{L("Open site", "साइट खोलें")} <ExternalLink className="h-3 w-3" /></a>}
                </div>
                <div className="rounded-2xl bg-background p-3 text-sm">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{L("Carry", "साथ ले जाएँ")}</p>
                  <ul className="mt-1 list-inside list-disc space-y-0.5">
                    {s.carry.map((x) => <li key={x}>{x}</li>)}
                  </ul>
                </div>
              </div>
              <a href={s.source.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground underline">{L("Source", "स्रोत")}: {s.source.name} <ExternalLink className="h-3 w-3" /></a>
            </Panel>
          </li>
        ))}
      </ol>

      <Panel title={L("Helplines", "हेल्पलाइन")} icon={<Phone className="h-4 w-4" />}>
        <ul className="grid gap-3 md:grid-cols-3">
          {HELPLINES.map((h) => (
            <li key={h.name} className="rounded-2xl border border-border bg-background p-4 text-sm">
              <p className="font-semibold">{h.name}</p>
              <p className="mt-1 font-mono text-primary">{h.detail}</p>
              {h.url && <a href={h.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs underline">{h.url.replace(/^https:\/\//, "")} <ExternalLink className="h-3 w-3" /></a>}
            </li>
          ))}
        </ul>
      </Panel>
      <Disclaimer>{L("Times are app planning assumptions, not locally validated service deadlines. Confirm required papers, fees, office hours and expected processing time before visiting.", "समय ऐप के योजना अनुमान हैं, स्थानीय रूप से जाँची समय-सीमाएँ नहीं। जाने से पहले काग़ज़, शुल्क, दफ़्तर का समय और प्रक्रिया की अवधि जाँचें।")}</Disclaimer>
    </div>
  );
}