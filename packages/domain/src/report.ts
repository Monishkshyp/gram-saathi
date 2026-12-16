import { planMoney } from "./money.ts";
import { screenPmayG } from "./pmay.ts";
import { KIND_TEXT, NO_NUMBERS_NOTE, REASON_TEXT } from "./hsa-illustration.ts";
import { illustrateShares, SHARE_CAVEAT, SHARE_CONDITIONS, SHARE_LABEL } from "./shares.ts";
import { STATES } from "./states.ts";
import type { CaseState } from "./types.ts";
import { valueLand } from "./value.ts";

export type CalcTopic = "shares" | "money" | "value" | "pmay";

/** Marks how much a figure can be trusted. Sahayak must repeat these labels, not upgrade them. */
export type Kind = "illustration" | "estimate" | "rule-check" | "user-entered";

export type CalcReport = {
  shares?: { available: false; reason: string } | { available: true; kind: "conditional-illustration"; label: string; conditions: string; deceasedShare: string; lines: { name: string; relation: string; ofDeceasedShare: string; ofWholeKhewat: string }[]; basis: string; caveat: string };
  money?: { available: false; reason: string } | {
    available: true; kind: Kind; totalCostInr: number; pmayAssistanceInr: number; instalmentInr: number; mgnregaInr: number; toiletInr: number; savingsInr: number; otherSupportInr: number;
    totalSupportInr: number; gapInr: number; peakShortfallInr: number; peakMonth: number; bridgeInterestInr: number; assumptions: string[];
  };
  value?: { available: false; reason: string } | {
    available: true; kind: Kind; unit: string; areaInUnit: number | null; governmentReferenceValueInr: number | null;
    market: { available: false; reason: string } | { available: true; lowInr: number; midInr: number; highInr: number; confidence: string; comparables: number };
    caveat: string;
  };
  pmay?: { available: true; kind: Kind; status: string; assistanceInr: number; hillOrNorthEastRate: boolean; exclusionsFound: string[]; cautions: string[]; unknowns: string[]; caveat: string };
  /** Every number or fraction in the report, as text. The grounding check treats these (and only these) as computed by verified code. */
  figures: string[];
};

const r = (n: number) => Math.round(n);
const inr = (n: number) => `Rs ${r(n)}`;

/**
 * The one entry point that turns a case into verified figures. The web screens call the same underlying
 * functions (valueLand, planMoney, illustrateShares, screenPmayG); Sahayak calls this. No arithmetic happens anywhere else.
 */
export function calculationReport(c: CaseState, topics: readonly CalcTopic[]): CalcReport {
  const out: CalcReport = { figures: [] };
  const want = new Set(topics);
  const pm = screenPmayG(c);

  if (want.has("shares")) {
    if (!c.ownerDeceased || !c.deceasedName) out.shares = { available: false, reason: "The case does not say the recorded owner has died, or the owner's name is missing. Ask the user to complete the Family screen." };
    else {
      const s = illustrateShares(c)!;
      if (s.status === "unavailable") out.shares = { available: false, reason: `No share example for this case. Say why in these words and give no share numbers or fractions of your own: ${s.reasons.map((r) => `${REASON_TEXT[r.code]?.[1] ?? r.code} (${KIND_TEXT[r.kind][1]})`).join(" ")} ${NO_NUMBERS_NOTE[1]} The person can answer the open questions on the Family tree screen.` };
      else {
        out.shares = { available: true, kind: "conditional-illustration", label: SHARE_LABEL[1], conditions: SHARE_CONDITIONS[1], deceasedShare: s.interest,
          lines: s.lines.map((l) => ({ name: l.name || "(mother, name not given)", relation: l.relation, ofDeceasedShare: l.ofInterest, ofWholeKhewat: l.ofHolding })),
          basis: "Hindu Succession Act, 1956, ss. 8–10 (Class I heirs take together; the widow one share; each son, daughter and the mother one share)", caveat: `${SHARE_CAVEAT[1]} Always give the label and the conditions with any of these figures.` };
        out.figures.push(s.interest, ...s.lines.flatMap((l) => [l.ofInterest, l.ofHolding]));
      }
    }
  }

  if (want.has("money")) {
    const m = planMoney(c, pm.assistance);
    if (m.totalCost <= 0) out.money = { available: false, reason: "No construction costs are entered. Ask the user to fill the stage costs on the Money screen." };
    else {
      const assumptions = [
        "PMAY-G assistance is paid in three equal instalments here. This split is illustrative: no official page in the sources states one, and the State decides.",
        pm.status === "excluded" ? "PMAY-G assistance is counted as 0 because the first-look screening found an exclusion." : `PMAY-G assistance of ${inr(pm.assistance)} is the official rate for the case's state and is not guaranteed until the application is approved.`,
        `MGNREGA wages use the days and daily wage the user entered; toilet support is ${m.toilet ? "included" : "not included"}.`,
        `Bridge-loan interest uses the rate the user entered (${c.money.bridgeRatePct}% a year).`,
      ];
      out.money = { available: true, kind: "estimate", totalCostInr: r(m.totalCost), pmayAssistanceInr: r(m.assistance), instalmentInr: r(m.instalment), mgnregaInr: r(m.mgnrega), toiletInr: r(m.toilet), savingsInr: r(m.savings), otherSupportInr: r(m.other), totalSupportInr: r(m.totalSupport), gapInr: r(m.gap), peakShortfallInr: r(m.peakShortfall), peakMonth: m.peakMonth, bridgeInterestInr: r(m.bridgeInterest), assumptions };
      out.figures.push(...[m.totalCost, m.assistance, m.instalment, m.mgnrega, m.toilet, m.savings, m.other, m.totalSupport, m.gap, m.peakShortfall, m.bridgeInterest].map(inr));
    }
  }

  if (want.has("value")) {
    const v = valueLand(c);
    if (v.areaInUnit === null) out.value = { available: false, reason: "The land area on the record is missing or unreadable. Ask the user to confirm the area on the record screen." };
    else {
      const market = v.market.available
        ? { available: true as const, lowInr: r(v.market.low), midInr: r(v.market.mid), highInr: r(v.market.high), confidence: v.market.confidence, comparables: v.market.count }
        : { available: false as const, reason: v.market.reason };
      out.value = {
        available: true, kind: "estimate", unit: c.value.unit, areaInUnit: Math.round(v.areaInUnit * 10000) / 10000,
        governmentReferenceValueInr: v.reference === null ? null : r(v.reference), market,
        caveat: "Not a certified valuation. The government reference value comes from the circle rate the user entered; the market range needs at least 3 recent comparable sales entered by the user.",
      };
      if (v.reference !== null) out.figures.push(inr(v.reference));
      if (v.market.available) out.figures.push(inr(v.market.low), inr(v.market.mid), inr(v.market.high));
    }
  }

  if (want.has("pmay")) {
    out.pmay = {
      available: true, kind: "rule-check", status: pm.status, assistanceInr: pm.assistance, hillOrNorthEastRate: pm.hillRate,
      exclusionsFound: pm.exclusions, cautions: pm.cautions, unknowns: pm.unknowns,
      caveat: `First look from the user's answers against the official summary in the knowledge pack. Never an approval; ${STATES[c.jurisdiction]?.name ?? c.jurisdiction} gram panchayat and the Awaas+ survey decide.`,
    };
    out.figures.push(inr(pm.assistance));
  }
  return out;
}
