import { Landmark, Plus, Trash2, TrendingUp } from "lucide-react";
import { useCase } from "@/lib/case/store";
import { formatINR } from "@/lib/case/text";
import type { CaseState } from "@/lib/case/types";
import { valueLand } from "@/lib/case/value";
import { Btn, Disclaimer, NumInput, Panel, SelectInput, useL } from "../ui";

export function ValueModule() {
  const { c, update } = useCase();
  const L = useL();
  const v = valueLand(c);
  const setV = (patch: Partial<CaseState["value"]>) => update((d) => ({ ...d, value: { ...d.value, ...patch } }));
  const comps = c.value.comparables;
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={L("Government reference value", "सरकारी संदर्भ मूल्य")} icon={<Landmark className="h-4 w-4" />}>
          <p className="text-sm text-muted-foreground">{L("Circle / guidance / collector rate × area. Used for stamp duty — not what a buyer pays.", "सर्किल / गाइडलाइन दर × क्षेत्रफल। स्टाम्प शुल्क के लिए।")}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <NumInput label={L("Circle rate per unit", "प्रति इकाई सर्किल दर")} prefix="₹" value={c.value.circleRatePerUnit} onChange={(x) => setV({ circleRatePerUnit: x })} />
            <SelectInput label={L("Unit", "इकाई")} value={c.value.unit} onChange={(x) => setV({ unit: x })} options={[{ value: "acre", label: "acre" }, { value: "hectare", label: "hectare" }, { value: "sq m", label: "sq m" }]} />
          </div>
          <p className="mt-4 text-sm">{L("Area from record:", "रिकॉर्ड से क्षेत्रफल:")} <b>{v.areaInUnit === null ? "—" : `${v.areaInUnit.toFixed(3)} ${c.value.unit}`}</b></p>
          <p className="mt-2 font-display text-4xl font-bold text-primary">{v.reference === null ? "—" : formatINR(v.reference)}</p>
          <a href="https://igrs.gov.in/" target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-muted-foreground underline">{L("Find your state's circle rate on its registration (IGRS) portal", "अपने राज्य के पंजीकरण पोर्टल पर दर देखें")}</a>
        </Panel>
        <Panel title={L("Market estimate", "बाज़ार अनुमान")} icon={<TrendingUp className="h-4 w-4" />}>
          <p className="text-sm text-muted-foreground">{L("From recent nearby sales you add. Needs at least 3.", "आपके जोड़े गए हाल के पास के सौदों से। कम से कम 3 चाहिए।")}</p>
          {v.market.available ? (
            <div className="mt-4">
              <p className="font-display text-4xl font-bold">{formatINR(v.market.low)} – {formatINR(v.market.high)}</p>
              <p className="mt-1 text-sm">{L("Middle:", "मध्य:")} <b>{formatINR(v.market.mid)}</b> · {L("confidence", "भरोसा")} <b>{v.market.confidence}</b> ({v.market.count} {L("sales", "सौदे")})</p>
            </div>
          ) : (
            <p className="mt-4 rounded-2xl bg-warn/15 p-4 text-sm">{v.market.reason}</p>
          )}
        </Panel>
      </div>
      <Panel title={L("Comparable sales", "तुलनीय सौदे")} action={<Btn variant="outline" className="h-9" onClick={() => setV({ comparables: [...comps, { id: `c${Date.now()}`, place: "", pricePerUnit: 0, date: "" }] })}><Plus className="h-4 w-4" /> {L("Add sale", "सौदा जोड़ें")}</Btn>}>
        <ul className="space-y-3">
          {comps.map((x, i) => (
            <li key={x.id} className="grid gap-2 sm:grid-cols-[1.5fr_1fr_1fr_auto] sm:items-end">
              <label className="block text-sm font-medium">{L("Where / deed", "कहाँ / रजिस्ट्री")}
                <input value={x.place} onChange={(e) => setV({ comparables: comps.map((y, k) => (k === i ? { ...y, place: e.target.value } : y)) })} className="mt-1.5 h-12 w-full rounded-xl border border-input bg-background px-3 outline-none focus:border-primary" />
              </label>
              <NumInput label={`₹ / ${c.value.unit}`} value={x.pricePerUnit} onChange={(n) => setV({ comparables: comps.map((y, k) => (k === i ? { ...y, pricePerUnit: n } : y)) })} />
              <label className="block text-sm font-medium">{L("Date", "तिथि")}
                <input type="date" value={x.date} onChange={(e) => setV({ comparables: comps.map((y, k) => (k === i ? { ...y, date: e.target.value } : y)) })} className="mt-1.5 h-12 w-full rounded-xl border border-input bg-background px-3 outline-none focus:border-primary" />
              </label>
              <button onClick={() => setV({ comparables: comps.filter((_, k) => k !== i) })} aria-label="Remove sale" className="grid h-12 w-12 place-items-center rounded-xl border border-border text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
          {!comps.length && <li className="list-none text-sm text-muted-foreground">{L("No sales added yet.", "अभी कोई सौदा नहीं।")}</li>}
        </ul>
      </Panel>
      <Disclaimer>{L("Not a certified valuation. Ask the relevant bank or office what valuation evidence it accepts. The circle rate and the market price are different numbers on purpose.", "यह प्रमाणित मूल्यांकन नहीं है। बैंक या संबंधित दफ़्तर से पूछें कि कौन-सा मूल्यांकन प्रमाण स्वीकार होता है।")}</Disclaimer>
    </div>
  );
}