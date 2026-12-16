/**
 * Khewat Proof Engine — replays a land holding's mutation chain and checks each entry against
 * arithmetic invariants and the intestate-succession rules of the Hindu Succession Act, 1956
 * (sections 8, 9, 10 and the Schedule, Class I).
 *
 * It NEVER says a record is "proven" or "legal". Every entry gets one of four results:
 *   consistent       — the entry agrees with every rule we checked
 *   inconsistent     — the entry breaks a rule we checked (with the exact numbers)
 *   expert_review    — the case falls outside the rules we model; a lawyer / revenue officer must look
 *   insufficient     — a key value is missing or not yet confirmed by the helper
 * Fractions are exact (BigInt), so 1/3 + 1/3 + 1/3 is exactly 1.
 */

import { checkText, type CheckCode, type Mismatch, type Params } from "./proof-text.ts";
import { fmtArea, parseArea } from "./proof-area.ts";

// ---------- exact fractions ----------
export type Q = { n: bigint; d: bigint };
const bgcd = (a: bigint, b: bigint): bigint => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
export const q = (n: bigint | number, d: bigint | number = 1n): Q => {
  let N = BigInt(n), D = BigInt(d);
  if (D === 0n) throw new Error("zero denominator");
  if (D < 0n) { N = -N; D = -D; }
  const g = bgcd(N, D) || 1n;
  return { n: N / g, d: D / g };
};
export const qAdd = (a: Q, b: Q) => q(a.n * b.d + b.n * a.d, a.d * b.d);
export const qSub = (a: Q, b: Q) => q(a.n * b.d - b.n * a.d, a.d * b.d);
export const qMul = (a: Q, b: Q) => q(a.n * b.n, a.d * b.d);
export const qDiv = (a: Q, b: Q) => q(a.n * b.d, a.d * b.n);
export const qEq = (a: Q, b: Q) => a.n === b.n && a.d === b.d;
export const qCmp = (a: Q, b: Q) => { const x = a.n * b.d - b.n * a.d; return x === 0n ? 0 : x < 0n ? -1 : 1; };
export const qSum = (xs: Q[]) => xs.reduce(qAdd, q(0));
export const qFmt = (a: Q) => (a.n === 0n ? "0" : a.d === 1n ? String(a.n) : `${a.n}/${a.d}`);
/** "1/4", "3", "0.25" → exact fraction; null when it cannot be read. */
export function parseQ(s: string | null | undefined): Q | null {
  if (s == null) return null;
  const t = s.trim();
  let m = t.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (m) return m[2] === undefined || BigInt(m[2]) === 0n ? null : q(BigInt(m[1]!), BigInt(m[2]));
  m = t.match(/^(\d+)(?:\.(\d+))?$/);
  if (m) { const dec = m[2] ?? ""; return q(BigInt((m[1] ?? "0") + dec), 10n ** BigInt(dec.length)); }
  return null;
}

// ---------- input ----------
/** A value read from a paper. `confirmed` means a person (owner or helper) checked it against the paper. */
export type Val<T> = { value: T | null; confirmed: boolean };
export const known = <T,>(value: T): Val<T> => ({ value, confirmed: true });
export const unread = <T,>(): Val<T> => ({ value: null, confirmed: false });

export type ProofRelation = "widow" | "son" | "daughter" | "mother" | "father" | "brother" | "sister" | "grandson" | "granddaughter" | "son's widow" | "other";
export type Member = { id: string; name: string; relation: ProofRelation; alive: boolean; /** for grandchildren and a son's widow: the child of the deceased they descend from */ via?: string };
export type Person = { id: string; name: string };

export type InheritanceEntry = {
  kind: "inheritance";
  id: string;
  mutationNo: string;
  deceasedId: string;
  /** transaction date = date of death: decides which law applies */
  deathDate: Val<string>;
  /** mutation entry date: when the revenue record was changed */
  entryDate: Val<string>;
  deceasedSex: Val<"male" | "female">;
  religion: Val<"hindu" | "other">;
  will: Val<boolean>;
  /** self-acquired (s.8 applies) or ancestral joint-family land (s.6(3) notional partition first) */
  property: Val<"self" | "ancestral" | "unknown">;
  family: Member[];
  /** the shares the mutation actually wrote */
  recorded: { personId: string; share: Val<string> }[];
};
export type TransferEntry = {
  kind: "sale" | "gift";
  id: string;
  mutationNo: string;
  fromId: string;
  toId: string;
  share: Val<string>;
  /** transaction date = date of the registered deed */
  deedDate: Val<string>;
  entryDate: Val<string>;
};
/**
 * Partition of the joint khewat (Punjab Land Revenue Act 1887, Chapter IX, as applicable in Haryana).
 * Before it, every co-owner holds an undivided share: a fraction of the whole khewat, not a physical piece.
 * The partition gives each co-owner a separate parcel; `area` is the parcel's area as written (e.g. "4K-10M").
 */
