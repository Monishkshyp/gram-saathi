/**
 * CONDITIONAL ILLUSTRATION of how a deceased person's interest would be divided among Class I heirs under the
 * Hindu Succession Act, 1956 — for one narrow, explicitly supported case only. Used by the WhatsApp journey.
 * The website's `illustrateShares` (shares.ts) uses this too.
 *
 * Source: Hindu Succession Act, 1956, current text on India Code (read 16 Dec 2026): s. 2 (application), s. 4 (sub-section (2)
 * omitted by Act 39 of 2005 w.e.f. 9-9-2005), s. 6(3) (coparcenary interest: deemed partition first), s. 8 (Class I first),
 * s. 9 (Class I take simultaneously, to the exclusion of all others), s. 10 Rules 1–2 (widows together one share; each
 * surviving son, daughter and the mother one share), ss. 15–16 (female intestate: different rules), s. 20 (child in womb),
 * s. 30 (wills), and the Class I Schedule.
 *
 * Supported: a male Hindu (as the person states) who died intestate on or after 9 Sep 2005, the land his separate (not
 * coparcenary) interest, his interest in the khewat stated as a fraction, a complete family list whose Class I heirs are
 * only: one widow, sons, daughters, mother — and none of: a pre-deceased child, a later death, adoption, a child in the womb,
 * more than one or an uncertain spouse, a disputed relationship. Anything else returns "unavailable" with a reason that says
 * whether a fact is not known yet, or the case is outside what this tool covers. An excluded case is a limit of this tool,
 * never a finding that anyone lacks a right: it never decides who the heirs are or what they are entitled to.
 */
import { q, qDiv, qFmt, qMul, type Q } from "./proof.ts";

export type Answer = "yes" | "no" | "unsure";
export interface InheritanceFacts {
  /** All of these are the person's statements (provenance: "you told me"); none is verified. */
  hsaApplies: Answer;
  diedOnOrAfter2005: Answer;
  deceasedSex: "male" | "female" | "unsure";
  will: "none" | "exists" | "disputed" | "unsure";
  property: "separate" | "ancestral" | "unsure";
  /** The deceased's share of the whole holding (khewat), as typed; null = not sure. */
  interest: Q | null;
  /** The family list exactly as supplied (relation is the bot's English relation word). */
  family: { name: string; relation: string }[];
  /** Asked only when no mother is in the list. */
  motherAlive: Answer | "listed";
  /** "no" = none of: pre-deceased child, later death, adoption, child in womb, several/uncertain spouses, disputed relationship. */
  complications: Answer;
}
/** unknown = a fact is not known yet; coverage = outside what this tool works out (never "no legal right"). */
export type ReasonKind = "unknown" | "coverage";
export interface Reason { code: string; kind: ReasonKind }
export interface IllustrationLine { name: string; relation: string; ofInterest: Q; ofHolding: Q }
export type Illustration =
  | { status: "illustration"; interest: Q; shares: number; lines: IllustrationLine[]; assumptions: string[] }
  | { status: "unavailable"; reasons: Reason[] };

const CLASS1_SIMPLE = new Set(["Spouse", "Son", "Daughter", "Mother"]);
const BRANCH = new Set(["Grandson", "Granddaughter"]);
const CLASS2 = new Set(["Father", "Brother", "Sister"]);

export function classIIllustration(f: InheritanceFacts, jurisdiction: string): Illustration {
  const reasons: Reason[] = [];
  const add = (code: string, kind: ReasonKind) => reasons.push({ code, kind });
  if (jurisdiction !== "HR") add("jurisdiction", "coverage");
  if (f.hsaApplies === "no") add("hsa-not-applicable", "coverage"); else if (f.hsaApplies === "unsure") add("hsa-unknown", "unknown");
  if (f.deceasedSex === "female") add("female", "coverage"); else if (f.deceasedSex === "unsure") add("sex-unknown", "unknown");
  if (f.diedOnOrAfter2005 === "no") add("before-2005", "coverage"); else if (f.diedOnOrAfter2005 === "unsure") add("date-unknown", "unknown");
  if (f.will === "exists" || f.will === "disputed") add("will", "coverage"); else if (f.will === "unsure") add("will-unknown", "unknown");
  if (f.property === "ancestral") add("coparcenary", "coverage"); else if (f.property === "unsure") add("property-unknown", "unknown");
  if (!f.interest) add("interest-unknown", "unknown");
  else if (f.interest.n <= 0n || f.interest.n > f.interest.d) add("interest-invalid", "unknown");
  if (f.complications === "yes") add("complex-family", "coverage"); else if (f.complications === "unsure") add("family-unsure", "unknown");
  if (f.motherAlive === "unsure") add("mother-unknown", "unknown");
  const spouses = f.family.filter(m => m.relation === "Spouse").length;
  if (spouses > 1) add("several-spouses", "coverage");
  if (f.family.some(m => BRANCH.has(m.relation))) add("branch", "coverage");
  if (f.family.some(m => !CLASS1_SIMPLE.has(m.relation) && !BRANCH.has(m.relation) && !CLASS2.has(m.relation))) add("other-relation", "coverage");
  const heirs = f.family.filter(m => CLASS1_SIMPLE.has(m.relation));
  if (f.motherAlive === "yes") heirs.push({ name: "", relation: "Mother" });
  if (!heirs.length) add("no-class1", "coverage");
  if (reasons.length) return { status: "unavailable", reasons };
  // s. 10 Rule 1: the widow takes one share; Rule 2: each son, each daughter and the mother take one share each.
  const n = heirs.length; // one widow at most here, so one share per listed person
  const each = qDiv(q(1), q(n));
  return {
    status: "illustration", interest: f.interest!, shares: n,
    lines: heirs.map(h => ({ name: h.name, relation: h.relation, ofInterest: each, ofHolding: qMul(each, f.interest!) })),
    assumptions: ["hsa", "no-will", "complete-family", "separate-interest", "interest-as-typed", "after-2005"],
  };
}

