type StateCode = string;

/**
 * PMAY-G fact table. EVERY number the app uses for PMAY-G rules comes from here, with its source.
 * `status`: "official" = stated in the cited official page; "unconfirmed" = appears only in older/draft guidance and was NOT
 * confirmed in the current official summary, so the app shows it as a caution and never as a hard exclusion.
 * Nothing here is invented; where an official source could not be found the entry says so. Last checked: 2026-11-29.
 */
export type FactStatus = "official" | "unconfirmed" | "not-found";
export type PmayFact = { id: string; rule: string; value: string; jurisdiction: string; effective: string; status: FactStatus; sourceTitle: string; sourceUrl: string; retrievedAt: string; note?: string };

const PIB_NOV24 = { sourceTitle: "PIB, Ministry of Rural Development — PMAY-G, 19 Nov 2024", retrievedAt: "2026-11-29", sourceUrl: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713" };
const PIB_DEC24 = { sourceTitle: "PIB, Ministry of Rural Development, Lok Sabha reply, 3 Dec 2024", retrievedAt: "2026-11-29", sourceUrl: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091" };
const PIB_AUG24 = { sourceTitle: "PIB, Cabinet approval of PMAY-G 2024-25 to 2028-29, 9 Aug 2024", retrievedAt: "2026-11-29", sourceUrl: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2043921" };
const PIB_APR25 = { sourceTitle: "PIB, Lok Sabha written reply, 1 Apr 2025", retrievedAt: "2026-11-29", sourceUrl: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2117394" };
const DRAFT = { sourceTitle: "PMAY-G 2nd Draft Guideline (Ministry of Rural Development, hosted by Assam Rural Development; undated draft)", retrievedAt: "2026-11-29", sourceUrl: "https://rural.assam.gov.in/sites/default/files/Draft%20Guideline%20PMAY-G_0.pdf" };

export const PMAY_FACTS: PmayFact[] = [
  { id: "assist.plain", rule: "Unit assistance per house", value: "₹1,20,000", jurisdiction: "Plain areas", effective: "2024-08-09", status: "official", ...PIB_NOV24 },
  { id: "assist.hill", rule: "Unit assistance per house", value: "₹1,30,000", jurisdiction: "North-Eastern States, Himachal Pradesh, Uttarakhand, UT of J&K, UT of Ladakh", effective: "2024-08-09", status: "official", ...PIB_AUG24 },
  { id: "toilet", rule: "Toilet support (SBM-G / convergence), separate from unit assistance", value: "up to ₹12,000", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24 },
  { id: "mgnrega", rule: "MGNREGA unskilled labour for the house", value: "up to 95 days; wage per PIB ₹90.95/day (state wage rates differ)", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24 },
  { id: "instalments.count", rule: "Number of instalments", value: "Official sources say assistance is paid in stages (a Sept 2025 official document mentions 'three installments'); the 2nd Draft Guideline says each State/UT decides the number and amounts, and the last instalment must be paid after completion", jurisdiction: "State-decided", effective: "unknown", status: "not-found", ...DRAFT, note: "No official page found that fixes the percentage split. The app's equal-thirds plan is an ILLUSTRATION, labelled as such." },
  { id: "excl.kcc", rule: "Excluded: Kisan Credit Card with credit limit", value: "₹50,000 or above", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_DEC24 },
  { id: "excl.govt", rule: "Excluded: government employee in the household", value: "any", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24 },
  { id: "excl.enterprise", rule: "Excluded: government-registered non-agricultural enterprise", value: "any", jurisdiction: "All", effective: "FY 2024-25 onward", status: "official", ...PIB_DEC24 },
  { id: "excl.income", rule: "Excluded: any family member earns per month", value: "more than ₹15,000", jurisdiction: "All", effective: "FY 2024-25 onward", status: "official", ...PIB_DEC24 },
  { id: "excl.tax", rule: "Excluded: income tax or professional tax payment", value: "any", jurisdiction: "All", effective: "FY 2024-25 onward", status: "official", ...PIB_DEC24 },
  { id: "excl.fridge", rule: "Removed: refrigerator ownership", value: "does not exclude", jurisdiction: "All", effective: "FY 2024-25 onward", status: "official", ...PIB_DEC24 },
  { id: "excl.landline", rule: "Removed: landline ownership", value: "does not exclude", jurisdiction: "All", effective: "FY 2024-25 onward", status: "official", ...PIB_DEC24 },
  { id: "excl.irrigated", rule: "Excluded: irrigated land", value: "2.5 acres or more", jurisdiction: "All", effective: "FY 2024-25 onward", status: "official", ...PIB_DEC24 },
  { id: "excl.rooms", rule: "Eligible houses: zero, one or two rooms with kutcha walls and roof (SECC 2011)", value: "excluded if pucca wall and/or roof, or more than 2 rooms", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24 },
  { id: "removed.twowheeler", rule: "Removed criteria: fishing boat and motorised two-wheeler ownership", value: "no longer excludes", jurisdiction: "All", effective: "2024-11-19", status: "official", ...PIB_NOV24, note: "The revised list retains ten exclusions; the removed asset conditions are not applied." },
  { id: "excl.motor34", rule: "Excluded: motorised three/four-wheeler ownership", value: "any", jurisdiction: "All", effective: "FY 2024-25 onward", status: "official", ...PIB_DEC24 },
  { id: "excl.farmequip", rule: "Excluded: mechanised three/four-wheeler agricultural equipment", value: "any", jurisdiction: "All", effective: "FY 2024-25 onward", status: "official", ...PIB_DEC24 },
  { id: "excl.unirrigated", rule: "Excluded: unirrigated land", value: "5 acres or more", jurisdiction: "All", effective: "FY 2024-25 onward", status: "official", ...PIB_DEC24 },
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
export const MAX_IRRIGATED_ACRES = 2.5; // excluded at or above
export const MAX_ROOMS = 2;

export const INSTALMENT_NOTE = {
  en: "Illustrative: split into three equal parts. The official sources do not fix the split — each State decides the stages and amounts, and the last instalment is paid after completion.",
  hi: "उदाहरण: तीन बराबर किस्तें मानी गई हैं। आधिकारिक स्रोत विभाजन तय नहीं करते — हर राज्य चरण और राशि तय करता है; अंतिम किस्त निर्माण पूरा होने पर मिलती है।",
};
