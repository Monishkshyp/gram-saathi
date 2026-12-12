/** Words for the Khewat Proof Engine's checks, in English and Hindi. Each check carries a code and its values; the text is built here. */
export type ProofLang = "en" | "hi";
export type CheckCode =
  | "missing" | "unconfirmed" | "bad_date" | "entry_before" | "entry_after"
  | "no_holding" | "other_law" | "will" | "female" | "pre2005"
  | "not_number" | "conserved" | "not_conserved"
  | "great_grandchildren" | "no_class1" | "branch" | "widows" | "class1_fail" | "class1_ok"
  | "seller_short" | "seller_ok" | "total_ok" | "total_fail"
  | "ancestral" | "property_unknown" | "unplaced" | "start_sum" | "start_not_one"
  | "not_area" | "area_conserved" | "area_not_conserved" | "partition_owners_ok" | "partition_left_out" | "partition_outsider"
  | "undivided" | "area_matches_share" | "area_differs_share" | "after_partition";
export type Params = Record<string, string>;
/** One mismatch in a Class I comparison: name, what was written ("" when left out), what the rule gives. */
export type Mismatch = { name: string; got: string; rule: string };

const LABEL: Record<string, [string, string]> = {
  death: ["Date of death", "मृत्यु की तारीख़"],
  entry: ["Mutation entry date", "नामांतरण दर्ज होने की तारीख़"],
  deed_sale: ["Sale deed date", "बिक्री के दस्तावेज़ की तारीख़"],
  deed_gift: ["Gift deed date", "दान के दस्तावेज़ की तारीख़"],
  sex: ["Whether the owner was a man or a woman", "मालिक पुरुष थे या महिला"],
  religion: ["Personal law (religion)", "निजी क़ानून (धर्म)"],
  will: ["Whether there was a will", "वसीयत थी या नहीं"],
  property: ["Whether the land was self-acquired or ancestral", "ज़मीन ख़ुद की ख़रीदी थी या पुश्तैनी"],
  share_for: ["Share written for {name}", "{name} के नाम लिखा हिस्सा"],
  share_tx: ["Share transferred", "दिया गया हिस्सा"],
  partition: ["Partition order date", "बँटवारे के आदेश की तारीख़"],
  area_total: ["Total recorded area of the khewat", "खेवट का कुल दर्ज रकबा"],
  area_for: ["Parcel area for {name}", "{name} के टुकड़े का रकबा"],
};
const fill = (t: string, p: Params) => t.replace(/\{(\w+)\}/g, (_, k) => p[k] ?? "");
export const labelText = (key: string, p: Params, lang: ProofLang) => fill((LABEL[key] ?? [key, key])[lang === "hi" ? 1 : 0], p);

