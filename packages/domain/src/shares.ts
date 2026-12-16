import { classIIllustration, type Answer, type InheritanceFacts, type Reason } from "./hsa-illustration.ts";
import { parseQ, qFmt } from "./proof.ts";
import { ownersFromRecord } from "./proof-case.ts";
import { nameSimilarity } from "./text.ts";
import type { CaseState } from "./types.ts";

/**
 * The website's share example. It uses the same guarded rules as WhatsApp (`classIIllustration`, Hindu Succession Act
 * ss. 8–10, one narrow supported case), worked out from the case as it is saved now; nothing derived is stored.
 *
 * Inputs, all the person's own statements (none verified):
 * - from the record check (saved in `proof`): man or woman, religion, will, own or ancestral land;
 * - from the Family screen: the date of death and the family list (relation, alive);
 * - from the record: the deceased's share in the owner field ("Name — 1/2"), only once a person has confirmed or typed it;
 * - asked on the Family tree screen (saved in `proof.shareCheck`): whether the Act applies (incl. Scheduled Tribe),
 *   whether the mother is alive (only if she is not listed), and whether the list is complete with none of the cases this
 *   tool does not cover.
 *
 * Those last answers are tied to the facts they were given against (`basis`): the deceased, the family list (names,
 * relations, alive) and the state. If any of these changes they no longer count. Everything else (the record-check answers,
 * the date of death, the deceased's share in the record) is read afresh on every call, so a change there changes or
 * withdraws the example at once. No earlier example survives a change. There is no default: an unknown fact means no
 * numbers. Excluded cases are limits of this tool, never a finding about anyone's rights.
 */

export type ShareAnswer = "" | Answer;
export type ShareCheck = {
  /** Hindu, Sikh, Jain or Buddhist, and not a member of a Scheduled Tribe (HSA s. 2). */
  hsa: ShareAnswer;
  /** Only asked when no mother is in the family list. */
  mother: ShareAnswer;
  /** "no" = the list is complete and none of: a pre-deceased child, a later death, adoption, a child in the womb, more than one or an uncertain spouse, a disputed relationship. */
  family: ShareAnswer;
  /** shareBasis(c) when these answers were given. */
  basis: string;
};
export const emptyShareCheck = (): ShareCheck => ({ hsa: "", mother: "", family: "", basis: "" });

/** The case facts the extra share answers were given against. */
export function shareBasis(c: CaseState): string {
  // Names rather than ids: a member's id can change when the case is first saved to the server.
  const nameOf = (id?: string) => (id ? c.heirs.find((h) => h.id === id)?.name.trim() ?? "?" : "");
  return JSON.stringify([c.jurisdiction, c.ownerDeceased, c.deceasedName.trim(),
    c.heirs.map((h) => [h.name.trim(), relationOf(h.relation), h.alive, nameOf(h.parentId)])]);
}

/** The relation as the share rules name it ("wife"/"husband" were used by older cases). */
function relationOf(r: string): string {
  const t = r.trim().toLowerCase();
  if (t === "wife" || t === "husband" || t === "spouse") return "Spouse";
  return t ? t[0]!.toUpperCase() + t.slice(1) : "Other";
}

export type ShareLine = { heirId: string | null; name: string; relation: string; ofInterest: string; ofHolding: string };
export type CaseShares =
  | { status: "illustration"; interest: string; shares: number; lines: ShareLine[]; stale: false }
  | { status: "unavailable"; reasons: Reason[]; /** share answers were given before a fact changed, so they were set aside */ stale: boolean };

