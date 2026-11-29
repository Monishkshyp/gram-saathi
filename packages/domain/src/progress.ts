import { RECORD_KEYS, type CaseState } from "./types.ts";

export const MODULES = ["scan", "family", "issues", "graph", "roadmap", "schemes", "money", "value", "approve"] as const;
export type ModuleId = (typeof MODULES)[number];

export function moduleDone(c: CaseState): Record<ModuleId, boolean> {
  const filled = RECORD_KEYS.filter((k) => c.record[k].value.trim()).length;
  const confirmedOrSelf = RECORD_KEYS.filter((k) => c.record[k].source === "confirmed" || c.record[k].source === "self").length;
  return {
    scan: filled >= 5 && confirmedOrSelf >= 3,
    family: !!c.applicant.name && c.heirs.length > 0,
    issues: filled >= 5,
    graph: c.heirs.length > 0,
    roadmap: filled >= 5,
    schemes: !!c.housing.currentHouse,
    money: c.money.stages.some((s) => s.spend > 0),
    value: c.value.circleRatePerUnit > 0,
    approve: c.heirs.length > 0 && c.heirs.filter((h) => h.alive).every((h) => c.consents[h.id]),
  };
}

export function completion(c: CaseState): number {
  const d = moduleDone(c);
  return Math.round((Object.values(d).filter(Boolean).length / MODULES.length) * 100);
}