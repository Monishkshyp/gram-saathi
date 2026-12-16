import { KIND_TEXT, NO_NUMBERS_NOTE, REASON_TEXT } from "@gram-saathi/domain/hsa-illustration";
import { emptyShareCheck, shareBasis, shareFacts, SHARE_CAVEAT, SHARE_CONDITIONS, SHARE_LABEL, type CaseShares, type ShareAnswer, type ShareCheck } from "@/lib/case/shares";
import { useCase } from "@/lib/case/store";
import type { CaseState } from "@/lib/case/types";
import { cn } from "@/lib/utils";
import { AppLink } from "@/components/nav";
import { Panel, useL } from "../ui";

const REL_HI: Record<string, string> = { Spouse: "पत्नी", Son: "बेटा", Daughter: "बेटी", Mother: "माँ" };
const REL_EN: Record<string, string> = { Spouse: "wife", Son: "son", Daughter: "daughter", Mother: "mother" };

/**
 * The conditional share example: the questions it needs, then either the example (one narrow supported case) or why there
 * are no numbers. Numbers are worked out from the saved case each time; nothing derived is stored.
 */
export function SharePanel({ shares }: { shares: CaseShares }) {
  const { c, update } = useCase();
  const L = useL();
  const hi = L("en", "hi") === "hi";
  const i = hi ? 0 : 1;
  const name = c.deceasedName;
  const { interestFrom } = shareFacts(c);
  const own = c.proof.shareCheck && c.proof.shareCheck.basis === shareBasis(c) ? c.proof.shareCheck : emptyShareCheck();
  const motherListed = c.heirs.some((h) => h.relation.toLowerCase() === "mother");

  const setCheck = (patch: Partial<ShareCheck>) => update((d) => {
    const kept = d.proof.shareCheck && d.proof.shareCheck.basis === shareBasis(d) ? d.proof.shareCheck : emptyShareCheck();
    return { ...d, proof: { ...d.proof, shareCheck: { ...kept, ...patch, basis: shareBasis(d) } } };
  });
  const setProof = (patch: Partial<CaseState["proof"]>) => update((d) => ({ ...d, proof: { ...d.proof, ...patch } }));

  const Q = ({ id, q, value, opts }: { id: string; q: string; value: string; opts: [string, string, () => void][] }) => (
    <fieldset className="border-t border-border pt-3 first:border-0 first:pt-0">
      <legend className="text-sm font-semibold">{q}</legend>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {opts.map(([v, label, on]) => (
          <button key={v} type="button" onClick={on} aria-pressed={value === v} data-testid={`share-${id}-${v || "unsure"}`}
            className={cn("min-h-11 rounded-full border px-3.5 text-sm font-semibold", value === v ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary")}>{label}</button>
        ))}
      </div>
    </fieldset>
  );
  const yn = (set: (v: ShareAnswer) => void): [string, string, () => void][] => [["yes", L("Yes", "हाँ"), () => set("yes")], ["no", L("No", "नहीं"), () => set("no")], ["unsure", L("Not sure", "पता नहीं"), () => set("unsure")]];
  const date = /^\d{4}-\d{2}-\d{2}$/.test(c.deathDate) ? c.deathDate : "";
  const ownShare = interestFrom;

  return (
    <Panel title={L("Share example (conditional)", "हिस्सों का उदाहरण (शर्तों के साथ)")}>
      <div className="space-y-3" data-testid="share-questions">
        <p className="text-xs text-muted-foreground">{L("Numbers appear only for one simple case, and only after these are answered. Every answer is your own statement; none is checked.", "अंक सिर्फ़ एक सीधे मामले में, और इन सवालों के जवाब के बाद ही दिखते हैं। हर जवाब आपकी अपनी बात है; किसी की जाँच नहीं होती।")}</p>
        {shares.stale && <p className="rounded-xl bg-warn/20 px-3 py-2 text-sm" data-testid="share-stale">{L("Some of your earlier answers below were cleared because the person who died or the family list changed after you gave them. Any earlier example no longer applies.", "नीचे के आपके कुछ पहले के जवाब हटा दिए गए, क्योंकि उनके बाद दिवंगत व्यक्ति या परिवार की सूची बदली। पहले का कोई भी उदाहरण अब लागू नहीं है।")}</p>}
        <Q id="hsa" q={L(`Was ${name} Hindu, Sikh, Jain or Buddhist, and not a member of a Scheduled Tribe?`, `क्या ${name} हिंदू, सिख, जैन या बौद्ध थे, और किसी अनुसूचित जनजाति के सदस्य नहीं थे?`)} value={c.proof.religion === "other" ? "no" : own.hsa} opts={yn((v) => { if (v === "yes" && c.proof.religion === "other") setProof({ religion: "hindu" }); setCheck({ hsa: v }); })} />
        <Q id="sex" q={L(`Was ${name} a man or a woman?`, `${name} पुरुष थे या महिला?`)} value={c.proof.deceasedSex || "unsure"}
          opts={[["male", L("Man", "पुरुष"), () => setProof({ deceasedSex: "male" })], ["female", L("Woman", "महिला"), () => setProof({ deceasedSex: "female" })], ["unsure", L("Not sure", "पता नहीं"), () => setProof({ deceasedSex: "" })]]} />
        <Q id="will" q={L("Did they leave a will?", "क्या उन्होंने वसीयत की थी?")} value={c.proof.will || "unsure"}
          opts={[["no", L("No will", "वसीयत नहीं"), () => setProof({ will: "no" })], ["yes", L("A will, or a disputed one", "वसीयत है, या उस पर विवाद है"), () => setProof({ will: "yes" })], ["unsure", L("Not sure", "पता नहीं"), () => setProof({ will: "" })]]} />
        <Q id="property" q={L("Was this land their own (bought, allotted or received), or ancestral / joint-family land?", "यह ज़मीन उनकी अपनी थी (ख़रीदी, आवंटित या मिली), या पुश्तैनी / संयुक्त परिवार की?")} value={c.proof.property === "self" || c.proof.property === "ancestral" ? c.proof.property : "unsure"}
          opts={[["self", L("Their own", "अपनी"), () => setProof({ property: "self" })], ["ancestral", L("Ancestral", "पुश्तैनी"), () => setProof({ property: "ancestral" })], ["unsure", L("Not sure", "पता नहीं"), () => setProof({ property: "unknown" })]]} />
        {!motherListed && <Q id="mother" q={L(`Is ${name}'s mother alive? (She is not in the family list.)`, `क्या ${name} की माँ जीवित हैं? (वे परिवार की सूची में नहीं हैं।)`)} value={own.mother} opts={yn((v) => setCheck({ mother: v }))} />}
        <Q id="family" q={L("Is the family list complete, with none of these: a son or daughter who died before them, a death after them, adoption, a child expected at the time, more than one or an uncertain spouse, a disputed relationship?", "क्या परिवार की सूची पूरी है, और इनमें से कुछ नहीं: उनसे पहले गुज़रा बेटा या बेटी, उनके बाद हुई मृत्यु, गोद लेना, उस समय होने वाला बच्चा, एक से ज़्यादा या अनिश्चित पति/पत्नी, विवादित रिश्ता?")} value={own.family}
          opts={[["no", L("Complete, none of these", "पूरी है, इनमें से कुछ नहीं"), () => setCheck({ family: "no" })], ["yes", L("One of these applies", "इनमें से कुछ है"), () => setCheck({ family: "yes" })], ["unsure", L("Not sure", "पता नहीं"), () => setCheck({ family: "unsure" })]]} />
        <ul className="space-y-1 border-t border-border pt-3 text-sm">
          <li data-testid="share-date">{L("Date of death:", "मृत्यु की तारीख़:")} {date ? <b>{date}</b> : <><b>{L("not entered", "नहीं भरी")}</b> · <AppLink dest={{ to: "/app", tab: "family" }} className="font-semibold text-primary underline">{L("Add it on Family", "परिवार में भरें")}</AppLink></>}</li>
          <li data-testid="share-interest">{L(`${name}'s share of the khewat:`, `खेवट में ${name} का हिस्सा:`)} {ownShare === "record" ? <b>{L("from the record (checked)", "रिकॉर्ड से (जाँचा हुआ)")}</b> : <><b>{ownShare === "unconfirmed" ? L("read from a scan, not checked yet", "स्कैन से पढ़ा गया, अभी जाँचा नहीं") : L("not written in the owner field", "मालिक वाले खाने में नहीं लिखा")}</b> · <AppLink dest={{ to: "/app", tab: "scan" }} className="font-semibold text-primary underline">{L("Check it on Scan", "स्कैन में देखें")}</AppLink></>}</li>
        </ul>
      </div>

      <div className="mt-4 rounded-xl bg-secondary px-3 py-3 text-sm" data-testid="share-result" aria-live="polite">
        {shares.status === "illustration" ? (
          <>
            <p className="font-semibold">{SHARE_LABEL[i]}</p>
            <p className="mt-1 text-muted-foreground">{SHARE_CONDITIONS[i]}</p>
            <p className="mt-2">{L(`${name}'s share of the khewat: ${shares.interest}`, `खेवट में ${name} का हिस्सा: ${shares.interest}`)}</p>
            <ul className="mt-2 divide-y divide-border">
              {shares.lines.map((l, k) => (
                <li key={l.heirId ?? k} className="flex flex-wrap justify-between gap-x-2 py-1.5">
                  <span>{l.name || L("(name not given)", "(नाम नहीं दिया)")} <span className="text-muted-foreground">({hi ? REL_HI[l.relation] : REL_EN[l.relation]})</span></span>
                  <span className="font-mono">{hi ? `हिस्से का ${l.ofInterest} = खेवट का ${l.ofHolding}` : `${l.ofInterest} of the share = ${l.ofHolding} of the khewat`}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">{L(`Working: Class I heirs take together (s. 9). The widow takes one share, and each son, each daughter and the mother one share each (s. 10, Rules 1–2): ${shares.shares} shares. A daughter's share is the same whether she is married or lives elsewhere.`, `हिसाब: पहली श्रेणी के वारिस साथ में पाते हैं (धारा 9)। विधवा का एक हिस्सा, और हर बेटे, हर बेटी और माँ का एक-एक हिस्सा (धारा 10, नियम 1–2): ${shares.shares} हिस्से। बेटी का हिस्सा उतना ही है चाहे वह शादीशुदा हो या कहीं और रहती हो।`)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{SHARE_CAVEAT[i]}</p>
          </>
        ) : (
          <>
            <p className="font-semibold">{L("No share numbers, because:", "हिस्सों का कोई अंक नहीं, क्योंकि:")}</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {shares.reasons.slice(0, 6).map((r) => <li key={r.code} data-reason={r.code}>{REASON_TEXT[r.code]?.[i] ?? r.code} <span className="text-muted-foreground">({KIND_TEXT[r.kind][i]})</span></li>)}
            </ul>
            <p className="mt-2 text-xs">{NO_NUMBERS_NOTE[i]}</p>
          </>
        )}
      </div>
    </Panel>
  );
}
