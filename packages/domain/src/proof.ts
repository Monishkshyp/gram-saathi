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
export type ChainEntry = InheritanceEntry | TransferEntry;
export type Chain = { khewat: string; village: string; people: Person[]; start: { personId: string; share: string }[]; entries: ChainEntry[] };

// ---------- output ----------
export type Outcome = "consistent" | "inconsistent" | "expert_review" | "insufficient";
export type CheckState = "ok" | "fail" | "review" | "missing";
export type Check = { rule: string; state: CheckState; detail: string; law?: string };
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
};
export type ProofResult = { outcome: Outcome; steps: StepResult[]; total: string; summary: string };

/** Hindu Succession (Amendment) Act, 2005 came into force on 9 Sep 2005; it omitted s.4(2), so HSA governs agricultural land for deaths from that day. */
export const HSA_2005 = "2005-09-09";
const isDate = (s: string | null) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const RANK: Record<Outcome, number> = { consistent: 0, expert_review: 1, insufficient: 2, inconsistent: 3 };
const worst = (xs: Outcome[]): Outcome => xs.reduce<Outcome>((w, o) => (RANK[o] > RANK[w] ? o : w), "consistent");
const outcomeOf = (checks: Check[]): Outcome =>
  checks.some((c) => c.state === "fail") ? "inconsistent" : checks.some((c) => c.state === "missing") ? "insufficient" : checks.some((c) => c.state === "review") ? "expert_review" : "consistent";

/**
 * Class I distribution under HSA s.8(a), s.9 and s.10 for a male Hindu dying intestate.
 * Returns null when the family needs rules we do not model (handled as expert review by the caller).
 *  - Rule 1/2 (s.10): all widows together take one share, split equally among them.
 *  - Rule 2 (s.10): each surviving son, daughter and the mother take one share each.
 *  - Rule 3 (s.10): each predeceased son/daughter's branch takes one share; inside the branch it goes to
 *    their surviving children (and, for a predeceased son, his widow) equally.
 */
