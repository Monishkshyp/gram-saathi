import { moduleDone, type ModuleId } from "./progress";
import type { CaseState } from "./types";

export const LAND_STEPS = ["scan", "family", "issues", "graph", "roadmap"] as const;
export type LandStep = (typeof LAND_STEPS)[number];
export const isLandStep = (id: string): id is LandStep => (LAND_STEPS as readonly string[]).includes(id);

/** Review acknowledgements live in the existing case checks, never in browser storage.
 * A changed record/family invalidates downstream reviews; visiting a page never completes it.
 * This is workflow guidance, not an authorization/security boundary. */
export function reviewKey(c: CaseState, step: LandStep): string {
  const input = JSON.stringify([c.jurisdiction, Object.keys(c.record).sort().map(k => { const f = c.record[k as keyof typeof c.record]; return [k, f.value, f.source]; }), c.applicant.name, c.ownerDeceased, c.deceasedName, c.deathDate,
    c.heirs.map(({ id, name, relation, alive, away, parentId, claimant }) => ({ id, name, relation, alive: !!alive, away: !!away, parentId: parentId ?? "", claimant: !!claimant })).sort((a, b) => a.id.localeCompare(b.id))]);
  let a = 2166136261, b = 5381;
  for (const ch of input) { a = Math.imul(a ^ ch.charCodeAt(0), 16777619); b = Math.imul(b, 33) ^ ch.charCodeAt(0); }
  return `journey:v1:${step}:${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}
export function canComplete(c: CaseState, step: LandStep): boolean {
  if (step === "scan") return moduleDone(c).scan;
  if (step === "family") return !!c.applicant.name.trim() && c.heirs.length > 0 && c.heirs.every(h => !!h.name.trim() && !!h.relation.trim()) && (!c.ownerDeceased || !!c.deceasedName.trim());
  return true; // review acknowledgement, not a claim that legal issues are resolved or a visit happened
}
export function journeyDone(c: CaseState): Record<ModuleId, boolean> {
  const done = moduleDone(c);
  let previous = true;
  for (const step of LAND_STEPS) {
    done[step] = previous && canComplete(c, step) && (step === "scan" || !!c.checks[reviewKey(c, step)]);
    previous = done[step];
  }
  return done;
}
export function prerequisite(c: CaseState, destination: string): LandStep | null {
  if (!isLandStep(destination)) return null;
  const done = journeyDone(c);
  return LAND_STEPS.slice(0, LAND_STEPS.indexOf(destination)).find(id => !done[id]) ?? null;
}
export function completeReview(c: CaseState, step: LandStep): CaseState {
  if (prerequisite(c, step) || !canComplete(c, step)) return c;
  const prefix = `journey:v1:${step}:`;
  const checks = Object.fromEntries(Object.entries(c.checks).filter(([k]) => !k.startsWith(prefix)));
  checks[reviewKey(c, step)] = true;
  return { ...c, checks };
}
