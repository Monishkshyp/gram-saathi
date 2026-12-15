import { CheckCircle2, ExternalLink, HelpCircle, Home, Megaphone, XCircle } from "lucide-react";
import { PMAY_SOURCE, screenPmayG } from "@/lib/case/pmay";
import { KCC_LIMIT_EXCLUDES_AT, MAX_INCOME_MONTHLY, MAX_IRRIGATED_ACRES, MAX_ROOMS, PMAY_FACTS } from "@/lib/case/pmay-facts";
import { STATES } from "@/lib/case/states";
import { useCase } from "@/lib/case/store";
import { formatINR } from "@/lib/case/text";
import type { CaseState } from "@/lib/case/types";
import { cn } from "@/lib/utils";
import { Disclaimer, NumInput, Panel, SelectInput, Toggle, useL } from "../ui";

type P = CaseState["pmay"];

export function SchemesModule() {
  const { c, update } = useCase();
  const L = useL();
  const s = screenPmayG(c);
  const st = STATES[c.jurisdiction];
  const assistanceSource = PMAY_FACTS.find(f => f.id === (s.hillRate ? "assist.hill" : "assist.plain"))!;
  const setP = (patch: Partial<P>) => update((d) => ({ ...d, pmay: { ...d.pmay, ...patch } }));
  const setH = (patch: Partial<CaseState["housing"]>) => update((d) => ({ ...d, housing: { ...d.housing, ...patch } }));
  const p = c.pmay;

  const checks: { label: string; bad: boolean; caution?: boolean }[] = [
    { label: L("Pucca house, or more than two rooms", "पक्का घर या दो से ज़्यादा कमरे"), bad: c.housing.currentHouse === "pucca" || (c.housing.currentHouse !== "houseless" && c.housing.rooms > MAX_ROOMS) },
    { label: L("Kisan Credit Card limit ₹50,000 or more", "KCC सीमा ₹50,000 या अधिक"), bad: p.kccLimit >= KCC_LIMIT_EXCLUDES_AT },
    { label: L("Government employee in the family", "परिवार में सरकारी कर्मचारी"), bad: p.govtEmployee },
    { label: L("Government-registered non-agricultural enterprise", "सरकार में पंजीकृत गैर-कृषि उद्यम"), bad: p.registeredEnterprise },
    { label: L("Any member earns above ₹15,000 per month", "किसी सदस्य की मासिक आय ₹15,000 से अधिक"), bad: p.highestMonthlyIncome > MAX_INCOME_MONTHLY },
    { label: L("Pays income or professional tax", "आयकर या व्यावसायिक कर देते हैं"), bad: p.taxPayer },
    { label: L("2.5 acres or more of irrigated land", "2.5 एकड़ या अधिक सिंचित ज़मीन"), bad: p.irrigatedAcres >= MAX_IRRIGATED_ACRES },
    { label: L("Motorised 3/4-wheeler", "मोटर 3/4 पहिया वाहन"), bad: p.motorVehicle },
    { label: L("Mechanised three/four-wheeler farm equipment", "मशीनी तीन/चार पहिया कृषि उपकरण"), bad: p.mechanisedFarmEquip },
    { label: L("5 acres or more of unirrigated land", "5 एकड़ या अधिक असिंचित ज़मीन"), bad: p.unirrigatedAcres >= 5 },
  ];

  const verdict =
    s.status === "excluded"
      ? { t: L("An entered answer matches an app exclusion rule", "एक जवाब ऐप के बहिष्करण नियम से मेल खाता है"), d: L("Based on what you entered, the household would likely be left out. Check the facts — a wrong entry is common.", "आपकी जानकारी के अनुसार परिवार बाहर हो सकता है। तथ्य फिर से जाँचें।"), cls: "bg-destructive text-primary-foreground" }
      : s.status === "likely"
        ? { t: L("No exclusion flagged by this screening", "इस शुरुआती जाँच में बहिष्करण नहीं दिखा"), d: L("This uses your entries and the rules represented in the app. It does not establish eligibility or approval; confirm with the gram sabha or block office.", "यह आपके जवाबों और ऐप में दर्ज नियमों पर आधारित है। इससे पात्रता या मंज़ूरी तय नहीं होती; ग्राम सभा या ब्लॉक कार्यालय से जाँचें।"), cls: "bg-primary text-primary-foreground" }
        : { t: L("More information needed", "और जानकारी चाहिए"), d: L("Fill the questions on the left to finish the first look.", "बाईं ओर के प्रश्न भरें।"), cls: "bg-warn text-foreground" };

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <Panel title={L("Your household", "आपका परिवार")} icon={<Home className="h-4 w-4" />}>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectInput
              label={L("Current house", "अभी का घर")}
              value={c.housing.currentHouse}
              onChange={(v) => setH({ currentHouse: v })}
              options={[
                { value: "", label: "—" },
                { value: "houseless", label: L("No house", "घर नहीं") },
                { value: "kutcha", label: L("Kutcha (mud / thatch)", "कच्चा") },
                { value: "semi-pucca", label: L("Semi-pucca", "अर्ध-पक्का") },
                { value: "pucca", label: L("Pucca", "पक्का") },
              ]}
            />
            <NumInput label={L("Rooms", "कमरे")} value={c.housing.rooms} onChange={(v) => setH({ rooms: Math.round(v) })} />
            <NumInput label={L("Highest monthly income of any member", "किसी सदस्य की सबसे ज़्यादा मासिक आय")} prefix="₹" value={p.highestMonthlyIncome} onChange={(v) => setP({ highestMonthlyIncome: v })} />
            <NumInput label={L("Kisan Credit Card limit", "किसान क्रेडिट कार्ड सीमा")} prefix="₹" value={p.kccLimit} onChange={(v) => setP({ kccLimit: v })} hint={L("0 if none", "न हो तो 0")} />
            <NumInput label={L("Irrigated land (acres)", "सिंचित ज़मीन (एकड़)")} step={0.1} value={p.irrigatedAcres} onChange={(v) => setP({ irrigatedAcres: v })} />
            <NumInput label={L("Unirrigated land (acres)", "असिंचित ज़मीन (एकड़)")} step={0.1} value={p.unirrigatedAcres} onChange={(v) => setP({ unirrigatedAcres: v })} />
            <SelectInput
              className="sm:col-span-2"
              label={L("Is your name on the Awaas+ / PMAY-G list?", "क्या नाम आवास+ / PMAY-G सूची में है?")}
              value={p.onAwaasList}
              onChange={(v) => setP({ onAwaasList: v })}
              options={[
                { value: "", label: "—" },
                { value: "yes", label: L("Yes", "हाँ") },
                { value: "no", label: L("No", "नहीं") },
                { value: "unknown", label: L("Don't know", "पता नहीं") },
              ]}
            />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">{L("Refrigerators and landlines no longer exclude a household. A pucca wall or roof is an exclusion; semi-pucca homes need official assessment.", "रेफ्रिजरेटर और लैंडलाइन अब बहिष्करण नहीं हैं। पक्की दीवार या छत बहिष्करण है; अर्ध-पक्के घर की सरकारी जाँच कराएँ।")}</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <p className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground sm:col-span-2" data-testid="pmay-rate">{s.hillRate ? L("App reference for the selected North-East / hill state: ₹1.30 lakh per house. Confirm the current amount and approval with the scheme office.", "चुने पूर्वोत्तर / पहाड़ी राज्य के लिए ऐप का संदर्भ: प्रति घर ₹1.30 लाख। वर्तमान राशि और मंज़ूरी योजना कार्यालय से जाँचें।") : L("App reference for the selected plain-area state: ₹1.20 lakh per house. Confirm the current amount and approval with the scheme office.", "चुने मैदानी राज्य के लिए ऐप का संदर्भ: प्रति घर ₹1.20 लाख। वर्तमान राशि और मंज़ूरी योजना कार्यालय से जाँचें।")}</p>
            <Toggle label={L("Owns motorised 3/4-wheeler", "मोटर 3/4 पहिया वाहन")} checked={p.motorVehicle} onChange={(v) => setP({ motorVehicle: v })} />
            <Toggle label={L("Owns mechanised farm equipment", "मशीनी तीन/चार पहिया कृषि उपकरण")} checked={p.mechanisedFarmEquip} onChange={(v) => setP({ mechanisedFarmEquip: v })} />
            <Toggle label={L("Government employee in family", "परिवार में सरकारी कर्मचारी")} checked={p.govtEmployee} onChange={(v) => setP({ govtEmployee: v })} />
            <Toggle label={L("Registered non-farm business", "पंजीकृत व्यवसाय")} checked={p.registeredEnterprise} onChange={(v) => setP({ registeredEnterprise: v })} />
            <Toggle label={L("Pays income / professional tax", "आयकर / व्यावसायिक कर")} checked={p.taxPayer} onChange={(v) => setP({ taxPayer: v })} />
          </div>
        </Panel>

        <div className="space-y-5">
          <section className={cn("rounded-3xl p-6 shadow-soft", verdict.cls)}>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] opacity-80">PMAY-G · {L("first look", "पहली जाँच")}</p>
            <h2 className="mt-2 font-display text-2xl font-bold">{verdict.t}</h2>
            <p className="mt-2 text-sm opacity-90">{verdict.d}</p>
            {s.status !== "excluded" && (
              <p className="mt-4 font-display text-4xl font-bold">{formatINR(s.assistance)} <span className="text-sm font-normal opacity-80">{L("assistance; confirm payment stages locally", "सहायता; भुगतान के चरणों की स्थानीय पुष्टि करें")}</span></p>
            )}
          </section>
          <Panel title={L("Exclusion checklist", "बहिष्करण सूची")}>
            <ul className="space-y-2 text-sm">
              {checks.map((x) => (
                <li key={x.label} className="flex items-start gap-2">
                  {x.bad ? <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" />}
                  <span className={cn(x.bad && "font-semibold text-destructive", x.caution && "font-semibold text-warn-foreground")}>{x.label}{x.caution ? " ⚠" : ""}</span>
                </li>
              ))}
            </ul>
            {(s.met.length > 0 || s.unknowns.length > 0) && (
              <div className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm">
                {s.met.map((m) => <p key={m} className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-ok" /> {m}</p>)}
                {s.unknowns.map((m) => <p key={m} className="flex gap-2 text-muted-foreground"><HelpCircle className="h-4 w-4 shrink-0" /> {m}</p>)}
              </div>
            )}
            <a href={PMAY_SOURCE.url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-xs text-muted-foreground underline">{PMAY_SOURCE.title} <ExternalLink className="h-3 w-3" /></a>
            <a href={assistanceSource.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-1 text-xs text-muted-foreground underline">{L("Assistance rate source", "सहायता राशि का स्रोत")}: {assistanceSource.sourceTitle} <ExternalLink className="h-3 w-3" /></a>
          </Panel>
        </div>
      </div>

      <Panel title={L("If your name is missing or you were wrongly left out", "नाम छूट गया या गलत तरीके से बाहर किया गया हो तो")} icon={<Megaphone className="h-4 w-4" />}>
        <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {[
            [L("Gram sabha", "ग्राम सभा"), L("Ask the gram panchayat secretary to show the list. Raise an objection in the gram sabha meeting where the list is read out.", "पंचायत सचिव से सूची देखें। ग्राम सभा में आपत्ति दर्ज करें।")],
            [L("Block office", "ब्लॉक कार्यालय"), L(`Give a written appeal to the Block Development Officer (BDO) in ${c.record.tehsil.value || "your block"}. Keep a stamped copy.`, "BDO को लिखित अपील दें। मुहर लगी प्रति रखें।")],
            [L("District", "ज़िला"), L("If unresolved, appeal to the district appellate committee / CEO Zila Parishad (DRDA).", "हल न हो तो ज़िला अपीलीय समिति / CEO ज़िला परिषद को अपील करें।")],
            [L("Helpline & online", "हेल्पलाइन व ऑनलाइन"), L("Call PMAY-G 1800-11-6446 or file on pgportal.gov.in (CPGRAMS). Note the complaint number.", "PMAY-G 1800-11-6446 पर कॉल करें या pgportal.gov.in पर शिकायत करें।")],
          ].map(([t, d], i) => (
            <li key={t} className="rounded-2xl border border-border bg-background p-4">
              <span className="font-mono text-xs text-primary">0{i + 1}</span>
              <p className="mt-1 font-semibold">{t}</p>
              <p className="mt-1 text-sm text-muted-foreground">{d}</p>
            </li>
          ))}
        </ol>
      </Panel>
      <Disclaimer>{L(`A first look against the published PMAY-G 2024–29 rules. ${st.name}'s survey and gram sabha decide. Never pay anyone to get on the list.`, `प्रकाशित PMAY-G 2024–29 नियमों से पहली जाँच। निर्णय सर्वे और ग्राम सभा करती है। सूची में नाम के लिए किसी को पैसे न दें।`)}</Disclaimer>
    </div>
  );
}