export type PartitionEntry = {
  kind: "partition";
  id: string;
  mutationNo: string;
  /** transaction date = date of the partition order or agreement */
  partitionDate: Val<string>;
  entryDate: Val<string>;
  parcels: { personId: string; area: Val<string> }[];
};
export type ChainEntry = InheritanceEntry | TransferEntry | PartitionEntry;
export type Chain = {
  khewat: string; village: string; people: Person[]; start: { personId: string; share: string }[]; entries: ChainEntry[];
  /** the khewat's total recorded area, as written (e.g. "8K-0M"); needed only to check a partition */
  area?: Val<string>;
};

// ---------- output ----------
export type Outcome = "consistent" | "inconsistent" | "expert_review" | "insufficient";
export type CheckState = "ok" | "fail" | "review" | "missing";
/** `rule` and `detail` are English; use checkText(code, p, "hi", items) for Hindi. */
export type Check = { code: CheckCode; p: Params; items?: Mismatch[]; rule: string; state: CheckState; detail: string; law?: string };
export type ShareRow = { personId: string; name: string; expected?: string; recorded?: string; ok?: boolean };
export type StepResult = {
  entryId: string;
  mutationNo: string;
  kind: ChainEntry["kind"];
  outcome: Outcome;
  checks: Check[];
  shares: ShareRow[];
  before: { name: string; share: string }[];
  after: { name: string; share: string }[];
  /** partition steps only: each owner's NOTIONAL area before (undivided share × total area), formatted "K-M" */
  areaBefore?: { name: string; area: string }[];
  /** partition steps only: each owner's parcel after the partition, formatted "K-M" */
  areaAfter?: { name: string; area: string }[];
};
export type ProofResult = { outcome: Outcome; steps: StepResult[]; total: string; summary: string };

const mk = (code: CheckCode, state: CheckState, p: Params = {}, law?: string, items?: Mismatch[]): Check => ({ code, p, items, state, law, ...checkText(code, p, "en", items) });

/** Hindu Succession (Amendment) Act, 2005 came into force on 9 Sep 2005; it omitted s.4(2), so HSA governs agricultural land for deaths from that day. */
export const HSA_2005 = "2005-09-09";
const PLRA_IX = "Punjab Land Revenue Act 1887 (Haryana), Ch. IX";
const isDate = (s: string | null) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const RANK: Record<Outcome, number> = { consistent: 0, expert_review: 1, insufficient: 2, inconsistent: 3 };
const worst = (xs: Outcome[]): Outcome => xs.reduce<Outcome>((w, o) => (RANK[o] > RANK[w] ? o : w), "consistent");
const outcomeOf = (checks: Check[]): Outcome =>
  checks.some((c) => c.state === "fail") ? "inconsistent" : checks.some((c) => c.state === "missing") ? "insufficient" : checks.some((c) => c.state === "review") ? "expert_review" : "consistent";

export type ShareNote = { code: "branch" | "widows"; p: Params };
/**
 * Class I distribution under HSA s.8(a), s.9 and s.10 for a male Hindu dying intestate.
 *  - Rule 1/2 (s.10): all widows together take one share, split equally among them.
 *  - Rule 2 (s.10): each surviving son, daughter and the mother take one share each.
 *  - Rule 3 (s.10): each predeceased son/daughter's branch takes one share; inside the branch it goes to
 *    their surviving children (and, for a predeceased son, his widow) equally.
 */
