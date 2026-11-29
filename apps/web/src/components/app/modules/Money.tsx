import { Plus, Trash2, Wallet } from "lucide-react";
import { TOILET_SUPPORT, planMoney } from "@/lib/case/money";
import { screenPmayG } from "@/lib/case/pmay";
import { useCase } from "@/lib/case/store";
import { formatINR } from "@/lib/case/text";
import type { CaseState } from "@/lib/case/types";
import { cn } from "@/lib/utils";
import { Btn, Disclaimer, NumInput, Panel, Stat, Toggle, useL } from "../ui";

type M = CaseState["money"];

export function MoneyModule() {
  const { c, update } = useCase();
  const L = useL();
  const pm = screenPmayG(c);
  const plan = planMoney(c, pm.assistance);
  const m = c.money;
  const setM = (patch: Partial<M>) => update((d) => ({ ...d, money: { ...d.money, ...patch } }));
  const setStage = (i: number, patch: Partial<M["stages"][number]>) => setM({ stages: m.stages.map((s, k) => (k === i ? { ...s, ...patch } : s)) });

  const parts = [
    { label: "PMAY-G", v: plan.assistance, cls: "bg-primary" },
    { label: "MGNREGA", v: plan.mgnrega, cls: "bg-leaf" },
    { label: L("Toilet (SBM-G)", "शौचालय (SBM-G)"), v: plan.toilet, cls: "bg-ok" },
    { label: L("Savings", "बचत"), v: plan.savings, cls: "bg-clay" },
    { label: L("Other", "अन्य"), v: plan.other, cls: "bg-warn" },
  ];
  const scale = Math.max(plan.totalCost, plan.totalSupport, 1);
  const maxAbs = Math.max(1, ...plan.timeline.map((r) => Math.abs(r.balance)));

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={L("Total cost", "कुल लागत")} value={formatINR(plan.totalCost)} />
        <Stat label={L("Total support", "कुल सहायता")} value={formatINR(plan.totalSupport)} tone="good" />
        <Stat label={L("Funding gap", "कमी")} value={formatINR(plan.gap)} tone={plan.gap > 0 ? "bad" : "good"} />
        <Stat label={L("Peak cash shortfall", "सबसे बड़ी नकद कमी")} value={plan.peakShortfall > 0 ? `${formatINR(plan.peakShortfall)} · M${plan.peakMonth}` : "₹0"} tone={plan.peakShortfall > 0 ? "warn" : "good"} />
      </div>

      <Panel title={L("Where the money comes from", "पैसा कहाँ से आएगा")} icon={<Wallet className="h-4 w-4" />}>
        <div className="space-y-3">
          <div>
            <p className="mb-1 text-xs text-muted-foreground">{L("Cost", "लागत")}</p>
            <div className="h-6 rounded-full bg-foreground/80" style={{ width: `${(plan.totalCost / scale) * 100}%` }} />
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">{L("Support", "सहायता")}</p>
            <div className="flex h-6 overflow-hidden rounded-full bg-muted" style={{ width: `${(plan.totalSupport / scale) * 100}%` }}>
              {parts.filter((p) => p.v > 0).map((p) => <div key={p.label} className={p.cls} style={{ width: `${(p.v / Math.max(plan.totalSupport, 1)) * 100}%` }} title={`${p.label}: ${formatINR(p.v)}`} />)}
            </div>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
            {parts.map((p) => (
              <li key={p.label} className="flex items-center gap-1.5"><span className={cn("h-3 w-3 rounded-full", p.cls)} /> {p.label}: <b>{formatINR(p.v)}</b></li>
            ))}
          </ul>
          {pm.status === "excluded" && <p className="text-sm text-destructive">{L("PMAY-G is ₹0 because the screening found an exclusion.", "बहिष्करण के कारण PMAY-G ₹0 है।")}</p>}
          {plan.gap > 0 && <p className="text-sm">{L(`If you borrow the peak shortfall at ${m.bridgeRatePct}% a year, interest would be about`, `अगर कमी ${m.bridgeRatePct}% सालाना पर उधार लें तो ब्याज लगभग`)} <b>{formatINR(plan.bridgeInterest)}</b>.</p>}
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={L("Construction stages", "निर्माण चरण")} action={<Btn variant="outline" className="h-9" onClick={() => setM({ stages: [...m.stages, { label: L("New stage", "नया चरण"), spend: 0, month: Math.max(...m.stages.map((s) => s.month), 0) + 1 }] })}><Plus className="h-4 w-4" /> {L("Add", "जोड़ें")}</Btn>}>
          <ul className="space-y-3">
            {m.stages.map((s, i) => (
              <li key={i} className="grid grid-cols-[1fr_120px_80px_auto] items-end gap-2">
                <label className="block min-w-0 text-sm font-medium">
                  {L("Stage", "चरण")}
                  <input value={s.label} onChange={(e) => setStage(i, { label: e.target.value })} className="mt-1.5 h-12 w-full rounded-xl border border-input bg-background px-3 text-base outline-none focus:border-primary" />
                </label>
                <NumInput label={L("Spend", "खर्च")} prefix="₹" value={s.spend} onChange={(v) => setStage(i, { spend: v })} />
                <NumInput label={L("Month", "महीना")} value={s.month} onChange={(v) => setStage(i, { month: Math.max(1, Math.round(v)) })} />
                <button onClick={() => setM({ stages: m.stages.filter((_, k) => k !== i) })} disabled={m.stages.length <= 1} aria-label="Remove stage" className="grid h-12 w-10 place-items-center rounded-xl border border-border text-muted-foreground hover:text-destructive disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm font-medium">{L("PMAY-G instalments arrive in month (illustrative equal split — your State sets the real stages)", "PMAY-G किस्तें इस महीने (उदाहरण: बराबर विभाजन — असली चरण राज्य तय करता है)")}</p>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {m.instalmentMonths.map((mo, i) => (
              <NumInput key={i} label={`#${i + 1} · ${formatINR(plan.instalment)}`} value={mo} onChange={(v) => { const next = [...m.instalmentMonths] as M["instalmentMonths"]; next[i] = Math.max(1, Math.round(v)); setM({ instalmentMonths: next }); }} />
            ))}
          </div>
        </Panel>

        <Panel title={L("Your support", "आपकी सहायता")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumInput label={L("Savings ready", "जमा बचत")} prefix="₹" value={m.savings} onChange={(v) => setM({ savings: v })} />
            <NumInput label={L("Other help (family, SHG)", "अन्य मदद (परिवार, SHG)")} prefix="₹" value={m.otherSupport} onChange={(v) => setM({ otherSupport: v })} />
            <NumInput label={L("MGNREGA person-days", "मनरेगा कार्य-दिवस")} value={m.mgnregaDays} onChange={(v) => setM({ mgnregaDays: Math.round(v) })} hint={L("PMAY-G convergence: 90 days (95 in hilly areas)", "PMAY-G में 90 दिन (पहाड़ी क्षेत्र में 95)")} />
            <NumInput label={L("MGNREGA daily wage", "मनरेगा दैनिक मज़दूरी")} prefix="₹" value={m.mgnregaWage} onChange={(v) => setM({ mgnregaWage: v })} hint={L("Your state's notified rate", "आपके राज्य की अधिसूचित दर")} />
            <NumInput label={L("Bridge loan rate % / year", "उधार ब्याज % / वर्ष")} value={m.bridgeRatePct} step={0.5} onChange={(v) => setM({ bridgeRatePct: v })} />
          </div>
          <div className="mt-3">
            <Toggle label={L(`Toilet incentive (Swachh Bharat Mission-G) ${formatINR(TOILET_SUPPORT)}`, `शौचालय प्रोत्साहन (SBM-G) ${formatINR(TOILET_SUPPORT)}`)} checked={m.toiletSupport} onChange={(v) => setM({ toiletSupport: v })} hint={L("Paid after the toilet is built", "शौचालय बनने के बाद मिलता है")} />
          </div>
        </Panel>
      </div>

      <Panel title={L("Month by month", "महीने-दर-महीने")}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-border text-left font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                <th className="py-2">{L("Month", "महीना")}</th><th>{L("Money in", "आय")}</th><th>{L("Spend", "खर्च")}</th><th className="w-2/5">{L("Balance", "शेष")}</th>
              </tr>
            </thead>
            <tbody>
              {plan.timeline.map((r) => (
                <tr key={r.month} className="border-b border-border/60">
                  <td className="py-2 font-mono">M{r.month}</td>
                  <td>{formatINR(r.inflow)}</td>
                  <td>{formatINR(r.spend)}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                        <div className={cn("h-full rounded-full", r.balance < 0 ? "bg-destructive" : "bg-ok")} style={{ width: `${(Math.abs(r.balance) / maxAbs) * 100}%` }} />
                      </div>
                      <span className={cn("w-24 text-right font-mono", r.balance < 0 && "text-destructive")}>{formatINR(r.balance)}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Disclaimer>{L("A planning estimate from fixed formulas. Actual instalments, wages and toilet support are released by the government after stage checks.", "तय सूत्रों से अनुमान। वास्तविक किस्तें सरकारी जाँच के बाद मिलती हैं।")}</Disclaimer>
    </div>
  );
}