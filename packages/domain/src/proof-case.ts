import { nameSimilarity } from "./text.ts";
import type { CaseState, Heir } from "./types.ts";
import type { ShareCheck } from "./shares.ts";
import type { Chain, ChainEntry, Member, ProofRelation, Val } from "./proof.ts";

/** One mutation (intkal) as the family or helper typed it from the paper. */
export type CaseMutation = {
  id: string;
  kind: "inheritance" | "sale" | "gift";
  mutationNo: string;
  /** date of death (inheritance) or of the registered deed (sale/gift) */
  eventDate: string;
  /** date the mutation was entered in the revenue record */
  entryDate: string;
  /** inheritance: share written for each heir (by heir id); blank = not named in the mutation */
  shares: Record<string, string>;
  /** sale/gift: who gave ("deceased" is not allowed after death), to whom, how much */
  fromId: string;
  toName: string;
  share: string;
  /** a person has checked every value above against the paper */
  checked: boolean;
  /** set when the values were read from a photo by AI: what to double-check */
  fromPhoto?: { extractionId: string; low: string[]; unmatched: { name: string; share: string }[]; handwritten: boolean; synthetic: boolean; note: string };
};
export type CaseProof = {
  deceasedSex: "" | "male" | "female";
  religion: "" | "hindu" | "other";
  will: "" | "yes" | "no";
  /** self-acquired or ancestral (joint-family) land; "unknown" counts as not answered */
  property?: "" | "self" | "ancestral" | "unknown";
  mutations: CaseMutation[];
  /** Extra answers for the share example on the Family tree screen (see shares.ts). */
  shareCheck?: ShareCheck;
};
export const emptyProof = (): CaseProof => ({ deceasedSex: "", religion: "", will: "", property: "", mutations: [] });

const REL: Record<string, ProofRelation> = { spouse: "widow", son: "son", daughter: "daughter", mother: "mother", father: "father", brother: "brother", sister: "sister", grandson: "grandson", granddaughter: "granddaughter" };
export const DECEASED_ID = "deceased";

/** Owners and their shares as written in the record's owner field, e.g. "Aarav Kumar — 1/2; Meera Kumar — 1/2". */
export function ownersFromRecord(c: CaseState): { name: string; share: string | null }[] {
  return c.record.owner.value.split(/[;\n]/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const m = p.match(/(\d+\s*\/\s*\d+|\d+(?:\.\d+)?)\s*$/);
    return { name: p.replace(/[—–-]?\s*(\d+\s*\/\s*\d+|\d+(?:\.\d+)?)\s*$/, "").replace(/[—–-]\s*$/, "").trim(), share: m ? m[1]!.replace(/\s+/g, "") : null };
  });
}

/** What the check still needs before it can run on this case (empty = ready). */
export function proofGaps(c: CaseState): ("deceased" | "owner_share" | "family" | "mutation")[] {
  const gaps: ("deceased" | "owner_share" | "family" | "mutation")[] = [];
  if (!c.ownerDeceased || !c.deceasedName.trim()) gaps.push("deceased");
  if (!ownersFromRecord(c).some((o) => o.share && nameSimilarity(o.name, c.deceasedName) >= 0.85)) gaps.push("owner_share");
  if (!c.heirs.length) gaps.push("family");
  if (!(c.proof?.mutations ?? []).length) gaps.push("mutation");
  return gaps;
}

/**
 * Builds the proof chain for a family's own case: the khewat as the record shows it before the death,
 * the family tree from the Family screen, and the mutations typed in. Values count as confirmed only
 * once a person has ticked that they checked them against the paper.
 */
export function caseChain(c: CaseState): Chain {
  const p = c.proof ?? emptyProof();
  const people = [{ id: DECEASED_ID, name: c.deceasedName || "Owner" }, ...c.heirs.map((h) => ({ id: h.id, name: h.name }))];
  const idFor = (name: string, i: number) => {
    if (c.deceasedName && nameSimilarity(name, c.deceasedName) >= 0.85) return DECEASED_ID;
    const h = c.heirs.find((x) => nameSimilarity(x.name, name) >= 0.85);
    if (h) return h.id;
    const id = `owner-${i}`; people.push({ id, name }); return id;
  };
  const start = ownersFromRecord(c).filter((o) => o.share).map((o, i) => ({ personId: idFor(o.name, i), share: o.share! }));
  const v = <T,>(value: T | null | "", checked: boolean): Val<T> => ({ value: value === "" ? null : (value as T | null), confirmed: checked && value !== "" && value != null });
  const sure = <T,>(value: T | ""): Val<T> => ({ value: value === "" ? null : value, confirmed: value !== "" });
  const family: Member[] = c.heirs.map((h: Heir) => ({ id: h.id, name: h.name, relation: REL[h.relation.toLowerCase()] ?? "other", alive: h.alive, via: h.parentId }));

  const entries: ChainEntry[] = p.mutations.map((m) => {
    if (m.kind === "inheritance") {
      return {
        kind: "inheritance", id: m.id, mutationNo: m.mutationNo || "—", deceasedId: DECEASED_ID,
        deathDate: v(m.eventDate, m.checked), entryDate: v(m.entryDate, m.checked),
        deceasedSex: sure(p.deceasedSex), religion: sure(p.religion), will: p.will === "" ? { value: null, confirmed: false } : { value: p.will === "yes", confirmed: true },
        property: p.property ? { value: p.property, confirmed: true } : { value: null, confirmed: false },
        family,
        recorded: Object.entries(m.shares).filter(([, s]) => s.trim()).map(([personId, s]) => ({ personId, share: v(s.trim(), m.checked) })),
      };
    }
    const toId = `to-${m.id}`;
    people.push({ id: toId, name: m.toName || "Buyer" });
    return { kind: m.kind, id: m.id, mutationNo: m.mutationNo || "—", fromId: m.fromId, toId, share: v(m.share.trim(), m.checked), deedDate: v(m.eventDate, m.checked), entryDate: v(m.entryDate, m.checked) };
  });
  return { khewat: c.record.khewat.value || "—", village: c.record.village.value || "", people, start, entries };
}


