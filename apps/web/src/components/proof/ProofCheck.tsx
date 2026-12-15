import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, Check, CircleHelp, Scale, X } from "lucide-react";
import { PROOF_DEMOS, checkText, runProof, type ChainEntry, type CheckState, type Outcome, type ProofResult, type StepResult } from "@gram-saathi/domain";
import { useCase } from "@/lib/case/store";
import { SpeakButton } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { CaseCheck } from "./CaseCheck";

const OUT: Record<Outcome, { en: string; hi: string; sayEn: string; sayHi: string; cls: string; Icon: typeof Check }> = {
  consistent: { en: "Consistent", hi: "मेल खाता है", sayEn: "Every mutation agrees with the rules we checked.", sayHi: "हर नामांतरण उन नियमों से मेल खाता है जो हमने जाँचे।", cls: "bg-ok/15 text-primary border-ok/40", Icon: Check },
  inconsistent: { en: "Inconsistent", hi: "मेल नहीं खाता", sayEn: "At least one entered mutation conflicts with a rule modelled by this app. Take this report to the patwari or a lawyer.", sayHi: "भरा गया कम से कम एक नामांतरण ऐप में बने नियम से मेल नहीं खाता। यह रिपोर्ट पटवारी या वकील को दिखाएँ।", cls: "bg-destructive/10 text-destructive border-destructive/40", Icon: X },
  expert_review: { en: "Needs an expert", hi: "विशेषज्ञ देखें", sayEn: "Part of this falls outside the rules we model. An expert needs to look.", sayHi: "इसका कुछ हिस्सा हमारे नियमों से बाहर है। किसी विशेषज्ञ को दिखाएँ।", cls: "bg-warn/15 text-foreground border-warn/50", Icon: Scale },
  insufficient: { en: "Information missing", hi: "जानकारी अधूरी", sayEn: "Some values are missing or not yet confirmed. Confirm them to finish the check.", sayHi: "कुछ जानकारी अधूरी है या अभी जाँची नहीं गई। पूरा करने के लिए उसे पक्का करें।", cls: "bg-muted text-foreground border-border", Icon: CircleHelp },
};
const DOT: Record<CheckState, { cls: string; Icon: typeof Check; label: string }> = {
  ok: { cls: "bg-ok/20 text-primary", Icon: Check, label: "ok" },
  fail: { cls: "bg-destructive/15 text-destructive", Icon: X, label: "fails" },
  review: { cls: "bg-warn/20 text-foreground", Icon: Scale, label: "expert" },
  missing: { cls: "bg-muted text-muted-foreground", Icon: CircleHelp, label: "missing" },
};

