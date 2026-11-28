import { AlertTriangle, CheckCircle2, FileSearch, MessageCircle } from "lucide-react";
import { detectIssues, type Severity } from "@/lib/case/issues";
import { useCase } from "@/lib/case/store";
import { AppLink } from "@/components/nav";
import { cn } from "@/lib/utils";
import { Btn, Disclaimer, Panel, Pill, Stat, askSaathi, useL } from "../ui";

const SEV: Record<Severity, { en: string; hi: string; tone: "high" | "medium" | "low" }> = {
  high: { en: "Urgent", hi: "तुरंत", tone: "high" },
  medium: { en: "Soon", hi: "जल्द", tone: "medium" },
  low: { en: "Check", hi: "जाँचें", tone: "low" },
};

export function IssuesModule() {
  const { c, lang } = useCase();
  const L = useL();
  const issues = detectIssues(c);
  const count = (s: Severity) => issues.filter((i) => i.severity === s).length;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={L("Urgent", "तुरंत")} value={count("high")} tone={count("high") ? "bad" : "good"} />
        <Stat label={L("Fix soon", "जल्द ठीक करें")} value={count("medium")} tone={count("medium") ? "warn" : "good"} />
        <Stat label={L("Worth checking", "जाँचने योग्य")} value={count("low")} />
      </div>

      {issues.length === 0 ? (
        <Panel>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-ok" />
            <div>
              <p className="font-semibold">{L("No problems found yet", "अभी कोई समस्या नहीं मिली")}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {L("Problems appear as you add the record, family and documents.", "रिकॉर्ड, परिवार और दस्तावेज़ जोड़ने पर समस्याएँ दिखेंगी।")}{" "}
                <AppLink dest={{ to: "/app", tab: "scan" }} className="font-semibold text-primary underline">{L("Scan a record", "रिकॉर्ड स्कैन करें")}</AppLink>
              </p>
            </div>
          </div>
        </Panel>
      ) : (
        <ol className="space-y-4">
          {issues.map((i, n) => (
            <li key={i.id}>
              <Panel className={cn(i.severity === "high" && "border-destructive/40")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full font-mono text-sm font-semibold", i.severity === "high" ? "bg-destructive text-primary-foreground" : i.severity === "medium" ? "bg-warn text-foreground" : "bg-muted text-muted-foreground")}>{n + 1}</span>
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-semibold">{i.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{i.detail}</p>
                    </div>
                  </div>
                  <Pill tone={SEV[i.severity].tone}>{lang === "hi" ? SEV[i.severity].hi : SEV[i.severity].en}</Pill>
                </div>

                <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
                  <div className="rounded-2xl border border-border bg-background p-4">
                    <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground"><FileSearch className="h-3.5 w-3.5" /> {L("Evidence", "प्रमाण")}</p>
                    <ul className="space-y-1.5 text-sm">
                      {i.evidence.map((e) => (
                        <li key={e} className="border-l-2 border-primary/40 pl-3">“{e}”</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-2xl bg-secondary/60 p-4">
                    <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-secondary-foreground"><AlertTriangle className="h-3.5 w-3.5" /> {L("How to fix it", "कैसे ठीक करें")}</p>
                    <ol className="space-y-2 text-sm">
                      {i.steps.map((s, k) => (
                        <li key={k} className="flex gap-2.5">
                          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary font-mono text-[10px] text-primary-foreground">{k + 1}</span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-medium text-primary">→ {i.action}</p>
                  <Btn variant="outline" className="h-9" onClick={() => askSaathi(`Explain this problem in my case and what I should do first: "${i.title}" — ${i.detail}`)}>
                    <MessageCircle className="h-4 w-4" /> {L("Ask Saathi", "साथी से पूछें")}
                  </Btn>
                </div>
              </Panel>
            </li>
          ))}
        </ol>
      )}
      <Disclaimer>{L("Issues are found by fixed rules comparing your papers. They point out what to check — they are not legal findings.", "समस्याएँ तय नियमों से मिलती हैं — ये कानूनी निर्णय नहीं हैं।")}</Disclaimer>
    </div>
  );
}