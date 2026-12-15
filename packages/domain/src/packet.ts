import { detectIssues } from "./issues.ts";
import { planMoney } from "./money.ts";
import { screenPmayG } from "./pmay.ts";
import { buildRoadmap } from "./roadmap.ts";
import { fmt, illustrateShares } from "./shares.ts";
import { STATES, labelFor } from "./states.ts";
import { formatINR } from "./text.ts";
import { RECORD_KEYS, type CaseState } from "./types.ts";

export function buildPacket(c: CaseState, now: Date = new Date()): string {
  const st = STATES[c.jurisdiction];
  const issues = detectIssues(c, now);
  const pm = screenPmayG(c);
  const money = planMoney(c, pm.assistance);
  const lines: string[] = [];
  lines.push("GRAM SAATHI — CASE PACKET (informational, not a legal document)");
  lines.push(`Prepared: ${now.toLocaleDateString("en-IN")} · State: ${st.name}`);
  lines.push("");
  lines.push("APPLICANT");
  lines.push(`${c.applicant.name || "—"} (${c.applicant.relation || "relation not given"})`);
  if (c.ownerDeceased) lines.push(`Deceased owner: ${c.deceasedName} ${c.deathDate ? `(died ${c.deathDate})` : ""}`);
  lines.push("");
  lines.push(`LAND RECORD — ${st.recordName}`);
  for (const k of RECORD_KEYS) {
    const f = c.record[k];
    if (f.value) lines.push(`- ${labelFor(c.jurisdiction, k)}: ${f.value}${f.source === "extracted" ? " [scanned, not yet confirmed]" : ""}`);
  }
  lines.push("");
  lines.push("FAMILY / HEIRS — user-entered; legal status not verified");
  c.heirs.forEach((h) => lines.push(`- ${h.name} — ${h.relation}${h.alive ? "" : " (deceased)"}${h.away ? " (lives away)" : ""}${h.docStatus ? ` · papers: ${h.docStatus}` : ""}${c.consents[h.id] ? " ✓ family response recorded by user" : ""}`));
  const sh = illustrateShares(c);
  if (sh?.lines.length) {
    lines.push("");
    lines.push(`ILLUSTRATIVE SHARES (not a decision) — ${sh.basis}`);
    sh.lines.forEach((l) => lines.push(`- ${l.name}: ${fmt(l.fromDeceased)} from the deceased · ${fmt(l.total)} of the parcel in total`));
    lines.push(`  ${sh.caveat}`);
  }
  lines.push("");
  lines.push("POSSIBLE ISSUES TO REVIEW");
  if (!issues.length) lines.push("- No issue flagged by the app checks on these entries; this is not an official record search.");
  issues.forEach((i) => lines.push(`- [${i.severity.toUpperCase()}] ${i.title} → ${i.action}`));
  lines.push("");
  lines.push("NEXT STEPS");
  buildRoadmap(c).forEach((s, i) => lines.push(`${i + 1}. ${s.title} — ${s.where} · ~${s.eta} · ${s.authority.name}${s.done ? " ✓" : ""}`));
  lines.push("");
  lines.push(`HOUSING (PMAY-G first-look screening): ${pm.status === "excluded" ? "exclusion found" : pm.status === "likely" ? "no exclusion flagged by app rules — eligibility not established" : "more information needed"}`);
  pm.exclusions.forEach((e) => lines.push(`- Exclusion: ${e}`));
  lines.push("");
  lines.push(`MONEY: cost ${formatINR(money.totalCost)} · support ${formatINR(money.totalSupport)} · gap ${formatINR(money.gap)} · peak shortfall ${formatINR(money.peakShortfall)}`);
  lines.push("");
  lines.push("Gram Saathi prepares the case. Ownership, heir shares, scheme approval and valuation are decided only by the competent authorities.");
  return lines.join("\n");
}

/** Short WhatsApp-friendly summary (wa.me links get unwieldy past a few thousand characters). */
export function buildShareMessage(c: CaseState, now: Date = new Date()): string {
  const st = STATES[c.jurisdiction];
  const issues = detectIssues(c, now);
  const steps = buildRoadmap(c).filter((s) => !s.done).slice(0, 4);
  const lines = [
    `*Gram Saathi case* — ${c.record.village.value || "village"}, ${st.name}`,
    c.record.khasra.value && `${labelFor(c.jurisdiction, "khasra")}: ${c.record.khasra.value}`,
    c.ownerDeceased && c.deceasedName && `Owner ${c.deceasedName} has passed away; ask the revenue office whether ${st.mutationTerm} is required.`,
    c.heirs.length && `Family: ${c.heirs.filter((h) => h.alive).map((h) => h.name).join(", ")}`,
    issues.length && `Issues: ${issues.map((i) => i.title).join("; ")}`,
    steps.length && `Next: ${steps.map((s, i) => `${i + 1}) ${s.title}`).join(" ")}`,
    "_Guidance only — authorities decide ownership, shares and approvals._",
  ].filter(Boolean);
  return lines.join("\n");
}