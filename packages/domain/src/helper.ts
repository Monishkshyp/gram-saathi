import { detectIssues } from "./issues.ts";
import { completion } from "./progress.ts";
import { buildRoadmap, type RoadStep } from "./roadmap.ts";
import { STATES } from "./states.ts";
import type { CaseState } from "./types.ts";

/**
 * Saathi Mitra (helper mode): one trained helper — a CSC operator, SHG member, teacher or volunteer — works through
 * many families' cases. Everything here is derived from the same CaseState and roadmap the family screens use,
 * so a helper never sees a different "next step" than the family would.
 */

/** Which kind of office the next step needs. Lets a helper batch visits: one tehsil trip for every family that needs it. */
export type OfficeKind = "online" | "panchayat" | "tehsil" | "notary" | "block";

export const OFFICE_LABEL: Record<OfficeKind, { en: string; hi: string }> = {
  online: { en: "Online or at a CSC", hi: "ऑनलाइन या CSC पर" },
  panchayat: { en: "Gram panchayat", hi: "ग्राम पंचायत" },
  tehsil: { en: "Tehsil office", hi: "तहसील कार्यालय" },
  notary: { en: "Notary", hi: "नोटरी" },
  block: { en: "Block office", hi: "ब्लॉक कार्यालय" },
};

const STEP_OFFICE: Record<string, OfficeKind> = {
  "check-record": "online",
  collect: "panchayat",
  "name-fix": "tehsil",
  consent: "notary",
  mutation: "tehsil",
  "certified-copy": "tehsil",
  house: "block",
};

export type FamilyStatus = {
  /** Same percentage as the family's own progress ring. */
  completion: number;
  /** First roadmap step that is not done; null when the roadmap is finished. */
  next: Pick<RoadStep, "id" | "title" | "titleHi" | "where" | "carry"> | null;
  office: OfficeKind | null;
  urgent: number;
  toCheck: number;
  /** Living heirs whose identity papers are still missing. */
  missingPapers: string[];
  heirsAway: number;
  /** True when something needs the helper's attention before the next office visit. */
  blocked: boolean;
};

export function familyStatus(c: CaseState, now: Date = new Date()): FamilyStatus {
  const issues = detectIssues(c, now);
  const road = buildRoadmap(c);
  const step = road.find((s) => !s.done) ?? null;
  const missingPapers = c.heirs.filter((h) => h.alive && h.docStatus === "missing").map((h) => h.name);
  const urgent = issues.filter((i) => i.severity === "high").length;
  return {
    completion: completion(c),
    next: step && { id: step.id, title: step.title, titleHi: step.titleHi, where: step.where, carry: step.carry },
    office: step ? STEP_OFFICE[step.id] ?? null : null,
    urgent,
    toCheck: issues.length - urgent,
    missingPapers,
    heirsAway: c.heirs.filter((h) => h.alive && h.away).length,
    blocked: missingPapers.length > 0,
  };
}

export type FamilyRow = { id: string; name: string; status: FamilyStatus };
export type Trip = { office: OfficeKind; families: { id: string; name: string; step: string; stepHi: string; carry: string[]; blocked: boolean }[] };

/**
 * Groups families by the office their next step needs, so a helper can plan one visit per office.
 * Busiest office first; ties keep a stable order. Families with no open step are left out.
 */
export function planTrips(rows: FamilyRow[]): Trip[] {
  const by = new Map<OfficeKind, Trip>();
  for (const r of rows) {
    const s = r.status;
    if (!s.next || !s.office) continue;
    const t = by.get(s.office) ?? { office: s.office, families: [] };
    t.families.push({ id: r.id, name: r.name, step: s.next.title, stepHi: s.next.titleHi, carry: s.next.carry, blocked: s.blocked });
    by.set(s.office, t);
  }
  const order: OfficeKind[] = ["tehsil", "panchayat", "notary", "block", "online"];
  return [...by.values()].sort((a, b) => b.families.length - a.families.length || order.indexOf(a.office) - order.indexOf(b.office));
}

/**
 * Plain-text summary a helper can send to the family (for example over WhatsApp) after a visit.
 * No ID numbers, phone numbers or document contents — only the next step and what to carry.
 */
export function shareText(s: FamilyStatus, o: { lang: "en" | "hi"; familyName: string; fieldOfficer: string }): string {
  const hi = o.lang === "hi";
  const lines: string[] = [hi ? `ग्राम साथी — ${o.familyName}` : `Gram Saathi — ${o.familyName}`];
  if (s.next) {
    lines.push(hi ? `अगला क़दम: ${s.next.titleHi}` : `Next step: ${s.next.title}`);
    lines.push(hi ? `कहाँ: ${OFFICE_LABEL[s.office ?? "online"].hi}` : `Where: ${s.next.where}`);
    if (s.next.carry.length) lines.push((hi ? "साथ ले जाएँ:" : "Carry:") + "\n" + s.next.carry.map((x) => `• ${x}`).join("\n"));
  } else lines.push(hi ? "सभी क़दम पूरे हैं।" : "All steps are done.");
  if (s.missingPapers.length) lines.push(hi ? `अभी चाहिए: ${s.missingPapers.join(", ")} का पहचान पत्र` : `Still needed: ID proof for ${s.missingPapers.join(", ")}`);
  lines.push(hi ? `यह सलाह है, क़ानूनी फ़ैसला नहीं। अंतिम निर्णय ${o.fieldOfficer} / तहसील कार्यालय का है।` : `This is guidance, not a legal decision. The ${o.fieldOfficer} / tehsil office decides.`);
  return lines.join("\n");
}

export function familyShareText(c: CaseState, lang: "en" | "hi", familyName: string, now: Date = new Date()): string {
  return shareText(familyStatus(c, now), { lang, familyName, fieldOfficer: STATES[c.jurisdiction].fieldOfficer });
}