export function classOneShares(family: Member[], estate: Q): { shares: Map<string, Q>; notes: string[] } | { unsupported: string } {
  const notes: string[] = [];
  const widows = family.filter((m) => m.relation === "widow" && m.alive);
  const direct = family.filter((m) => (m.relation === "son" || m.relation === "daughter" || m.relation === "mother") && m.alive);
  const branches: Member[][] = [];
  for (const c of family.filter((m) => (m.relation === "son" || m.relation === "daughter") && !m.alive)) {
    const inBranch = family.filter((m) => m.via === c.id && ((m.relation === "grandson" || m.relation === "granddaughter") || (m.relation === "son's widow" && c.relation === "son")));
    if (inBranch.some((m) => !m.alive && m.relation !== "son's widow")) return { unsupported: `A grandchild through ${c.name} has also died; great-grandchildren need the full Schedule.` };
    const living = inBranch.filter((m) => m.alive);
    if (living.length) { branches.push(living); notes.push(`${c.name} died before the owner; that share goes to ${living.map((m) => m.name).join(", ")} (s.10, Rule 3).`); }
  }
  const units = (widows.length ? 1 : 0) + direct.length + branches.length;
  if (units === 0) return { unsupported: "No Class I heir is alive; the estate passes under s.8(b)–(d) (Class II or agnates), which this check does not model." };
  const unit = qDiv(estate, q(units));
  const shares = new Map<string, Q>();
  const give = (id: string, s: Q) => shares.set(id, qAdd(shares.get(id) ?? q(0), s));
  widows.forEach((w) => give(w.id, qDiv(unit, q(widows.length))));
  if (widows.length > 1) notes.push(`${widows.length} widows share one portion between them (s.10, Rule 1).`);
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

  for (const e of chain.entries) {
    const checks: Check[] = [];
    const shares: ShareRow[] = [];
    const before = snapshot();
    const need = (label: string, v: Val<unknown>) => {
      if (v.value == null || v.value === "") { checks.push({ rule: `${label} is known`, state: "missing", detail: `${label} could not be read from the papers.` }); return false; }
      if (!v.confirmed) { checks.push({ rule: `${label} is confirmed`, state: "missing", detail: `${label} (${String(v.value)}) has not been checked against the paper by a person yet.` }); return false; }
      return true;
    };
    const dates = (txLabel: string, tx: Val<string>, entry: Val<string>) => {
      const a = need(txLabel, tx), b = need("Mutation entry date", entry);
      if (a && !isDate(tx.value)) checks.push({ rule: `${txLabel} is a real date`, state: "fail", detail: `"${tx.value}" is not a valid date.` });
      if (b && !isDate(entry.value)) checks.push({ rule: "Entry date is a real date", state: "fail", detail: `"${entry.value}" is not a valid date.` });
      if (a && b && isDate(tx.value) && isDate(entry.value)) {
        if (entry.value! < tx.value!) checks.push({ rule: "Mutation entered after the event", state: "fail", detail: `Mutation entered on ${entry.value}, before the ${txLabel.toLowerCase()} ${tx.value}.` });
        else checks.push({ rule: "Mutation entered after the event", state: "ok", detail: `${txLabel} ${tx.value}; entered ${entry.value}.` });
      }
    };

    if (e.kind === "inheritance") {
      const estate = hold.get(e.deceasedId) ?? q(0);
      dates("Date of death", e.deathDate, e.entryDate);
      if (estate.n === 0n) checks.push({ rule: "Deceased held a share", state: "fail", detail: `${nm(e.deceasedId)} held no share in khewat ${chain.khewat} before this mutation.` });
      const sexOk = need("Sex of the deceased", e.deceasedSex), relOk = need("Personal law (religion)", e.religion), willOk = need("Whether there was a will", e.will);
      let modelled = true;
      if (relOk && e.religion.value !== "hindu") { modelled = false; checks.push({ rule: "Hindu Succession Act applies", state: "review", detail: "Another personal law applies; this check only models the Hindu Succession Act." }); }
      if (willOk && e.will.value) { modelled = false; checks.push({ rule: "Intestate succession", state: "review", detail: "A will exists; inheritance follows the will, which must be examined.", law: "HSA s.30" }); }
      if (sexOk && e.deceasedSex.value === "female") { modelled = false; checks.push({ rule: "Male intestate (s.8)", state: "review", detail: "A woman's property passes under s.15–16, which this check does not model yet.", law: "HSA s.15" }); }
      if (isDate(e.deathDate.value) && e.deathDate.confirmed && e.deathDate.value! < HSA_2005) { modelled = false; checks.push({ rule: "HSA governs this agricultural land", state: "review", detail: `Death on ${e.deathDate.value} is before ${HSA_2005}. Before the 2005 amendment, s.4(2) left agricultural land to state tenure law, so a revenue expert must check which rule applied.`, law: "HSA s.4(2), omitted 2005" }); }

      const rec = new Map<string, Q>();
      let recOk = true;
      for (const r of e.recorded) {
        if (!need(`Share written for ${nm(r.personId)}`, r.share)) { recOk = false; continue; }
        const v = parseQ(r.share.value); if (!v) { recOk = false; checks.push({ rule: "Share is a number", state: "fail", detail: `"${r.share.value}" for ${nm(r.personId)} is not a share.` }); continue; }
        rec.set(r.personId, qAdd(rec.get(r.personId) ?? q(0), v));
      }
      if (recOk && estate.n !== 0n) {
        const sum = qSum([...rec.values()]);
        checks.push(qEq(sum, estate)
          ? { rule: "Nothing created or lost", state: "ok", detail: `Shares written add up to ${qFmt(sum)}, exactly what ${nm(e.deceasedId)} held.` }
          : { rule: "Nothing created or lost", state: "fail", detail: `Shares written add up to ${qFmt(sum)}, but ${nm(e.deceasedId)} held ${qFmt(estate)}.` });
      }
      if (modelled && estate.n !== 0n) {
        const res = classOneShares(e.family, estate);
        if ("unsupported" in res) checks.push({ rule: "Class I heirs", state: "review", detail: res.unsupported, law: "HSA s.8" });
        else {
          res.notes.forEach((n) => checks.push({ rule: "How the share divides", state: "ok", detail: n, law: "HSA s.10" }));
          const ids = new Set([...res.shares.keys(), ...rec.keys()]);
          const bad: string[] = [];
          for (const id of ids) {
            const ex = res.shares.get(id) ?? q(0), got = rec.get(id);
            const ok = recOk ? qEq(ex, got ?? q(0)) : undefined;
            shares.push({ personId: id, name: nm(id), expected: qFmt(ex), recorded: got ? qFmt(got) : recOk ? "0" : undefined, ok });
            if (ok === false) bad.push(got ? `${nm(id)}: written ${qFmt(got)}, rule gives ${qFmt(ex)}` : `${nm(id)}: left out, rule gives ${qFmt(ex)}`);
          }
          if (recOk) checks.push(bad.length
            ? { rule: "Shares match Class I rules", state: "fail", detail: bad.join("; ") + ".", law: "HSA s.8, s.9, s.10, Schedule" }
            : { rule: "Shares match Class I rules", state: "ok", detail: "Every Class I heir got the share the rules give, and no one else got anything.", law: "HSA s.8, s.9, s.10, Schedule" });
        }
      } else if (!modelled) {
        for (const [id, v] of rec) shares.push({ personId: id, name: nm(id), recorded: qFmt(v) });
      }
      // replay what the record says, so later entries are checked against the record as it stands
      if (recOk && qEq(qSum([...rec.values()]), estate)) { hold.delete(e.deceasedId); for (const [id, v] of rec) hold.set(id, qAdd(hold.get(id) ?? q(0), v)); }
    } else {
      dates(e.kind === "sale" ? "Sale deed date" : "Gift deed date", e.deedDate, e.entryDate);
      const have = hold.get(e.fromId) ?? q(0);
      if (need("Share transferred", e.share)) {
        const v = parseQ(e.share.value);
        if (!v) checks.push({ rule: "Share is a number", state: "fail", detail: `"${e.share.value}" is not a share.` });
        else {
          shares.push({ personId: e.fromId, name: nm(e.fromId), expected: `held ${qFmt(have)}`, recorded: `gave ${qFmt(v)}`, ok: qCmp(v, have) <= 0 });
          if (qCmp(v, have) > 0) checks.push({ rule: "Seller held enough", state: "fail", detail: `${nm(e.fromId)} transferred ${qFmt(v)} but held only ${qFmt(have)} at that time.` });
          else {
            checks.push({ rule: "Seller held enough", state: "ok", detail: `${nm(e.fromId)} held ${qFmt(have)} and transferred ${qFmt(v)}.` });
            hold.set(e.fromId, qSub(have, v)); hold.set(e.toId, qAdd(hold.get(e.toId) ?? q(0), v));
          }
        }
      }
    }
    const now = qSum([...hold.values()]);
    checks.push(qEq(now, total)
      ? { rule: "Khewat still adds up", state: "ok", detail: `All holdings together are ${qFmt(now)}.` }
      : { rule: "Khewat still adds up", state: "fail", detail: `Holdings now add to ${qFmt(now)}, not ${qFmt(total)}.` });
    steps.push({ entryId: e.id, mutationNo: e.mutationNo, kind: e.kind, outcome: outcomeOf(checks), checks, shares, before, after: snapshot() });
  }
  const outcome = worst(steps.map((s) => s.outcome));
  const SUM: Record<Outcome, string> = {
    consistent: "Every mutation agrees with the rules we checked. This is not a legal opinion; only the revenue office or a court decides.",
    inconsistent: "At least one mutation breaks a rule we checked. Take this report to the patwari or a lawyer.",
    expert_review: "Part of this chain falls outside the rules we model. A revenue expert or lawyer needs to look.",
    insufficient: "Some key values are missing or not yet confirmed. Confirm them to finish the check.",
  };
  return { outcome, steps, total: qFmt(total), summary: SUM[outcome] };
}