export function classOneShares(family: Member[], estate: Q): { shares: Map<string, Q>; notes: ShareNote[] } | { unsupported: "great_grandchildren" | "no_class1"; p: Params } {
  const notes: ShareNote[] = [];
  const widows = family.filter((m) => m.relation === "widow" && m.alive);
  const direct = family.filter((m) => (m.relation === "son" || m.relation === "daughter" || m.relation === "mother") && m.alive);
  const branches: Member[][] = [];
  for (const c of family.filter((m) => (m.relation === "son" || m.relation === "daughter") && !m.alive)) {
    const inBranch = family.filter((m) => m.via === c.id && ((m.relation === "grandson" || m.relation === "granddaughter") || (m.relation === "son's widow" && c.relation === "son")));
    if (inBranch.some((m) => !m.alive && m.relation !== "son's widow")) return { unsupported: "great_grandchildren", p: { name: c.name } };
    const living = inBranch.filter((m) => m.alive);
    if (living.length) { branches.push(living); notes.push({ code: "branch", p: { name: c.name, heirs: living.map((m) => m.name).join(", ") } }); }
  }
  const units = (widows.length ? 1 : 0) + direct.length + branches.length;
  if (units === 0) return { unsupported: "no_class1", p: {} };
  const unit = qDiv(estate, q(units));
  const shares = new Map<string, Q>();
  const give = (id: string, s: Q) => shares.set(id, qAdd(shares.get(id) ?? q(0), s));
  widows.forEach((w) => give(w.id, qDiv(unit, q(widows.length))));
  if (widows.length > 1) notes.push({ code: "widows", p: { n: String(widows.length) } });
  direct.forEach((m) => give(m.id, unit));
  branches.forEach((b) => b.forEach((m) => give(m.id, qDiv(unit, q(b.length)))));
  return { shares, notes };
}

