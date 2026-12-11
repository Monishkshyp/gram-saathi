import { nameSimilarity } from "./text.ts";
import type { CaseState, Heir } from "./types.ts";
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
};
export type CaseProof = {
  deceasedSex: "" | "male" | "female";
  religion: "" | "hindu" | "other";
  will: "" | "yes" | "no";
  /** self-acquired or ancestral (joint-family) land; "unknown" counts as not answered */
  property?: "" | "self" | "ancestral" | "unknown";
  mutations: CaseMutation[];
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
