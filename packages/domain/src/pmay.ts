import type { CaseState } from "./types.ts";
import { MAX_INCOME_MONTHLY, KCC_LIMIT_EXCLUDES_AT, MAX_IRRIGATED_ACRES, MAX_ROOMS, assistanceFor, isHillOrNeState } from "./pmay-facts.ts";

export const PMAY_SOURCE = {
  title: "PIB, Ministry of Rural Development, revised exclusions, 3 Dec 2024",
  url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091",
  date: "2024-12-03",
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
  else if (h.currentHouse === "pucca") exclusions.push("Lives in a pucca house");
  else unknowns.push("Semi-pucca house — needs official assessment");

  if (h.currentHouse !== "houseless" && h.rooms > MAX_ROOMS) exclusions.push("House has more than two rooms");
  if (p.kccLimit >= KCC_LIMIT_EXCLUDES_AT) exclusions.push("Kisan Credit Card limit is ₹50,000 or more");
  if (p.govtEmployee) exclusions.push("A family member is a government employee");
  if (p.registeredEnterprise) exclusions.push("Has a government-registered non-agricultural enterprise");
  if (p.highestMonthlyIncome > MAX_INCOME_MONTHLY) exclusions.push("A family member earns above ₹15,000 per month");
  if (p.taxPayer) exclusions.push("Pays income or professional tax");
  if (p.irrigatedAcres >= MAX_IRRIGATED_ACRES) exclusions.push("Owns 2.5 acres or more of irrigated land");

  if (p.motorVehicle) exclusions.push("Owns a motorised three/four-wheeler");
  if (p.mechanisedFarmEquip) exclusions.push("Owns mechanised three/four-wheeler agricultural equipment");
  if (p.unirrigatedAcres >= 5) exclusions.push("Owns 5 acres or more of unirrigated land");

  if (p.onAwaasList === "yes") met.push("Name found on the Awaas+ / beneficiary list");
  else if (p.onAwaasList === "no") unknowns.push("Not on the Awaas+ list yet — ask the gram panchayat about the survey");
  else unknowns.push("Awaas+ list status not checked");

  const status: Screening["status"] = exclusions.length ? "excluded" : unknowns.some((u) => !u.startsWith("Awaas")) || cautions.length ? "unknown" : "likely";
  return { status, assistance: status === "excluded" ? 0 : pmayAssistance(c), met, exclusions, cautions, unknowns, hillRate: isHillOrNeState(c.jurisdiction) };
}