export const fmtQ = qFmt;

/** Plain-language reason for each code, [Hindi, English]. Shared by WhatsApp and the website so both say the same thing. */
export const REASON_TEXT: Record<string, [string, string]> = {
  jurisdiction: ['यह टूल सिर्फ़ हरियाणा के लिए उदाहरण देता है।', 'This tool gives examples for Haryana only.'],
  'hsa-not-applicable': ['आपने बताया कि हिंदू उत्तराधिकार अधिनियम लागू नहीं होता। तब दूसरा क़ानून तय करता है, और इस टूल में उसके नियम नहीं हैं।', 'You said the Hindu Succession Act does not apply. Another law then decides, and this tool has no rules for it.'],
  'hsa-unknown': ['यह पता नहीं कि हिंदू उत्तराधिकार अधिनियम लागू होता है या नहीं।', 'It is not known whether the Hindu Succession Act applies.'],
  female: ['महिला की संपत्ति के लिए अलग नियम हैं (धारा 15–16); यह टूल उनका हिसाब नहीं करता।', "A woman's property follows different rules (ss. 15–16), and this tool does not work them out."],
  'sex-unknown': ['पुरुष या महिला — यह पता नहीं, और दोनों के नियम अलग हैं।', 'Whether the deceased was a man or a woman is not known, and the rules differ.'],
  'before-2005': ['मृत्यु 9 सितंबर 2005 से पहले हुई। तब खेती की ज़मीन पर दूसरे नियम लागू हो सकते थे, और यह टूल उनका हिसाब नहीं करता। इसका मतलब यह नहीं कि वारिसों का कोई हक़ नहीं है।', 'The death was before 9 Sep 2005. Different rules may have applied to agricultural land then, and this tool does not work them out. That does not mean the heirs have no rights.'],
  'date-unknown': ['मृत्यु 9 सितंबर 2005 से पहले हुई या बाद में, यह पता नहीं।', 'Whether the death was before or after 9 Sep 2005 is not known.'],
  will: ['वसीयत है (या उस पर विवाद है)। वसीयत से तय हो सकता है कि यह ज़मीन किसे मिले (धारा 30)। यह टूल वसीयत नहीं परखता, उसके हिसाब से हिस्से नहीं निकालता, और यह नहीं कह सकता कि वसीयत वैध है या नहीं।', 'There is a will, or one is disputed. A will can decide how this land passes (s. 30). This tool does not assess wills or work out shares under one, and cannot say whether the will is valid.'],
  'will-unknown': ['वसीयत है या नहीं, यह पता नहीं। "पता नहीं" को "वसीयत नहीं" नहीं माना जाता।', 'Whether there is a will is not known. "Not sure" is not treated as "no will".'],
  coparcenary: ['पुश्तैनी / संयुक्त परिवार की ज़मीन में पहले काल्पनिक बँटवारा माना जाता है (धारा 6(3)); यह टूल उसका हिसाब नहीं करता।', 'Ancestral / joint-family land first needs a notional partition (s. 6(3)), and this tool does not work that out.'],
  'property-unknown': ['ज़मीन उनकी अपनी थी या पुश्तैनी, यह पता नहीं।', 'Whether the land was their own or ancestral is not known.'],
  'interest-unknown': ['खेवट में उनका हिस्सा पता नहीं।', 'Their share of the khewat is not known.'],
  'interest-invalid': ['खेवट में उनका हिस्सा साफ़ नहीं है।', 'Their share of the khewat is not clear.'],
  'complex-family': ['पहले गुज़री संतान, बाद में हुई मृत्यु, गोद लेना, होने वाला बच्चा, एक से ज़्यादा या अनिश्चित पति/पत्नी, या विवादित रिश्ते — इनके नियम यह टूल शामिल नहीं करता।', 'A pre-deceased child, a later death, adoption, an expected child, more than one or an uncertain spouse, or a disputed relationship needs rules this tool does not cover.'],
  'family-unsure': ['परिवार की सूची पूरी है या नहीं, यह पता नहीं।', 'Whether the family list is complete is not known.'],
  'mother-unknown': ['उनकी माँ जीवित हैं या नहीं, यह पता नहीं (माँ पहली श्रेणी की वारिस हैं)।', 'Whether their mother is alive is not known (a mother is a Class I heir).'],
  'several-spouses': ['सूची में एक से ज़्यादा पति/पत्नी हैं; यह टूल यह स्थिति शामिल नहीं करता।', 'The list has more than one spouse, and this tool does not cover that.'],
  branch: ['सूची में पोते/पोती हैं, यानी कोई संतान पहले गुज़र गई; यह टूल वह शाखा शामिल नहीं करता।', 'Grandchildren in the list mean a child died earlier, and this tool does not cover that branch.'],
  'other-relation': ['सूची में कोई ऐसा रिश्ता है जो यह टूल शामिल नहीं करता।', 'Someone in the list has a relationship this tool does not cover.'],
  'deceased-child': ['सूची में कोई बेटा या बेटी गुज़र चुके हैं (पहले या बाद में); यह टूल वह शाखा शामिल नहीं करता।', 'A son or daughter in the list has died (before or after them), and this tool does not cover that branch.'],
  'interest-unconfirmed': ['खेवट में उनका हिस्सा सिर्फ़ स्कैन से पढ़ा गया है; आपने अभी उसे जाँचा नहीं है।', 'Their share of the khewat was only read from a scan and has not been checked by you yet.'],
  'no-class1': ['सूची में पहली श्रेणी का कोई वारिस (पत्नी, बेटा, बेटी, माँ) नहीं है; बाकी श्रेणियाँ यह टूल शामिल नहीं करता।', 'No Class I heir (wife, son, daughter, mother) is in the list, and this tool does not cover the other classes.'],
};
/** How each kind of reason is labelled, [Hindi, English]. */
export const KIND_TEXT: Record<ReasonKind, [string, string]> = {
  unknown: ['अभी पता नहीं', 'not known yet'],
  coverage: ['इस टूल की सीमा', 'a limit of this tool'],
};
/**
 * Who decides what, [Hindi, English]. Sources: Punjab Land Revenue Act 1887 s. 34 (report to the patwari) and s. 45 (a person
 * aggrieved by an entry may sue in a civil court for a declaration); Haryana Revenue Services list (uncontested mutations
 * attested by the Circle Revenue Officer); Supreme Court, Suraj Bhan v. Financial Commissioner (2007) 6 SCC 186 and
 * Jitendra Singh v. State of M.P. (SLP (C) 13146/2021, 6 Sep 2021): a mutation entry is for fiscal purposes, does not confer
 * title, and title is decided by a competent civil court.
 */
