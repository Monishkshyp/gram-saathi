/**
 * CONDITIONAL ILLUSTRATION of how a deceased person's interest would be divided among Class I heirs under the
 * Hindu Succession Act, 1956 — for one narrow, explicitly supported case only. Used by the WhatsApp journey.
 * (The website's older `illustrateShares` in shares.ts is separate and unchanged.)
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
 * whether it is an unknown fact, a legal reason, or a limit of this software. It never decides who the heirs are.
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
export type ReasonKind = "unknown" | "legal" | "coverage";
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
  if (f.hsaApplies === "no") add("hsa-not-applicable", "legal"); else if (f.hsaApplies === "unsure") add("hsa-unknown", "unknown");
  if (f.deceasedSex === "female") add("female", "coverage"); else if (f.deceasedSex === "unsure") add("sex-unknown", "unknown");
  if (f.diedOnOrAfter2005 === "no") add("before-2005", "coverage"); else if (f.diedOnOrAfter2005 === "unsure") add("date-unknown", "unknown");
  if (f.will === "exists" || f.will === "disputed") add("will", "legal"); else if (f.will === "unsure") add("will-unknown", "unknown");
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
