import { detectIssues } from "./issues.ts";
import { planMoney } from "./money.ts";
import { screenPmayG } from "./pmay.ts";
import { buildRoadmap } from "./roadmap.ts";
import { STATES, labelFor } from "./states.ts";
import { formatINR } from "./text.ts";
import { RECORD_KEYS, type CaseState } from "./types.ts";
import { valueLand } from "./value.ts";

/** Compact, factual case snapshot sent to Ask Saathi as context (no IDs, no phone numbers). */
export function caseSummary(c: CaseState, now: Date = new Date()): string {
  const st = STATES[c.jurisdiction];
  const rec = RECORD_KEYS.filter((k) => c.record[k].value.trim()).map((k) => `${labelFor(c.jurisdiction, k)}: ${c.record[k].value}${c.record[k].source === "extracted" ? " (AI-read, unconfirmed)" : ""}`);
  if (!rec.length && !c.heirs.length && !c.applicant.name && !c.applicant.relation && !c.ownerDeceased && !c.deceasedName) return "";
  const issues = detectIssues(c, now);
  const pm = screenPmayG(c);
  const money = planMoney(c, pm.assistance);
  const v = valueLand(c);
  const road = buildRoadmap(c).filter((s) => !s.done);
  const lines = [
    `State: ${st.name} (record called ${st.recordName}; field officer ${st.fieldOfficer}; mutation term ${st.mutationTerm}; rules ${st.status === "researched" ? "researched" : "need verification"})`,
    c.applicant.name && `Applicant: ${c.applicant.name}${c.applicant.relation ? ` (${c.applicant.relation} of owner)` : ""}${c.applicant.idName && c.applicant.idName !== c.applicant.name ? `; ID shows "${c.applicant.idName}"` : ""}`,
    c.ownerDeceased && `Deceased owner: ${c.deceasedName}${c.deathDate ? `, died ${c.deathDate}` : ""}`,
    rec.length && `Record: ${rec.join("; ")}`,
    c.heirs.length && `Family: ${c.heirs.map((h) => `${h.name} (${h.relation}${h.alive ? "" : ", deceased"}${h.away ? ", lives away" : ""}${h.docStatus ? `, papers ${h.docStatus}` : ""}${c.consents[h.id] ? ", consented" : ""})`).join("; ")}`,
    c.docs.length && `Documents uploaded: ${c.docs.map((d) => `${d.name} [${d.kind}]${d.synthetic ? " SAMPLE" : ""}`).join("; ")}`,
    `Detected issues: ${issues.length ? issues.map((i) => `[${i.severity}] ${i.title}`).join("; ") : "none"}`,
    `Open roadmap steps: ${road.map((s) => s.title).join(" → ") || "none"}`,
    c.housing.currentHouse && `PMAY-G first-look: ${pm.status}${pm.exclusions.length ? ` (exclusions: ${pm.exclusions.join(", ")})` : ""}`,
    money.totalCost > 0 && `Money plan: cost ${formatINR(money.totalCost)}, total support ${formatINR(money.totalSupport)}, gap ${formatINR(money.gap)}, peak shortfall ${formatINR(money.peakShortfall)} in month ${money.peakMonth}`,
    v.reference !== null && `Govt reference (circle rate) value: ${formatINR(v.reference)}; market estimate ${v.market.available ? "available" : "not available"}`,
  ].filter(Boolean) as string[];
  return lines.join("\n").slice(0, 3800);
}