export const WHO_DECIDES: [string, string] = [
  'इंतक़ाल (रिकॉर्ड में नाम चढ़ाना) दर्ज करना है या नहीं, यह राजस्व अधिकारी तय करते हैं; बिना विवाद वाले इंतक़ाल को सर्किल राजस्व अधिकारी तसदीक़ करते हैं। इंतक़ाल सिर्फ़ लगान के लिए रिकॉर्ड बदलता है, इससे यह तय नहीं होता कि ज़मीन का मालिक कौन है। अगर कोई इस पर विवाद करे कि ज़मीन किसकी है, वारिस कौन हैं या वसीयत वैध है या नहीं, तो यह दीवानी (सिविल) अदालत तय करती है।',
  'Revenue officers decide whether to record a mutation; an uncontested mutation is attested by the Circle Revenue Officer. A mutation only updates the record for land revenue: it does not decide who owns the land. If anyone disputes who owns the land, who the heirs are or whether a will is valid, a civil court decides.',
];
/** Shown with every "no numbers" answer, [Hindi, English]. */
export const NO_NUMBERS_NOTE: [string, string] = [
  'अंक न दिखाने का मतलब यह नहीं कि किसी का विरासत में हक़ नहीं है। इसका मतलब सिर्फ़ इतना है कि यह टूल इस मामले का उदाहरण नहीं दे सकता। इंतक़ाल राजस्व अधिकारी दर्ज करते हैं; मालिकाना हक़, वारिसों या वसीयत पर विवाद दीवानी अदालत तय करती है।',
  'No numbers does not mean that anyone has no right to inherit. It only means this tool cannot give an example for this case. Revenue officers decide mutations (the record entry); a dispute about ownership, the heirs or a will is decided by a civil court.',
];