type T = { rule: [string, string]; detail: [string, string] };
const TEXT: Record<CheckCode, T> = {
  missing: { rule: ["{label} is known", "{label} पता है"], detail: ["{label}: not filled in yet, or could not be read from the papers.", "{label}: अभी भरा नहीं गया, या काग़ज़ से पढ़ा नहीं जा सका।"] },
  unconfirmed: { rule: ["{label} is confirmed", "{label} जाँचा गया"], detail: ["{label} ({value}) has not been checked against the paper by a person yet.", "{label} ({value}) अभी किसी व्यक्ति ने काग़ज़ से मिलाकर नहीं जाँचा।"] },
  bad_date: { rule: ["{label} is a real date", "{label} सही तारीख़ है"], detail: ["\"{value}\" is not a valid date.", "\"{value}\" सही तारीख़ नहीं है।"] },
  entry_before: { rule: ["Mutation entered after the event", "घटना के बाद नामांतरण दर्ज हुआ"], detail: ["Mutation entered on {entry}, before the {label} {tx}.", "नामांतरण {entry} को दर्ज हुआ, जो {label} {tx} से पहले है।"] },
  entry_after: { rule: ["Mutation entered after the event", "घटना के बाद नामांतरण दर्ज हुआ"], detail: ["{label} {tx}; entered {entry}.", "{label} {tx}; दर्ज {entry}।"] },
  no_holding: { rule: ["Deceased held a share", "मृतक के पास हिस्सा था"], detail: ["{name} held no share in khewat {khewat} before this mutation.", "इस नामांतरण से पहले खेवट {khewat} में {name} का कोई हिस्सा नहीं था।"] },
  other_law: { rule: ["Hindu Succession Act applies", "हिंदू उत्तराधिकार अधिनियम लागू"], detail: ["Another personal law applies; this check only models the Hindu Succession Act.", "दूसरा निजी क़ानून लागू है; यह जाँच सिर्फ़ हिंदू उत्तराधिकार अधिनियम के नियम देखती है।"] },
  will: { rule: ["Intestate succession", "बिना वसीयत की विरासत"], detail: ["A will exists; inheritance follows the will, which must be examined.", "वसीयत है; विरासत वसीयत के अनुसार होगी, उसे जाँचना होगा।"] },
  female: { rule: ["Male intestate (s.8)", "पुरुष की विरासत (धारा 8)"], detail: ["A woman's property passes under s.15–16, which this check does not model yet.", "महिला की संपत्ति धारा 15–16 से जाती है, जो यह जाँच अभी नहीं देखती।"] },
  pre2005: { rule: ["HSA governs this agricultural land", "इस खेती की ज़मीन पर HSA लागू"], detail: ["Death on {date} is before 2005-09-09. Before the 2005 amendment, s.4(2) left agricultural land to state tenure law, so a revenue expert must check which rule applied.", "मृत्यु {date} को हुई, जो 9 सितंबर 2005 से पहले है। 2005 के संशोधन से पहले खेती की ज़मीन पर राज्य का क़ानून लागू हो सकता था, इसलिए राजस्व विशेषज्ञ जाँचें कि कौन-सा नियम लागू था।"] },
  not_number: { rule: ["Share is a number", "हिस्सा एक संख्या है"], detail: ["\"{value}\" for {name} is not a share.", "{name} के लिए \"{value}\" कोई हिस्सा नहीं है।"] },
  conserved: { rule: ["Nothing created or lost", "कुछ बढ़ा या घटा नहीं"], detail: ["Shares written add up to {sum}, exactly what {name} held.", "लिखे गए हिस्सों का जोड़ {sum} है, ठीक उतना जितना {name} के पास था।"] },
  not_conserved: { rule: ["Nothing created or lost", "कुछ बढ़ा या घटा नहीं"], detail: ["Shares written add up to {sum}, but {name} held {held}.", "लिखे गए हिस्सों का जोड़ {sum} है, पर {name} के पास {held} था।"] },
  great_grandchildren: { rule: ["Class I heirs", "पहली श्रेणी के वारिस"], detail: ["A grandchild through {name} has also died; great-grandchildren need the full Schedule.", "{name} की ओर से एक पोता/पोती भी गुज़र चुके हैं; परपोतों के लिए पूरी अनुसूची देखनी होगी।"] },
  no_class1: { rule: ["Class I heirs", "पहली श्रेणी के वारिस"], detail: ["No Class I heir is alive; the estate passes under s.8(b)–(d) (Class II or agnates), which this check does not model.", "पहली श्रेणी का कोई वारिस जीवित नहीं; संपत्ति धारा 8(b)–(d) (दूसरी श्रेणी या अन्य रिश्तेदार) से जाती है, जो यह जाँच नहीं देखती।"] },
  branch: { rule: ["How the share divides", "हिस्सा कैसे बँटता है"], detail: ["{name} died before the owner; that share goes to {heirs} (s.10, Rule 3).", "{name} मालिक से पहले गुज़र गए; वह हिस्सा {heirs} को जाता है (धारा 10, नियम 3)।"] },
  widows: { rule: ["How the share divides", "हिस्सा कैसे बँटता है"], detail: ["{n} widows share one portion between them (s.10, Rule 1).", "{n} विधवाएँ एक हिस्सा आपस में बाँटती हैं (धारा 10, नियम 1)।"] },
  class1_fail: { rule: ["Shares match Class I rules", "हिस्से पहली श्रेणी के नियम से मिलते हैं"], detail: ["{list}.", "{list}।"] },
  class1_ok: { rule: ["Shares match Class I rules", "हिस्से पहली श्रेणी के नियम से मिलते हैं"], detail: ["Every Class I heir got the share the rules give, and no one else got anything.", "हर पहली श्रेणी के वारिस को नियम वाला हिस्सा मिला, और किसी और को कुछ नहीं।"] },
  seller_short: { rule: ["Seller held enough", "देने वाले के पास इतना हिस्सा था"], detail: ["{name} transferred {gave} but held only {held} at that time.", "{name} ने {gave} दिया, पर उस समय उनके पास सिर्फ़ {held} था।"] },
  seller_ok: { rule: ["Seller held enough", "देने वाले के पास इतना हिस्सा था"], detail: ["{name} held {held} and transferred {gave}.", "{name} के पास {held} था और उन्होंने {gave} दिया।"] },
  total_ok: { rule: ["Khewat still adds up", "खेवट का जोड़ सही है"], detail: ["All holdings together are {total}.", "सभी हिस्से मिलाकर {total} हैं।"] },
  ancestral: { rule: ["Self-acquired property (s.8)", "ख़ुद की संपत्ति (धारा 8)"], detail: ["The land is ancestral joint-family property. Since 2005, s.6(3) first treats it as partitioned among the coparceners, which this check does not model.", "ज़मीन पुश्तैनी (संयुक्त परिवार की) है। 2005 से धारा 6(3) के तहत पहले उसका काल्पनिक बँटवारा होता है, जो यह जाँच नहीं देखती।"] },
  property_unknown: { rule: ["Self-acquired property (s.8)", "ख़ुद की संपत्ति (धारा 8)"], detail: ["The family does not know whether the land is self-acquired or ancestral. Ancestral land follows s.6(3) first, so an expert must check.", "परिवार को नहीं पता कि ज़मीन ख़ुद की है या पुश्तैनी। पुश्तैनी ज़मीन पर पहले धारा 6(3) लागू होती है, इसलिए विशेषज्ञ जाँचें।"] },
  unplaced: { rule: ["Every family member is placed in the Schedule", "हर सदस्य अनुसूची में रखा जा सका"], detail: ["We cannot tell where {names} stands in the Schedule (for example, the widow of a son who died first is a Class I heir). An expert must check.", "{names} अनुसूची में कहाँ आते हैं, यह हम तय नहीं कर सकते (जैसे पहले गुज़रे बेटे की विधवा पहली श्रेणी की वारिस है)। विशेषज्ञ जाँचें।"] },
  start_sum: { rule: ["Khewat starts whole", "खेवट शुरू में पूरा है"], detail: ["Owners' shares in the record add up to exactly {total}.", "रिकॉर्ड में मालिकों के हिस्से मिलाकर ठीक {total} हैं।"] },
  start_not_one: { rule: ["Khewat starts whole", "खेवट शुरू में पूरा है"], detail: ["Owners' shares in the record add up to {total}, not 1. Some owner or share is missing or wrong.", "रिकॉर्ड में मालिकों के हिस्से मिलाकर {total} हैं, 1 नहीं। कोई मालिक या हिस्सा छूटा है या ग़लत है।"] },
  not_area: { rule: ["Area is a land measure", "रकबा ज़मीन का माप है"], detail: ["{label}: \"{value}\" is not an area we can read exactly (write it in kanal, marla, sarsai or acre, e.g. 4K-10M).", "{label}: \"{value}\" ऐसा रकबा नहीं जिसे हम ठीक-ठीक पढ़ सकें (कनाल, मरला, सरसाई या एकड़ में लिखें, जैसे 4K-10M)।"] },
  area_conserved: { rule: ["Total area conserved", "कुल रकबा बराबर रहा"], detail: ["Parcels add up to {sum}, exactly the khewat's recorded area {total}.", "टुकड़ों का जोड़ {sum} है, ठीक खेवट का दर्ज रकबा {total}।"] },
  area_not_conserved: { rule: ["Total area conserved", "कुल रकबा बराबर रहा"], detail: ["Parcels add up to {sum}, but the khewat's recorded area is {total} (difference {diff}). Land was created or lost in the partition.", "टुकड़ों का जोड़ {sum} है, पर खेवट का दर्ज रकबा {total} है (अंतर {diff})। बँटवारे में ज़मीन बढ़ी या घटी है।"] },
  partition_owners_ok: { rule: ["Every co-owner is in the partition", "हर सह-मालिक बँटवारे में शामिल है"], detail: ["Every co-owner ({names}) got a parcel, and no one else did.", "हर सह-मालिक ({names}) को टुकड़ा मिला, और किसी और को नहीं।"] },
  partition_left_out: { rule: ["Every co-owner is in the partition", "हर सह-मालिक बँटवारे में शामिल है"], detail: ["{names} held a share before the partition but got no parcel.", "{names} के पास बँटवारे से पहले हिस्सा था, पर कोई टुकड़ा नहीं मिला।"] },
  partition_outsider: { rule: ["Only co-owners get parcels", "टुकड़े सिर्फ़ सह-मालिकों को मिलें"], detail: ["{names} held no share in khewat {khewat} but got a parcel.", "खेवट {khewat} में {names} का कोई हिस्सा नहीं था, फिर भी टुकड़ा मिला।"] },
  undivided: { rule: ["Undivided shares before partition", "बँटवारे से पहले अविभाजित हिस्से"], detail: ["Before a partition no co-owner owns a separate piece of land: each share is a fraction of the whole khewat ({total}). The 'before' areas are only notional (share × total area). Only the partition creates separate parcels.", "बँटवारे से पहले किसी सह-मालिक का अलग टुकड़ा नहीं होता: हर हिस्सा पूरे खेवट ({total}) का एक भाग है। 'पहले' वाले रकबे सिर्फ़ काल्पनिक हैं (हिस्सा × कुल रकबा)। अलग-अलग टुकड़े सिर्फ़ बँटवारे से बनते हैं।"] },
  area_matches_share: { rule: ["Parcels follow the shares", "टुकड़े हिस्सों के अनुसार हैं"], detail: ["Each parcel equals the owner's share × the total area.", "हर टुकड़ा मालिक के हिस्से × कुल रकबे के बराबर है।"] },
  area_differs_share: { rule: ["Parcels follow the shares", "टुकड़े हिस्सों के अनुसार हैं"], detail: ["{list}. A partition may be unequal by agreement or because the land differs in quality, so this is not an error by itself; an expert must read the partition order.", "{list}। बँटवारा आपसी सहमति से या ज़मीन की क़िस्म के कारण बराबर न होना संभव है, इसलिए यह अपने आप में ग़लती नहीं; विशेषज्ञ बँटवारे का आदेश देखें।"] },
  after_partition: { rule: ["Shares still apply", "हिस्से अभी लागू हैं"], detail: ["This khewat was partitioned at mutation {mutationNo}. After partition each parcel is its own holding; not modelled, so an expert must check this entry.", "यह खेवट नामांतरण {mutationNo} में बँट चुका है। बँटवारे के बाद हर टुकड़ा अलग जोत है; यह जाँच उसे नहीं देखती, इसलिए विशेषज्ञ इस प्रविष्टि को जाँचें।"] },
  total_fail: { rule: ["Khewat still adds up", "खेवट का जोड़ सही है"], detail: ["Holdings now add to {now}, not {total}.", "अब हिस्सों का जोड़ {now} है, {total} नहीं।"] },
};

