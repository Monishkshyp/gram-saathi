import { detectIssues } from "./issues.ts";
import { planMoney } from "./money.ts";
import { screenPmayG } from "./pmay.ts";
import { buildRoadmap } from "./roadmap.ts";
import { KIND_TEXT, NO_NUMBERS_NOTE, REASON_TEXT } from "./hsa-illustration.ts";
import { illustrateShares, SHARE_CAVEAT, SHARE_CONDITIONS, SHARE_LABEL } from "./shares.ts";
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
  lines.push("FAMILY / HEIRS");
  c.heirs.forEach((h) => lines.push(`- ${h.name} — ${h.relation}${h.alive ? "" : " (deceased)"}${h.away ? " (lives away)" : ""}${h.docStatus ? ` · papers: ${h.docStatus}` : ""}${c.consents[h.id] ? " ✓ consent" : ""}`));
  const sh = illustrateShares(c);
  if (sh) {
    lines.push("");
    if (sh.status === "illustration") {
      lines.push(`SHARE EXAMPLE — ${SHARE_LABEL[1]}`);
      lines.push(`  ${SHARE_CONDITIONS[1]}`);
      lines.push(`  ${c.deceasedName}'s share of the khewat, from the record as checked by the family: ${sh.interest}`);
      sh.lines.forEach((l) => lines.push(`- ${l.name || "(mother, name not given)"} (${l.relation.toLowerCase()}): ${l.ofInterest} of ${c.deceasedName}'s share = ${l.ofHolding} of the whole khewat`));
      lines.push(`  ${SHARE_CAVEAT[1]}`);
    } else {
      lines.push("SHARE EXAMPLE — not given");
      sh.reasons.forEach((r) => lines.push(`- ${REASON_TEXT[r.code]?.[1] ?? r.code} (${KIND_TEXT[r.kind][1]})`));
      lines.push(`  ${NO_NUMBERS_NOTE[1]}`);
    }
  }
  lines.push("");
  lines.push("ISSUES TO RESOLVE");
  if (!issues.length) lines.push("- None detected");
  issues.forEach((i) => lines.push(`- [${i.severity.toUpperCase()}] ${i.title} → ${i.action}`));
  lines.push("");
  lines.push("NEXT STEPS");
  buildRoadmap(c).forEach((s, i) => lines.push(`${i + 1}. ${s.title} — ${s.where} · ~${s.eta} · ${s.authority.name}${s.done ? " ✓" : ""}`));
  lines.push("");
  lines.push(`HOUSING (PMAY-G first-look screening): ${pm.status === "excluded" ? "exclusion found" : pm.status === "likely" ? "likely eligible — official verification needed" : "more information needed"}`);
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
    c.ownerDeceased && c.deceasedName && `Owner ${c.deceasedName} has passed away; record needs ${st.mutationTerm}.`,
    c.heirs.length && `Family: ${c.heirs.filter((h) => h.alive).map((h) => h.name).join(", ")}`,
    issues.length && `Issues: ${issues.map((i) => i.title).join("; ")}`,
    steps.length && `Next: ${steps.map((s, i) => `${i + 1}) ${s.title}`).join(" ")}`,
    "_Guidance only — authorities decide ownership, shares and approvals._",
  ].filter(Boolean);
  return lines.join("\n");
}