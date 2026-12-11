import { emptyCase } from "./defaults.ts";
import type { CaseState } from "./types.ts";

/** Demo case built from the synthetic Gram Saathi sample pack (all data invented). */
export function sampleCase(): CaseState {
  const c = emptyCase();
  const f = (value: string) => ({ value, source: "extracted" as const, confidence: 0.92 });
  c.applicant = { name: "Meera Kumar", idName: "Meera Kumari", relation: "Spouse", phone: "" };
  c.ownerDeceased = true;
  c.deceasedName = "Aarav Kumar";
  c.deathDate = "2025-01-04";
  c.record = {
    village: f("Demo Nagar"),
    tehsil: f("Sample Tehsil"),
    district: f("Sample District"),
    year: f("2024–2025"),
    khewat: f("K-014"),
    khatauni: f("KH-022"),
    khasra: f("112//5/2"),
    area: f("0.800"),
    unit: f("hectare"),
    owner: f("Aarav Kumar — 1/2; Meera Kumar — 1/2"),
    share: f("1/2 each"),
    landUse: f("Agricultural"),
    remarks: { value: "Mutation M-008 pending review", source: "extracted", confidence: 0.71 },
  };
  c.heirs = [
    { id: "h1", name: "Meera Kumar", relation: "Spouse", alive: true, away: false, docStatus: "have", claimant: true },
    { id: "h2", name: "Rohan Kumar", relation: "Son", alive: true, away: false, docStatus: "have", claimant: true },
    { id: "h3", name: "Sia Kumar", relation: "Daughter", alive: true, away: true, docStatus: "missing", claimant: true },
  ];
  // Mutation M-008 as typed from the paper: Sia (who lives away) is not named. The record check flags it.
  c.proof = { deceasedSex: "male", religion: "hindu", will: "no", property: "self", mutations: [
    { id: "m-008", kind: "inheritance", mutationNo: "M-008", eventDate: "2025-01-04", entryDate: "2025-02-20", shares: { h1: "1/4", h2: "1/4", h3: "" }, fromId: "", toName: "", share: "", checked: true },
  ] };
  const now = new Date().toISOString();
  c.docs = [
    { id: "d1", name: "01_jamabandi.pdf", kind: "record_of_rights", addedAt: now, summary: "Record of Rights for Khasra 112//5/2, Demo Nagar", facts: { owners: "Aarav Kumar; Meera Kumar", area: "0.800 hectare" }, synthetic: true },
    { id: "d2", name: "03_sale_deed.pdf", kind: "sale_deed", addedAt: now, summary: "Sale deed SD-104/2024: Aarav Kumar to Meera Kumar", facts: { owners: "Meera Kumar", area: "0.400 hectare", consideration: "850000", date: "2024-08-12" }, synthetic: true },
    { id: "d3", name: "04_death_certificate.pdf", kind: "death_certificate", addedAt: now, summary: "Death of Aarav Kumar on 04-01-2025", facts: { deceased: "Aarav Kumar", date: "2025-01-04" }, synthetic: true },
    { id: "d4", name: "05_legal_heir.pdf", kind: "legal_heir", addedAt: now, summary: "Heirs: Meera (spouse), Rohan (son), Sia (daughter)", facts: { heirs: "Meera Kumar; Rohan Kumar; Sia Kumar" }, synthetic: true },
  ];
  c.housing = { currentHouse: "kutcha", rooms: 2, hilly: false };
  c.pmay = { ...c.pmay, highestMonthlyIncome: 12000, onAwaasList: "unknown", unirrigatedAcres: 1.98 };
  c.money = {
    ...c.money,
    stages: [
      { label: "Foundation & plinth", spend: 150000, month: 1 },
      { label: "Walls up to roof", spend: 250000, month: 2 },
      { label: "Roof & finishing", spend: 240000, month: 4 },
    ],
    savings: 180000,
    otherSupport: 0,
    mgnregaWage: 400,
  };
  c.value = {
    circleRatePerUnit: 2500000,
    unit: "acre",
    comparables: [{ id: "c1", place: "Sale deed SD-104 (same parcel, 2024)", pricePerUnit: 860000, date: "2024-08-12" }],
  };
  return c;
}