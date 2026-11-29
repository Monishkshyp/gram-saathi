import type { CaseState } from "./types.ts";
import { MAX_INCOME_MONTHLY, KCC_LIMIT_EXCLUDES_AT, MAX_IRRIGATED_ACRES, MAX_ROOMS, assistanceFor, isHillOrNeState } from "./pmay-facts.ts";

export const PMAY_SOURCE = {
  title: "PIB (Ministry of Rural Development), PMAY-G, 19 Nov 2024",
  url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713",
  date: "2024-11-19",
};

export type Screening = {
  status: "excluded" | "likely" | "unknown";
  assistance: number;
  met: string[];
  exclusions: string[];
  /** Rules from older/draft guidance that the current official summary does not confirm: shown as a caution, never as a rejection. */
  cautions: string[];
  unknowns: string[];
  /** True when the state is in the official ₹1.30 lakh list (derived from the case's state, not a manual switch). */
  hillRate: boolean;
};

/** Assistance from the case's STATE (official list), not from a manual toggle. */
export function pmayAssistance(c: Pick<CaseState, "jurisdiction">): number {
  return assistanceFor(c.jurisdiction);
}

/** First-look screening against the official PMAY-G rules in pmay-facts.ts. Never an approval. */
export function screenPmayG(c: CaseState): Screening {
  const p = c.pmay;
  const h = c.housing;
  const met: string[] = [];
  const exclusions: string[] = [];
  const cautions: string[] = [];
  const unknowns: string[] = [];

  if (!h.currentHouse) unknowns.push("Current house type not filled");
  else if (h.currentHouse === "houseless" || h.currentHouse === "kutcha") met.push(h.currentHouse === "houseless" ? "Household is houseless" : "Lives in a kutcha house");
  else if (h.currentHouse === "pucca") exclusions.push("Owns a pucca house");
  else unknowns.push("Semi-pucca house — needs official assessment");

  if (h.currentHouse !== "houseless" && h.rooms > MAX_ROOMS) exclusions.push("House has more than two rooms");
  if (p.kccLimit >= KCC_LIMIT_EXCLUDES_AT) exclusions.push("Kisan Credit Card limit is ₹50,000 or more");
  if (p.govtEmployee) exclusions.push("A family member is a government employee");
  if (p.registeredEnterprise) exclusions.push("Has a non-agricultural enterprise");
  if (p.highestMonthlyIncome > MAX_INCOME_MONTHLY) exclusions.push("Monthly income is above ₹15,000");
  if (p.taxPayer) exclusions.push("Pays income tax");
  if (p.refrigerator) exclusions.push("Owns a refrigerator");
  if (p.landline) exclusions.push("Owns a landline phone");
  if (p.irrigatedAcres > MAX_IRRIGATED_ACRES) exclusions.push("Owns more than 2.5 acres of irrigated land");

  if (p.motorVehicle) cautions.push("Motorised 3/4-wheeler: listed in older guidance, not confirmed in the Nov 2024 official summary — ask the gram panchayat whether it still counts");
  if (p.mechanisedFarmEquip) cautions.push("Mechanised farm equipment: listed in older guidance, not confirmed in the Nov 2024 official summary — ask the gram panchayat");
  if (p.unirrigatedAcres >= 5) cautions.push("5 or more acres of land: an older rule, not confirmed in the Nov 2024 official summary — ask the gram panchayat");

  if (p.onAwaasList === "yes") met.push("Name found on the Awaas+ / beneficiary list");
  else if (p.onAwaasList === "no") unknowns.push("Not on the Awaas+ list yet — ask the gram panchayat about the survey");
  else unknowns.push("Awaas+ list status not checked");

  const status: Screening["status"] = exclusions.length ? "excluded" : unknowns.some((u) => !u.startsWith("Awaas")) || cautions.length ? "unknown" : "likely";
  return { status, assistance: status === "excluded" ? 0 : pmayAssistance(c), met, exclusions, cautions, unknowns, hillRate: isHillOrNeState(c.jurisdiction) };
}