export function runProof(chain: Chain): ProofResult {
  const name = new Map(chain.people.map((p) => [p.id, p.name]));
  const nm = (id: string) => name.get(id) ?? id;
  const hold = new Map<string, Q>();
  for (const s of chain.start) { const v = parseQ(s.share); if (v) hold.set(s.personId, qAdd(hold.get(s.personId) ?? q(0), v)); }
  const total = qSum([...hold.values()]);
  const snapshot = () => [...hold.entries()].filter(([, v]) => v.n !== 0n).map(([id, v]) => ({ name: nm(id), share: qFmt(v) }));
  const steps: StepResult[] = [];
  let partitionedAt: string | null = null;
  const startCheck = qEq(total, q(1)) ? mk("start_sum", "ok", { total: qFmt(total) }) : mk("start_not_one", "fail", { total: qFmt(total) });

  for (const e of chain.entries) {
    const checks: Check[] = steps.length === 0 ? [startCheck] : [];
    const shares: ShareRow[] = [];
    const before = snapshot();
    const need = (label: string, v: Val<unknown>, extra: Params = {}) => {
      if (v.value == null || v.value === "") { checks.push(mk("missing", "missing", { label, ...extra })); return false; }
      if (!v.confirmed) { checks.push(mk("unconfirmed", "missing", { label, value: String(v.value), ...extra })); return false; }
      return true;
    };
    const dates = (label: string, tx: Val<string>, entry: Val<string>) => {
      const a = need(label, tx), b = need("entry", entry);
      if (a && !isDate(tx.value)) checks.push(mk("bad_date", "fail", { label, value: String(tx.value) }));
      if (b && !isDate(entry.value)) checks.push(mk("bad_date", "fail", { label: "entry", value: String(entry.value) }));
      if (a && b && isDate(tx.value) && isDate(entry.value)) {
        checks.push(entry.value! < tx.value! ? mk("entry_before", "fail", { label, tx: tx.value!, entry: entry.value! }) : mk("entry_after", "ok", { label, tx: tx.value!, entry: entry.value! }));
      }
    };

    if (partitionedAt != null) {
      // after a partition each parcel is a separate holding; share arithmetic on the old khewat no longer applies
      if (e.kind === "inheritance") dates("death", e.deathDate, e.entryDate);
      else if (e.kind === "partition") dates("partition", e.partitionDate, e.entryDate);
      else dates(e.kind === "sale" ? "deed_sale" : "deed_gift", e.deedDate, e.entryDate);
      checks.push(mk("after_partition", "review", { mutationNo: partitionedAt }, PLRA_IX));
      steps.push({ entryId: e.id, mutationNo: e.mutationNo, kind: e.kind, outcome: outcomeOf(checks), checks, shares, before, after: snapshot() });
      continue;
    }
    let areaBefore: StepResult["areaBefore"], areaAfter: StepResult["areaAfter"];

    if (e.kind === "partition") {
      dates("partition", e.partitionDate, e.entryDate);
      partitionedAt = e.mutationNo;
      const holders = [...hold.entries()].filter(([, v]) => v.n > 0n);
      const holderIds = new Set(holders.map(([id]) => id));
      const area = chain.area ?? { value: null, confirmed: false };
      let whole: Q | null = null;
      if (need("area_total", area)) {
        whole = parseArea(area.value);
        if (!whole) checks.push(mk("not_area", "fail", { label: "area_total", value: String(area.value) }));
      }
      const parcel = new Map<string, Q>();
      let parcelsOk = true;
      for (const pc of e.parcels) {
        if (!need("area_for", pc.area, { name: nm(pc.personId) })) { parcelsOk = false; continue; }
        const v = parseArea(pc.area.value);
        if (!v) { parcelsOk = false; checks.push(mk("not_area", "fail", { label: "area_for", name: nm(pc.personId), value: String(pc.area.value) })); continue; }
        parcel.set(pc.personId, qAdd(parcel.get(pc.personId) ?? q(0), v));
      }
      const partyIds = new Set(e.parcels.map((pc) => pc.personId));
      const left = holders.filter(([id]) => !partyIds.has(id)).map(([id]) => nm(id));
      const outsiders = [...partyIds].filter((id) => !holderIds.has(id)).map(nm);
      if (left.length) checks.push(mk("partition_left_out", "fail", { names: left.join(", ") }, PLRA_IX));
      if (outsiders.length) checks.push(mk("partition_outsider", "fail", { names: outsiders.join(", "), khewat: chain.khewat }, PLRA_IX));
      if (!left.length && !outsiders.length) checks.push(mk("partition_owners_ok", "ok", { names: holders.map(([id]) => nm(id)).join(", ") }, PLRA_IX));
      if (whole) {
        checks.push(mk("undivided", "ok", { total: fmtArea(whole) }, PLRA_IX));
        areaBefore = holders.map(([id, v]) => ({ name: nm(id), area: fmtArea(qMul(v, whole!)) }));
      }
      if (parcel.size) areaAfter = [...parcel.entries()].map(([id, v]) => ({ name: nm(id), area: fmtArea(v) }));
      if (whole && parcelsOk) {
        const sum = qSum([...parcel.values()]);
        const diff = qCmp(sum, whole) >= 0 ? qSub(sum, whole) : qSub(whole, sum);
        checks.push(qEq(sum, whole)
          ? mk("area_conserved", "ok", { sum: fmtArea(sum), total: fmtArea(whole) })
          : mk("area_not_conserved", "fail", { sum: fmtArea(sum), total: fmtArea(whole), diff: fmtArea(diff) }));
      }
      if (whole) {
        const differ: Mismatch[] = [];
        let compared = 0;
        for (const [id, share] of holders) {
          const got = parcel.get(id);
          if (!got) continue;
          compared++;
          const notional = qMul(share, whole);
          if (!qEq(got, notional)) differ.push({ name: nm(id), got: fmtArea(got), rule: fmtArea(notional) });
        }
        if (differ.length) checks.push(mk("area_differs_share", "review", {}, PLRA_IX, differ));
        else if (compared && parcelsOk) checks.push(mk("area_matches_share", "ok"));
      }
    } else if (e.kind === "inheritance") {
      const estate = hold.get(e.deceasedId) ?? q(0);
      dates("death", e.deathDate, e.entryDate);
      if (estate.n === 0n) checks.push(mk("no_holding", "fail", { name: nm(e.deceasedId), khewat: chain.khewat }));
      const sexOk = need("sex", e.deceasedSex), relOk = need("religion", e.religion), willOk = need("will", e.will), propOk = need("property", e.property);
      let modelled = sexOk && relOk && willOk && propOk;
      if (propOk && e.property.value === "ancestral") { modelled = false; checks.push(mk("ancestral", "review", {}, "HSA s.6(3)")); }
      if (propOk && e.property.value === "unknown") { modelled = false; checks.push(mk("property_unknown", "review", {}, "HSA s.6(3), s.8")); }
      const unplaced = e.family.filter((m) => m.relation === "other");
      if (unplaced.length) { modelled = false; checks.push(mk("unplaced", "review", { names: unplaced.map((m) => m.name).join(", ") }, "HSA Schedule, Class I")); }
      if (relOk && e.religion.value !== "hindu") { modelled = false; checks.push(mk("other_law", "review")); }
      if (willOk && e.will.value) { modelled = false; checks.push(mk("will", "review", {}, "HSA s.30")); }
      if (sexOk && e.deceasedSex.value === "female") { modelled = false; checks.push(mk("female", "review", {}, "HSA s.15")); }
      if (isDate(e.deathDate.value) && e.deathDate.confirmed && e.deathDate.value! < HSA_2005) { modelled = false; checks.push(mk("pre2005", "review", { date: e.deathDate.value! }, "HSA s.4(2), omitted 2005")); }

      const rec = new Map<string, Q>();
      let recOk = true;
      for (const r of e.recorded) {
        if (!need("share_for", r.share, { name: nm(r.personId) })) { recOk = false; continue; }
        const v = parseQ(r.share.value); if (!v) { recOk = false; checks.push(mk("not_number", "fail", { value: String(r.share.value), name: nm(r.personId) })); continue; }
        rec.set(r.personId, qAdd(rec.get(r.personId) ?? q(0), v));
      }
      if (recOk && estate.n !== 0n) {
        const sum = qSum([...rec.values()]);
        checks.push(qEq(sum, estate) ? mk("conserved", "ok", { sum: qFmt(sum), name: nm(e.deceasedId) }) : mk("not_conserved", "fail", { sum: qFmt(sum), name: nm(e.deceasedId), held: qFmt(estate) }));
      }
      if (modelled && estate.n !== 0n) {
        const res = classOneShares(e.family, estate);
        if ("unsupported" in res) checks.push(mk(res.unsupported, "review", res.p, "HSA s.8"));
        else {
          res.notes.forEach((n) => checks.push(mk(n.code, "ok", n.p, "HSA s.10")));
          const ids = new Set([...res.shares.keys(), ...rec.keys()]);
          const bad: Mismatch[] = [];
          for (const id of ids) {
            const ex = res.shares.get(id) ?? q(0), got = rec.get(id);
            const ok = recOk ? qEq(ex, got ?? q(0)) : undefined;
            shares.push({ personId: id, name: nm(id), expected: qFmt(ex), recorded: got ? qFmt(got) : recOk ? "0" : undefined, ok });
            if (ok === false) bad.push({ name: nm(id), got: got ? qFmt(got) : "", rule: qFmt(ex) });
          }
          if (recOk) checks.push(bad.length ? mk("class1_fail", "fail", {}, "HSA s.8, s.9, s.10, Schedule", bad) : mk("class1_ok", "ok", {}, "HSA s.8, s.9, s.10, Schedule"));
        }
      } else {
        for (const [id, v] of rec) shares.push({ personId: id, name: nm(id), recorded: qFmt(v) });
      }
      // replay what the record says, so later entries are checked against the record as it stands
      if (recOk && qEq(qSum([...rec.values()]), estate)) { hold.delete(e.deceasedId); for (const [id, v] of rec) hold.set(id, qAdd(hold.get(id) ?? q(0), v)); }
    } else {
      dates(e.kind === "sale" ? "deed_sale" : "deed_gift", e.deedDate, e.entryDate);
      const have = hold.get(e.fromId) ?? q(0);
      if (need("share_tx", e.share)) {
        const v = parseQ(e.share.value);
        if (!v) checks.push(mk("not_number", "fail", { value: String(e.share.value), name: nm(e.fromId) }));
        else {
          shares.push({ personId: e.fromId, name: nm(e.fromId), expected: qFmt(have), recorded: qFmt(v), ok: qCmp(v, have) <= 0 });
          const p = { name: nm(e.fromId), gave: qFmt(v), held: qFmt(have) };
          if (qCmp(v, have) > 0) checks.push(mk("seller_short", "fail", p));
          else {
            checks.push(mk("seller_ok", "ok", p));
            hold.set(e.fromId, qSub(have, v)); hold.set(e.toId, qAdd(hold.get(e.toId) ?? q(0), v));
          }
        }
      }
    }
    const now = qSum([...hold.values()]);
    checks.push(qEq(now, total) ? mk("total_ok", "ok", { total: qFmt(now) }) : mk("total_fail", "fail", { now: qFmt(now), total: qFmt(total) }));
    steps.push({ entryId: e.id, mutationNo: e.mutationNo, kind: e.kind, outcome: outcomeOf(checks), checks, shares, before, after: snapshot(), ...(areaBefore ? { areaBefore } : {}), ...(areaAfter ? { areaAfter } : {}) });
  }
  const outcome = steps.length ? worst(steps.map((s) => s.outcome)) : "insufficient";
  const SUM: Record<Outcome, string> = {
    consistent: "Every mutation agrees with the rules we checked. This is not a legal opinion. Revenue officers decide mutations (the record entry); a dispute about ownership, the heirs or a will is decided by a civil court.",
    inconsistent: "At least one mutation breaks a rule we checked. Take this report to the patwari or a lawyer.",
    expert_review: "Part of this chain falls outside the rules we model. A revenue expert or lawyer needs to look.",
    insufficient: "Some key values are missing or not yet confirmed. Confirm them to finish the check.",
  };
  return { outcome, steps, total: qFmt(total), summary: SUM[outcome] };
}
