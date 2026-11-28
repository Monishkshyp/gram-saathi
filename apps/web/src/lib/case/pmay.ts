import type { CaseState } from "./types";

export const PMAY_SOURCE = {
  title: "PMAY-G 2024-25 to 2028-29 — Cabinet approval & revised exclusion criteria",
  url: "https://pmayg.nic.in/",
  date: "2024-08-09",
};

export type Screening = {
  status: "excluded" | "likely" | "unknown";
  assistance: number;
  met: string[];
  exclusions: string[];
  unknowns: string[];
};

export function pmayAssistance(hilly: boolean): number {
  return hilly ? 130000 : 120000;
}

/** First-look screening against published PMAY-G rules. Never an approval. */
export function screenPmayG(c: CaseState): Screening {
  const p = c.pmay;
  const h = c.housing;
  const met: string[] = [];
  const exclusions: string[] = [];
  const unknowns: string[] = [];

  if (!h.currentHouse) unknowns.push("Current house type not filled");
  else if (h.currentHouse === "houseless" || h.currentHouse === "kutcha") met.push(h.currentHouse === "houseless" ? "Household is houseless" : "Lives in a kutcha house");
  else if (h.currentHouse === "pucca") exclusions.push("Owns a pucca house");
  else unknowns.push("Semi-pucca house — needs official assessment");

  if (h.currentHouse !== "houseless" && h.rooms > 2) exclusions.push("House has more than two rooms");
  if (p.motorVehicle) exclusions.push("Owns a motorised 3/4-wheeler");
  if (p.mechanisedFarmEquip) exclusions.push("Owns mechanised 3/4-wheeler farm equipment");
  if (p.kccLimit >= 50000) exclusions.push("Kisan Credit Card limit is ₹50,000 or more");
  if (p.govtEmployee) exclusions.push("A family member is a government employee");
  if (p.registeredEnterprise) exclusions.push("Has a registered non-agricultural enterprise");
  if (p.highestMonthlyIncome > 15000) exclusions.push("A family member earns more than ₹15,000 a month");
  if (p.taxPayer) exclusions.push("Pays income tax or professional tax");
  if (p.irrigatedAcres >= 2.5) exclusions.push("Owns 2.5 acres or more of irrigated land");
  if (p.unirrigatedAcres >= 5) exclusions.push("Owns 5 acres or more of unirrigated land");

  if (p.onAwaasList === "yes") met.push("Name found on the Awaas+ / beneficiary list");
  else if (p.onAwaasList === "no") unknowns.push("Not on the Awaas+ list yet — ask the gram panchayat about the survey");
  else unknowns.push("Awaas+ list status not checked");

  const status: Screening["status"] = exclusions.length ? "excluded" : unknowns.some((u) => !u.startsWith("Awaas")) ? "unknown" : "likely";
  return { status, assistance: status === "excluded" ? 0 : pmayAssistance(h.hilly), met, exclusions, unknowns };
}