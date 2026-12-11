import { emptyCase } from "./defaults.ts";
import { RECORD_KEYS, type CaseState, type Heir, type Provenance } from "./types.ts";

/** Row shapes exactly as the API returns them (and as the database holds them). */
export type CaseRow = { jurisdiction_state: string; applicant_name: string; applicant_id_name: string; applicant_relation: string; applicant_phone: string; owner_deceased: boolean; deceased_name: string; death_date: string | Date | null };
export type FamRow = { id: string; parent_id: string | null; name: string; relation: string; alive: boolean; away: boolean; doc_status: "missing" | "have" | "verified"; claimant: boolean; phone: string };
export type LandRow = { key: string; value: string; source: Provenance; confidence: number | string | null };
export type InputRow = { data: Record<string, unknown>; version: number };
/** The case_inputs modules the calculators read. */
export const INPUT_MODULES = ["housing", "pmay", "money", "value", "consents", "checks", "proof"] as const;
export type InputModule = (typeof INPUT_MODULES)[number];

export const toHeir = (m: FamRow): Heir => ({
  id: m.id, name: m.name, relation: m.relation, alive: m.alive, away: m.away, docStatus: m.doc_status, claimant: m.claimant,
  ...(m.parent_id ? { parentId: m.parent_id } : {}), ...(m.phone ? { phone: m.phone } : {}),
});

/** Applies land-record rows (value + provenance) onto a case. Unknown keys are ignored. */
export function applyLand(c: CaseState, rows: LandRow[]) {
  for (const r of rows) {
    if (!(RECORD_KEYS as readonly string[]).includes(r.key)) continue;
    const k = r.key as (typeof RECORD_KEYS)[number];
    c.record[k] = r.value ? { value: r.value, source: r.source, ...(r.confidence != null ? { confidence: Number(r.confidence) } : {}) } : { value: "", source: "empty" };
  }
}

/**
 * The single place that turns stored rows into a CaseState. The web app and the Sahayak backend both call this,
 * so identical stored data always produces identical calculations.
 */
export function caseFromRows(row: CaseRow, land: LandRow[], family: FamRow[], inputs: Partial<Record<InputModule, InputRow>>): CaseState {
  const c = emptyCase();
  c.jurisdiction = row.jurisdiction_state as CaseState["jurisdiction"];
  c.applicant = { name: row.applicant_name, idName: row.applicant_id_name, relation: row.applicant_relation, phone: row.applicant_phone };
  c.ownerDeceased = row.owner_deceased;
  c.deceasedName = row.deceased_name;
  c.deathDate = row.death_date ? (row.death_date instanceof Date ? row.death_date.toISOString() : String(row.death_date)).slice(0, 10) : "";
  applyLand(c, land);
  c.heirs = family.map(toHeir);
  for (const m of INPUT_MODULES) {
    const r = inputs[m];
    if (r && r.version > 0) (c as any)[m] = { ...(c as any)[m], ...r.data };
  }
  return c;
}