export function ProofCheck() {
  const { lang, mode } = useCase();
  const hi = lang === "hi";
  const hasCase = mode === "guest" || mode === "account";
  const [view, setView] = useState<"mine" | "demo" | null>(null);
  const v = view ?? (hasCase ? "mine" : "demo");
  const L = (en: string, h: string) => (hi ? h : en);
  const [id, setId] = useState(PROOF_DEMOS[0]!.id);
  const demo = PROOF_DEMOS.find((d) => d.id === id)!;
  const res = useMemo(() => runProof(demo.chain), [demo]);
  const o = OUT[res.outcome];

  return (
    <div className="min-h-screen bg-background text-foreground" data-testid="proof-page">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 md:px-8">
        <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold"><span className="grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground">स</span> GramSaathi</Link>
        <Link to="/app" search={{ tab: "overview" } as never} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-semibold hover:border-primary"><ArrowLeft className="h-4 w-4" /> {L("Back to the app", "ऐप पर लौटें")}</Link>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-24 md:px-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{L("Khewat record check", "खेवट रिकॉर्ड जाँच")}</p>
        <h1 className="mt-2 font-display text-4xl font-bold leading-tight md:text-5xl">{L("Does the record add up?", "क्या रिकॉर्ड का हिसाब सही है?")}</h1>
        <p className="mt-3 max-w-2xl text-base text-muted-foreground">
          {L("We replay the mutation entries you provide using exact fractions and a limited model of selected inheritance rules. The app does not retrieve the complete official record or establish legal validity. Review the inputs and take unresolved questions to a qualified local expert.",
            "हम आपके भरे नामांतरण को सटीक भिन्नों और विरासत के कुछ चुने नियमों के सीमित मॉडल से जाँचते हैं। ऐप पूरा सरकारी रिकॉर्ड नहीं मँगाता और कानूनी वैधता तय नहीं करता। जानकारी जाँचें और अनसुलझे सवाल स्थानीय विशेषज्ञ को दिखाएँ।")}
        </p>

        <div className="mt-6 inline-flex rounded-full border border-border bg-card p-1" role="tablist" aria-label={L("What to check", "क्या जाँचें")}>
          {([["mine", L("Your family's papers", "आपके परिवार के काग़ज़")], ["demo", L("Sample examples", "नमूना उदाहरण")]] as const).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={v === k} onClick={() => setView(k)} data-testid={`view-${k}`}
              className={cn("h-11 rounded-full px-5 text-sm font-semibold", v === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>{label}</button>
          ))}
        </div>
        {v === "mine" ? (hasCase ? <CaseCheck /> : (
          <section className="mt-6 rounded-[1.75rem] border border-border bg-card p-5 md:p-7" data-testid="case-check-signin">
            <p className="text-base">{L("Open your family's case first, then come back here.", "पहले अपने परिवार का केस खोलें, फिर यहाँ लौटें।")}</p>
            <Link to="/app" search={{ tab: "overview" } as never} className="mt-4 inline-flex h-12 items-center rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground">{L("Open my case", "मेरा केस खोलें")}</Link>
          </section>
        )) : (<>
        <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={L("Demo cases", "डेमो केस")}>
          {PROOF_DEMOS.map((d) => (
            <button key={d.id} role="tab" aria-selected={d.id === id} onClick={() => setId(d.id)} data-testid={`proof-demo-${d.id}`}
              className={cn("h-11 shrink-0 rounded-full border px-4 text-sm font-semibold", d.id === id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary")}>
              {hi ? d.titleHi : d.title}
            </button>
          ))}
        </div>

        <section className={cn("mt-6 rounded-[1.75rem] border p-5 md:p-7", o.cls)} data-testid="proof-outcome" data-outcome={res.outcome}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-card"><o.Icon className="h-6 w-6" /></span>
              <div>
                <p className="text-sm font-semibold opacity-80">{L(`Khewat ${demo.chain.khewat}, ${demo.chain.village}`, `खेवट ${demo.chain.khewat}, ${demo.chain.village}`)}</p>
                <p className="font-display text-3xl font-bold">{hi ? o.hi : o.en}</p>
                <p className="mt-1 max-w-xl text-base">{hi ? o.sayHi : o.sayEn}</p>
              </div>
            </div>
            <SpeakButton text={`${hi ? demo.storyHi : demo.story} ${hi ? o.sayHi : o.sayEn}`} className="h-11 px-4 text-sm" />
          </div>
          <p className="mt-4 rounded-2xl bg-card/70 px-4 py-3 text-sm text-foreground">{hi ? demo.storyHi : demo.story}</p>
        </section>

        <ProofSteps res={res} entries={demo.chain.entries} hi={hi} />

        </>)}
        <p className="mt-8 rounded-2xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          <AlertTriangle className="mr-1.5 inline h-4 w-4" />
          {v === "demo" && L("Synthetic demo data. ", "नमूना (काल्पनिक) डेटा। ")}{L("This check covers intestate succession of a Hindu man under HSA 1956 (as amended 2005). Wills, women's property (s.15), other personal laws and deaths before 9 Sep 2005 on agricultural land are flagged for expert review; the app does not arrange a referral. Only the revenue office or a court decides.",
            "यह जाँच HSA 1956 (2005 संशोधन) के तहत बिना वसीयत के हिंदू पुरुष की विरासत पर है। वसीयत, महिला की संपत्ति (धारा 15), दूसरे निजी क़ानून और 9 सितंबर 2005 से पहले खेती की ज़मीन वाली मृत्यु विशेषज्ञ की समीक्षा के लिए चिह्नित होती हैं; ऐप विशेषज्ञ से संपर्क नहीं कराता। अंतिम फ़ैसला सिर्फ़ राजस्व कार्यालय या अदालत करती है।")}
        </p>
      </main>
    </div>
  );
}

export function ProofSteps({ res, entries, hi }: { res: ProofResult; entries: ChainEntry[]; hi: boolean }) {
  return (
    <ol className="mt-8 space-y-5" aria-label={hi ? "नामांतरण क्रम से" : "Mutations in order"}>
      {res.steps.map((s, i) => <Step key={s.entryId} s={s} n={i + 1} hi={hi} entry={entries[i]!} />)}
    </ol>
  );
}

export const OUTCOME = OUT;

function Step({ s, n, hi, entry }: { s: StepResult; n: number; hi: boolean; entry: ChainEntry }) {
  const L = (en: string, h: string) => (hi ? h : en);
  const o = OUT[s.outcome];
  const tx = entry.kind === "inheritance" ? entry.deathDate.value : entry.kind === "partition" ? entry.partitionDate.value : entry.deedDate.value;
  const kind = entry.kind === "inheritance" ? L("Inheritance", "विरासत") : entry.kind === "sale" ? L("Sale", "बिक्री") : entry.kind === "partition" ? L("Partition", "बँटवारा") : L("Gift", "दान");
  return (
    <li className="relative rounded-[1.5rem] border border-border bg-card p-5 md:p-6" data-testid="proof-step">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-primary font-bold text-primary-foreground">{n}</span>
          <div>
            <p className="font-display text-xl font-bold">{kind} · {L("Mutation", "इंतक़ाल")} {s.mutationNo}</p>
            <p className="text-sm text-muted-foreground">
              {entry.kind === "inheritance" ? L("Death", "मृत्यु") : entry.kind === "partition" ? L("Partition order", "बँटवारे का आदेश") : L("Deed", "दस्तावेज़")}: {tx ?? L("not read", "पढ़ी नहीं गई")} → {L("entered", "दर्ज")}: {entry.entryDate.value ?? L("not read", "पढ़ी नहीं गई")}
            </p>
          </div>
        </div>
        <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold", o.cls)}><o.Icon className="h-4 w-4" /> {hi ? o.hi : o.en}</span>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <Holdings title={L("Before", "पहले")} rows={s.before} />
        <Holdings title={L("After (as recorded)", "बाद में (जैसा दर्ज है)")} rows={s.after} />
      </div>

      {s.areaBefore && s.areaAfter && (
        <div className="mt-3 grid gap-3 md:grid-cols-2" data-testid="area-trace">
          <AreaList title={L("Area before: each share of the whole khewat (notional, not a piece of land)", "पहले रकबा: पूरे खेवट में हर हिस्सा (काल्पनिक, ज़मीन का टुकड़ा नहीं)")} rows={s.areaBefore} />
          <AreaList title={L("Area after partition: separate parcels (as recorded)", "बँटवारे के बाद रकबा: अलग-अलग टुकड़े (जैसा दर्ज है)")} rows={s.areaAfter} />
        </div>
      )}

      {s.shares.some((r) => r.expected !== undefined) && (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-muted-foreground"><th className="py-2 font-medium">{L("Person", "व्यक्ति")}</th><th className="font-medium">{L("Rule gives", "नियम से")}</th><th className="font-medium">{L("Record says", "रिकॉर्ड में")}</th><th /></tr></thead>
            <tbody>
              {s.shares.map((r) => (
                <tr key={r.personId} className="border-t border-border">
                  <td className="py-2 font-semibold">{r.name}</td>
                  <td className="font-mono">{r.expected ?? "—"}</td>
                  <td className="font-mono">{r.recorded ?? "?"}</td>
                  <td className="text-right">{r.ok === true ? <Check className="ml-auto h-4 w-4 text-primary" aria-label="matches" /> : r.ok === false ? <X className="ml-auto h-4 w-4 text-destructive" aria-label="does not match" /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ul className="mt-5 space-y-2">
        {s.checks.map((c, i) => {
          const d = DOT[c.state];
          const t = checkText(c.code, c.p, hi ? "hi" : "en", c.items);
          return (
            <li key={i} className="flex gap-3 text-sm">
              <span className={cn("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full", d.cls)} aria-label={d.label}><d.Icon className="h-3.5 w-3.5" /></span>
              <span><strong>{t.rule}.</strong> {t.detail}{c.law && <span className="ml-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">{c.law}</span>}</span>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

function AreaList({ title, rows }: { title: string; rows: { name: string; area: string }[] }) {
  return (
    <div className="rounded-2xl border border-dashed border-border p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      <ul className="mt-2 space-y-1 text-sm">{rows.map((r) => <li key={r.name} className="flex justify-between gap-2"><span>{r.name}</span><span className="font-mono font-semibold">{r.area}</span></li>)}</ul>
    </div>
  );
}

function Holdings({ title, rows }: { title: string; rows: { name: string; share: string }[] }) {
  const val = (s: string) => { const [a, b] = s.split("/"); return Number(a) / Number(b ?? 1); };
  const total = rows.reduce((t, r) => t + val(r.share), 0) || 1;
  return (
    <div className="rounded-2xl bg-secondary/50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-muted">
        {rows.map((r, i) => <span key={r.name} style={{ width: `${(val(r.share) / total) * 100}%`, opacity: 1 - (i % 4) * 0.2 }} className="border-r-2 border-card bg-primary last:border-r-0" />)}
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {rows.map((r) => <li key={r.name} className="flex justify-between gap-2"><span>{r.name}</span><span className="font-mono font-semibold">{r.share}</span></li>)}
      </ul>
    </div>
  );
}

