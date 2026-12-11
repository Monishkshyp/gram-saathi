import type { CaseProof } from "./proof-case.ts";

export type StateCode =
  | "AN" | "AP" | "AR" | "AS" | "BR" | "CH" | "CG" | "GA" | "GJ" | "HR"
  | "HP" | "JK" | "JH" | "KA" | "KL" | "LA" | "LD" | "MP" | "MH" | "MN"
  | "ML" | "MZ" | "NL" | "DL" | "OD" | "PY" | "PB" | "RJ" | "SK" | "TN"
  | "TG" | "DD" | "TR" | "UK" | "UP" | "WB";

/** Where a value came from — never silently overwrite extracted data. */
export type Provenance = "empty" | "self" | "extracted" | "confirmed";

export type Field = { value: string; source: Provenance; confidence?: number };

export const RECORD_KEYS = [
  "village",
  "tehsil",
  "district",
  "year",
  "khewat",
  "khatauni",
  "khasra",
  "area",
  "unit",
  "owner",
  "share",
  "landUse",
  "remarks",
] as const;
export type RecordKey = (typeof RECORD_KEYS)[number];
export type LandRecord = Record<RecordKey, Field>;

export const RELATIONS = ["Spouse", "Son", "Daughter", "Mother", "Father", "Grandson", "Granddaughter", "Brother", "Sister", "Other"] as const;
export type Relation = (typeof RELATIONS)[number];

export type DocStatus = "missing" | "have" | "verified";

export type Heir = {
  id: string;
  name: string;
  relation: string;
  alive: boolean;
  away: boolean;
  /** Identity / relationship papers for this person. */
  docStatus?: DocStatus;
  /** This person is (or plans to be) a claimant in the mutation. */
  claimant?: boolean;
  /** For grandchildren: the child of the deceased they descend from. */
  parentId?: string;
  phone?: string;
};

export type DocKind =
  | "record_of_rights"
  | "mutation"
  | "sale_deed"
  | "death_certificate"
  | "legal_heir"
  | "identity"
  | "income_certificate"
  | "encumbrance"
  | "construction_estimate"
  | "other";

export type ScannedDoc = {
  id: string;
  name: string;
  kind: DocKind;
  addedAt: string;
  summary: string;
  /** Key facts pulled from the document (names, area, dates…), as extracted. */
  facts: Record<string, string>;
  synthetic?: boolean;
};

export type CaseState = {
  version: 1;
  jurisdiction: StateCode;
  applicant: { name: string; idName: string; relation: string; phone: string };
  ownerDeceased: boolean;
  deceasedName: string;
  deathDate: string;
  record: LandRecord;
  heirs: Heir[];
  docs: ScannedDoc[];
  housing: {
    currentHouse: "" | "houseless" | "kutcha" | "semi-pucca" | "pucca";
    rooms: number;
    hilly: boolean;
  };
  pmay: {
    motorVehicle: boolean;
    mechanisedFarmEquip: boolean;
    kccLimit: number;
    govtEmployee: boolean;
    registeredEnterprise: boolean;
    highestMonthlyIncome: number;
    taxPayer: boolean;
    refrigerator?: boolean;
    landline?: boolean;
    irrigatedAcres: number;
    unirrigatedAcres: number;
    onAwaasList: "" | "yes" | "no" | "unknown";
  };
  money: {
    stages: { label: string; spend: number; month: number }[];
    instalmentMonths: [number, number, number];
    savings: number;
    otherSupport: number;
    mgnregaDays: number;
    mgnregaWage: number;
    toiletSupport: boolean;
    bridgeRatePct: number;
  };
  value: {
    circleRatePerUnit: number;
    unit: "acre" | "hectare" | "sq m";
    comparables: { id: string; place: string; pricePerUnit: number; date: string }[];
  };
  consents: Record<string, boolean>;
  /** Approve-step checklist ticks. */
  checks: Record<string, boolean>;
  /** Record check (Khewat Proof Engine): the 3 questions and the mutations typed from the papers. */
  proof: CaseProof;
};