export function mismatchList(items: Mismatch[], lang: ProofLang): string {
  return items.map((m) => lang === "hi"
    ? (m.got ? `${m.name}: लिखा ${m.got}, नियम से ${m.rule}` : `${m.name}: नाम छूटा, नियम से ${m.rule}`)
    : (m.got ? `${m.name}: written ${m.got}, rule gives ${m.rule}` : `${m.name}: left out, rule gives ${m.rule}`)).join("; ");
}

/** Parcel vs notional area, for area_differs_share: got = parcel, rule = share × total area. */
export function areaList(items: Mismatch[], lang: ProofLang): string {
  return items.map((m) => lang === "hi"
    ? `${m.name}: टुकड़ा ${m.got}, हिस्से के हिसाब से (काल्पनिक) ${m.rule}`
    : `${m.name}: parcel ${m.got}, notional share × total ${m.rule}`).join("; ");
}

/** Text for a check. `p.label` holds a label key and `p.name` etc. its values; `items` is used by class1_fail. */
export function checkText(code: CheckCode, p: Params, lang: ProofLang, items?: Mismatch[]): { rule: string; detail: string } {
  const i = lang === "hi" ? 1 : 0;
  const q: Params = { ...p };
  if (p.label) q.label = labelText(p.label, p, lang);
  if (items) q.list = code === "area_differs_share" ? areaList(items, lang) : mismatchList(items, lang);
  const t = TEXT[code];
  let detail = fill(t.detail[i], q);
  if (lang === "en" && code === "entry_before") detail = detail.replace(`the ${q.label}`, `the ${(q.label ?? "").toLowerCase()}`);
  return { rule: fill(t.rule[i], q), detail };
}
