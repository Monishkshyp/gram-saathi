import type { StateCode } from "./types";

/**
 * PMAY-G fact table. EVERY number the app uses for PMAY-G rules comes from here, with its source.
 * `status`: "official" = stated in the cited official page; "unconfirmed" = appears only in older/draft guidance and was NOT
 * confirmed in the current official summary, so the app shows it as a caution and never as a hard exclusion.
 * Nothing here is invented; where an official source could not be found the entry says so. Last checked: 2026-11-29.
 */
export type FactStatus = "official" | "unconfirmed" | "not-found";
export type PmayFact = { id: string; rule: string; value: string; jurisdiction: string; effective: string; status: FactStatus; sourceTitle: string; sourceUrl: string; note?: string };

const PIB_NOV24 = { sourceTitle: "PIB, Ministry of Rural Development — PMAY-G, 19 Nov 2024", sourceUrl: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713" };
const PIB_AUG24 = { sourceTitle: "PIB, Cabinet approval of PMAY-G 2024-25 to 2028-29, 9 Aug 2024", sourceUrl: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2043921" };
const PIB_APR25 = { sourceTitle: "PIB, Lok Sabha written reply, 1 Apr 2025", sourceUrl: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2117394" };
const DRAFT = { sourceTitle: "PMAY-G 2nd Draft Guideline (Ministry of Rural Development, hosted by Assam Rural Development; undated draft)", sourceUrl: "https://rural.assam.gov.in/sites/default/files/Draft%20Guideline%20PMAY-G_0.pdf" };

export const PMAY_FACTS: PmayFact[] = [
  { id: "assist.plain", rule: "Unit assistance per house", value: "₹1,20,000", jurisdiction: "Plain areas", effective: "2024-08-09", status: "official", ...PIB_NOV24 },
  { id: "assist.hill", rule: "Unit assistance per house", value: "₹1,30,000", jurisdiction: "North-Eastern States, Himachal Pradesh, Uttarakhand, UT of J&K, UT of Ladakh", effective: "2024-08-09", status: "official", ...PIB_AUG24 },
  { id: "toilet", rule: "Toilet support (SBM-G / convergence), separate from unit assistance", value: "up to ₹12,000", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24 },
  { id: "mgnrega", rule: "MGNREGA unskilled labour for the house", value: "up to 95 days; wage per PIB ₹90.95/day (state wage rates differ)", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24 },
  { id: "instalments.count", rule: "Number of instalments", value: "Official sources say assistance is paid in stages (a Sept 2025 official document mentions 'three installments'); the 2nd Draft Guideline says each State/UT decides the number and amounts, and the last instalment must be paid after completion", jurisdiction: "State-decided", effective: "unknown", status: "not-found", ...DRAFT, note: "No official page found that fixes the percentage split. The app's equal-thirds plan is an ILLUSTRATION, labelled as such." },
  { id: "excl.kcc", rule: "Excluded: Kisan Credit Card with credit limit", value: "₹50,000 or above", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24 },
  { id: "excl.govt", rule: "Excluded: government employee in the household", value: "any", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24 },
  { id: "excl.enterprise", rule: "Excluded: non-agricultural enterprise", value: "owned/registered (PIB: 'non-agricultural enterprises'; draft says 'registered')", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24 },
  { id: "excl.income", rule: "Excluded: monthly household income over", value: "₹15,000 (raised from ₹10,000)", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24, note: "PIB wording: 'monthly income over ₹15,000'. The app tests the highest earning member's income, following the earlier guideline; PIB does not say which member." },
  { id: "excl.tax", rule: "Excluded: pays income tax", value: "any", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24, note: "The draft guideline also lists professional tax; PIB's summary mentions income tax only." },
  { id: "excl.fridge", rule: "Excluded: owns a refrigerator", value: "any", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24 },
  { id: "excl.landline", rule: "Excluded: owns a landline phone", value: "any", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24 },
  { id: "excl.irrigated", rule: "Excluded: irrigated land", value: "more than 2.5 acres (strictly more)", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24, note: "The older draft says '2.5 acres or more with at least one irrigation equipment'. The app follows the PIB wording (more than)." },
  { id: "excl.rooms", rule: "Eligible houses: zero, one or two rooms with kutcha walls and roof (SECC 2011)", value: "excluded if pucca or more than 2 rooms", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24 },
  { id: "removed.twowheeler", rule: "Removed criteria: fishing boat and motorised two-wheeler ownership", value: "no longer excludes", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24, note: "PIB: exclusion criteria reduced from 13 to 10." },
  { id: "excl.motor34", rule: "Motorised 3/4-wheeler ownership", value: "listed in the older draft; NOT confirmed in the Nov 2024 summary", jurisdiction: "All", effective: "unknown", status: "unconfirmed", ...DRAFT },
  { id: "excl.farmequip", rule: "Mechanised 3/4-wheeler farm equipment", value: "listed in the older draft; NOT confirmed in the Nov 2024 summary", jurisdiction: "All", effective: "unknown", status: "unconfirmed", ...DRAFT },
  { id: "excl.unirrigated", rule: "5 acres or more of land (older draft: irrigated for two crop seasons / with equipment)", value: "listed in the older draft; NOT confirmed in the Nov 2024 summary", jurisdiction: "All", effective: "unknown", status: "unconfirmed", ...DRAFT },
  { id: "funding", rule: "Centre:State cost sharing (not used for the beneficiary's amount)", value: "NE and Himalayan States 90:10, other States 60:40, UTs without legislature 100% Centre", jurisdiction: "State-wise", effective: "2025-04-01", status: "official", ...PIB_APR25 },
];

/** Official list for the higher ₹1.30 lakh rate: North-Eastern States + Himachal Pradesh, Uttarakhand, J&K, Ladakh (PIB 9 Aug 2024). */
export const HILL_NE_STATES: readonly StateCode[] = ["AR", "AS", "MN", "ML", "MZ", "NL", "SK", "TR", "HP", "UK", "JK", "LA"];

export const isHillOrNeState = (code: StateCode): boolean => HILL_NE_STATES.includes(code);
export const ASSIST_PLAIN = 120000;
export const ASSIST_HILL = 130000;
export const assistanceFor = (code: StateCode): number => (isHillOrNeState(code) ? ASSIST_HILL : ASSIST_PLAIN);

export const MAX_INCOME_MONTHLY = 15000; // excluded when strictly above
export const KCC_LIMIT_EXCLUDES_AT = 50000; // excluded when at or above
export const MAX_IRRIGATED_ACRES = 2.5; // excluded when strictly above
export const MAX_ROOMS = 2;

export const INSTALMENT_NOTE = {
  en: "Illustrative: split into three equal parts. The official sources do not fix the split — each State decides the stages and amounts, and the last instalment is paid after completion.",
  hi: "उदाहरण: तीन बराबर किस्तें मानी गई हैं। आधिकारिक स्रोत विभाजन तय नहीं करते — हर राज्य चरण और राशि तय करता है; अंतिम किस्त निर्माण पूरा होने पर मिलती है।",
};