/* ---------- AI reading of a mutation photo → a draft the person must check ---------- */

type ScanCell = { value: string | null; confidence: number };
/** The shape returned by POST /api/cases/:id/documents/:did/extract-mutation (field "mutation"). */
export type MutationScanLike = {
  isMutation: boolean; synthetic: boolean;
  quality: { readable: boolean; handwritten: boolean; note: string };
  mutation: { mutationNo: ScanCell; kind: ScanCell; eventDate: ScanCell; entryDate: ScanCell; status: ScanCell; khewat: ScanCell; fromName: ScanCell; totalArea: ScanCell };
  parties: { name: ScanCell; relation: ScanCell; share: ScanCell; area: ScanCell }[];
};
/** Below this, a value is marked for a careful look (it is still never accepted without the tick). */
export const LOW_CONFIDENCE = 0.8;

/** A printed date → YYYY-MM-DD only when it is unambiguous (day-month-year with a 4-digit year, or ISO). Otherwise "" (the person types it). */
export function isoFromPrinted(s: string | null): string {
  if (!s) return "";
  const t = s.trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return valid(+m[1]!, +m[2]!, +m[3]!);
  m = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/); // Indian records print day first
  if (m) return valid(+m[3]!, +m[2]!, +m[1]!);
  return "";
  function valid(y: number, mo: number, d: number) {
    const dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}` : "";
  }
}

/**
 * Turns an AI reading into a mutation draft for the form. Deterministic: names are matched to the family list
 * (no new people are created), dates are converted only when unambiguous, nothing missing is filled in,
 * and `checked` is always false: the person must compare it with the paper and tick it.
 */
export function mutationFromScan(scan: MutationScanLike, heirs: Heir[], extractionId: string, id: string):
  { ok: true; draft: CaseMutation } | { ok: false; reason: "not_mutation" | "unreadable" | "unsupported_kind"; kind?: string } {
  if (!scan.isMutation) return { ok: false, reason: "not_mutation" };
  if (!scan.quality.readable) return { ok: false, reason: "unreadable" };
  const m = scan.mutation;
  const kind = m.kind.value;
  if (kind !== "inheritance" && kind !== "sale" && kind !== "gift") return { ok: false, reason: "unsupported_kind", kind: kind ?? "unknown" };
  const low: string[] = [];
  const flag = (key: string, c: ScanCell) => { if (c.value === null || c.confidence < LOW_CONFIDENCE) low.push(key); };
  flag("mutationNo", m.mutationNo); flag("eventDate", m.eventDate); flag("entryDate", m.entryDate);
  const eventDate = isoFromPrinted(m.eventDate.value), entryDate = isoFromPrinted(m.entryDate.value);
  if (m.eventDate.value && !eventDate && !low.includes("eventDate")) low.push("eventDate");
  if (m.entryDate.value && !entryDate && !low.includes("entryDate")) low.push("entryDate");
  const match = (name: string | null) => (name ? c_heir(heirs, name) : undefined);
  const unmatched: { name: string; share: string }[] = [];
  const draft: CaseMutation = {
    id, kind, mutationNo: m.mutationNo.value ?? "", eventDate, entryDate,
    shares: Object.fromEntries(heirs.map((h) => [h.id, ""])), fromId: "", toName: "", share: "", checked: false,
    fromPhoto: { extractionId, low, unmatched, handwritten: scan.quality.handwritten, synthetic: scan.synthetic, note: scan.quality.note },
  };
  if (kind === "inheritance") {
    for (const p of scan.parties) {
      const h = match(p.name.value);
      if (!h) { unmatched.push({ name: p.name.value ?? "?", share: p.share.value ?? "" }); continue; }
      draft.shares[h.id] = p.share.value ?? "";
      if (p.share.value === null || p.share.confidence < LOW_CONFIDENCE || p.name.confidence < LOW_CONFIDENCE) low.push(`share:${h.id}`);
    }
  } else {
    const from = match(m.fromName.value);
    draft.fromId = from?.id ?? "";
    if (!from) { low.push("fromId"); if (m.fromName.value) unmatched.push({ name: m.fromName.value, share: "" }); }
    const to = scan.parties[0];
    draft.toName = to?.name.value ?? ""; draft.share = to?.share.value ?? "";
    if (!to || to.name.value === null || to.name.confidence < LOW_CONFIDENCE) low.push("toName");
    if (!to || to.share.value === null || to.share.confidence < LOW_CONFIDENCE) low.push("share");
  }
  return { ok: true, draft };
}
const c_heir = (heirs: Heir[], name: string) => heirs.find((h) => nameSimilarity(h.name, name) >= 0.85);
