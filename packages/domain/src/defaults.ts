import { RECORD_KEYS, type CaseState, type LandRecord } from "./types.ts";

export function emptyRecord(): LandRecord {
  return Object.fromEntries(RECORD_KEYS.map((k) => [k, { value: "", source: "empty" }])) as LandRecord;
}

export function emptyCase(): CaseState {
  return {
    version: 1,
    jurisdiction: "HR",
    applicant: { name: "", idName: "", relation: "", phone: "" },
    ownerDeceased: false,
    deceasedName: "",
    deathDate: "",
    record: emptyRecord(),
    heirs: [],
    docs: [],
    housing: { currentHouse: "", rooms: 0, hilly: false },
    pmay: {
      motorVehicle: false,
      mechanisedFarmEquip: false,
      kccLimit: 0,
      govtEmployee: false,
      registeredEnterprise: false,
      highestMonthlyIncome: 0,
      taxPayer: false,
      refrigerator: false,
      landline: false,
      irrigatedAcres: 0,
      unirrigatedAcres: 0,
      onAwaasList: "",
    },
    money: {
      stages: [
        { label: "Foundation & plinth", spend: 0, month: 1 },
        { label: "Walls up to roof", spend: 0, month: 2 },
        { label: "Roof & finishing", spend: 0, month: 4 },
      ],
      instalmentMonths: [1, 3, 5],
      savings: 0,
      otherSupport: 0,
      mgnregaDays: 90,
      mgnregaWage: 0,
      toiletSupport: true,
      bridgeRatePct: 12,
    },
    value: { circleRatePerUnit: 0, unit: "acre", comparables: [] },
    consents: {},
    checks: {},
    proof: { deceasedSex: "", religion: "", will: "", property: "", mutations: [] },
  };
}