/** What the website knows for the share rules, and which extra reasons apply that the rules engine cannot see. */
export function shareFacts(c: CaseState): { facts: InheritanceFacts; extra: Reason[]; stale: boolean; interestFrom: "record" | "unconfirmed" | "missing"; heirIds: (string | null)[] } {
  const p = c.proof ?? ({} as CaseState["proof"]);
  const saved = p.shareCheck;
  const stale = !!saved && saved.basis !== "" && saved.basis !== shareBasis(c) && !!(saved.hsa || saved.mother || saved.family);
  const sc = saved && saved.basis === shareBasis(c) ? saved : emptyShareCheck();
  const extra: Reason[] = [];

  // The deceased's share, only from the record's owner field and only once a person has checked it. Never assumed to be the whole.
  const own = ownersFromRecord(c).find((o) => o.share && c.deceasedName.trim() && nameSimilarity(o.name, c.deceasedName) >= 0.85);
  let interestFrom: "record" | "unconfirmed" | "missing" = own ? "record" : "missing";
  if (own && c.record.owner.source === "extracted") { interestFrom = "unconfirmed"; extra.push({ code: "interest-unconfirmed", kind: "unknown" }); }

  const date = /^\d{4}-\d{2}-\d{2}$/.test(c.deathDate) ? (c.deathDate >= "2005-09-09" ? "yes" : "no") : "unsure";

  const family: { name: string; relation: string }[] = [];
  const heirIds: (string | null)[] = [];
  let motherListed: "alive" | "dead" | null = null;
  for (const h of c.heirs) {
    const rel = relationOf(h.relation);
    if (rel === "Mother") motherListed = h.alive ? "alive" : motherListed ?? "dead";
    if (!h.alive) {
      // A son or daughter who has died (before or after) changes the branch rules: not covered.
      if (rel === "Son" || rel === "Daughter") { if (!extra.some((r) => r.code === "deceased-child")) extra.push({ code: "deceased-child", kind: "coverage" }); }
      // A wife or mother who has died is not an heir only if she died first; "the list is complete, no later death" covers that.
      continue;
    }
    family.push({ name: h.name.trim(), relation: rel }); heirIds.push(h.id);
  }
  const motherAlive: InheritanceFacts["motherAlive"] = motherListed === "alive" ? "listed" : motherListed === "dead" ? "no" : (sc.mother || "unsure");
  const facts: InheritanceFacts = {
    hsaApplies: p.religion === "other" ? "no" : sc.hsa || "unsure",
    deceasedSex: p.deceasedSex === "male" ? "male" : p.deceasedSex === "female" ? "female" : "unsure",
    diedOnOrAfter2005: date,
    will: p.will === "no" ? "none" : p.will === "yes" ? "exists" : "unsure",
    property: p.property === "self" ? "separate" : p.property === "ancestral" ? "ancestral" : "unsure",
    interest: own && interestFrom === "record" ? parseQ(own.share) ?? { n: 0n, d: 1n } : null,
    family, motherAlive, complications: sc.family || "unsure",
  };
  return { facts, extra, stale, interestFrom, heirIds };
}

/**
 * CONDITIONAL ILLUSTRATION ONLY, for the one supported case; otherwise the reasons. Null when the case does not say the
 * recorded owner has died. Never a legal determination of heirs or entitlements.
 */
export function illustrateShares(c: CaseState): CaseShares | null {
  if (!c.ownerDeceased || !c.deceasedName.trim()) return null;
  const { facts, extra, stale, heirIds } = shareFacts(c);
  const r = classIIllustration(facts, c.jurisdiction);
  if (r.status === "unavailable" || extra.length) {
    // An unchecked share is the more useful reason; "not known" would only repeat it.
    const engine = r.status === "unavailable" ? r.reasons.filter((x) => !(x.code === "interest-unknown" && extra.some((e) => e.code === "interest-unconfirmed"))) : [];
    const reasons = [...extra, ...engine];
    return { status: "unavailable", reasons: reasons.filter((x, i) => reasons.findIndex((y) => y.code === x.code) === i), stale };
  }
  const used = new Set<number>();
  const lines = r.lines.map((l) => {
    const i = facts.family.findIndex((m, j) => !used.has(j) && m.name === l.name && m.relation === l.relation);
    if (i >= 0) used.add(i);
    return { heirId: i >= 0 ? heirIds[i]! : null, name: l.name, relation: l.relation, ofInterest: qFmt(l.ofInterest), ofHolding: qFmt(l.ofHolding) };
  });
  return { status: "illustration", interest: qFmt(r.interest), shares: r.shares, lines, stale: false };
}

/** Shown with every example, [Hindi, English]. */
export const SHARE_LABEL: [string, string] = ["शर्तों के साथ उदाहरण — यह सत्यापित हक़ या इंतक़ाल का आदेश नहीं है", "Conditional illustration — not a verified entitlement or mutation order"];
export const SHARE_CONDITIONS: [string, string] = [
  "अगर हिंदू उत्तराधिकार अधिनियम लागू होता है, इस ज़मीन की कोई प्रभावी वसीयत नहीं है, बताई गई परिवार की सूची पूरी है, और यह दिवंगत का अपना (अलग) हिस्सा है — ये सब आपकी बताई बातें हैं और सत्यापित नहीं हैं।",
  "If the Hindu Succession Act applies, there is no effective will for this property, the stated family list is complete, and this is the deceased's separate property interest. All of these are your statements; none is verified.",
];
export const SHARE_CAVEAT: [string, string] = [
  "यह काग़ज़ पर हिस्सा है — इससे यह तय नहीं होता कि कौन-सा खेत किसे मिलेगा। बँटवारा और इंतक़ाल अलग क़दम हैं। इंतक़ाल राजस्व अधिकारी दर्ज करते हैं; वह सिर्फ़ रिकॉर्ड बदलता है, मालिकाना हक़ तय नहीं करता, और न इंतक़ाल, न जमाबंदी मालिकाना हक़ का अंतिम सबूत है। मालिकाना हक़, वारिसों या हिस्सों पर विवाद दीवानी अदालत तय करती है।",
  "This is a share on paper; it does not say which plot anyone gets. Partition and mutation are separate steps. Revenue officers decide whether to record a mutation, which only updates the record and does not decide ownership; neither a mutation nor the Jamabandi is final proof of ownership. A dispute about ownership, the heirs or the shares is decided by a civil court.",
];
