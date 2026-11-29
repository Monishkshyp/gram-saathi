import type { RecordKey, StateCode } from "./types.ts";

export type StateAdapter = {
  code: StateCode;
  name: string;
  nameHi: string;
  recordName: string;
  labels: Partial<Record<RecordKey, string>>;
  hidden: RecordKey[];
  portal: { name: string; url: string };
  mutationTerm: string;
  fieldOfficer: string;
  hilly: boolean;
  status: "researched" | "needs-verification";
};

export const DEFAULT_LABELS: Record<RecordKey, string> = {
  village: "Village",
  tehsil: "Tehsil",
  district: "District",
  year: "Record year",
  khewat: "Khewat / Khata no.",
  khatauni: "Khatauni no.",
  khasra: "Khasra / survey no.",
  area: "Area",
  unit: "Unit",
  owner: "Recorded owner(s)",
  share: "Share",
  landUse: "Land use",
  remarks: "Remarks",
};

const OFFICIAL_DIRECTORY = {
  name: "DILRMP State/UT land-record directory",
  url: "https://dilrmp.gov.in/dilrmpold/State-RoR-Web",
};

const STATE_LIST: Array<{ code: StateCode; name: string; nameHi: string }> = [
  { code: "AN", name: "Andaman and Nicobar Islands", nameHi: "अंडमान और निकोबार द्वीपसमूह" },
  { code: "AP", name: "Andhra Pradesh", nameHi: "आंध्र प्रदेश" },
  { code: "AR", name: "Arunachal Pradesh", nameHi: "अरुणाचल प्रदेश" },
  { code: "AS", name: "Assam", nameHi: "असम" },
  { code: "BR", name: "Bihar", nameHi: "बिहार" },
  { code: "CH", name: "Chandigarh", nameHi: "चंडीगढ़" },
  { code: "CG", name: "Chhattisgarh", nameHi: "छत्तीसगढ़" },
  { code: "GA", name: "Goa", nameHi: "गोवा" },
  { code: "GJ", name: "Gujarat", nameHi: "गुजरात" },
  { code: "HR", name: "Haryana", nameHi: "हरियाणा" },
  { code: "HP", name: "Himachal Pradesh", nameHi: "हिमाचल प्रदेश" },
  { code: "JK", name: "Jammu and Kashmir", nameHi: "जम्मू और कश्मीर" },
  { code: "JH", name: "Jharkhand", nameHi: "झारखंड" },
  { code: "KA", name: "Karnataka", nameHi: "कर्नाटक" },
  { code: "KL", name: "Kerala", nameHi: "केरल" },
  { code: "LA", name: "Ladakh", nameHi: "लद्दाख" },
  { code: "LD", name: "Lakshadweep", nameHi: "लक्षद्वीप" },
  { code: "MP", name: "Madhya Pradesh", nameHi: "मध्य प्रदेश" },
  { code: "MH", name: "Maharashtra", nameHi: "महाराष्ट्र" },
  { code: "MN", name: "Manipur", nameHi: "मणिपुर" },
  { code: "ML", name: "Meghalaya", nameHi: "मेघालय" },
  { code: "MZ", name: "Mizoram", nameHi: "मिज़ोरम" },
  { code: "NL", name: "Nagaland", nameHi: "नागालैंड" },
  { code: "DL", name: "Delhi (NCT)", nameHi: "दिल्ली" },
  { code: "OD", name: "Odisha", nameHi: "ओडिशा" },
  { code: "PY", name: "Puducherry", nameHi: "पुडुचेरी" },
  { code: "PB", name: "Punjab", nameHi: "पंजाब" },
  { code: "RJ", name: "Rajasthan", nameHi: "राजस्थान" },
  { code: "SK", name: "Sikkim", nameHi: "सिक्किम" },
  { code: "TN", name: "Tamil Nadu", nameHi: "तमिलनाडु" },
  { code: "TG", name: "Telangana", nameHi: "तेलंगाना" },
  { code: "DD", name: "Dadra and Nagar Haveli and Daman and Diu", nameHi: "दादरा और नगर हवेली तथा दमन और दीव" },
  { code: "TR", name: "Tripura", nameHi: "त्रिपुरा" },
  { code: "UK", name: "Uttarakhand", nameHi: "उत्तराखंड" },
  { code: "UP", name: "Uttar Pradesh", nameHi: "उत्तर प्रदेश" },
  { code: "WB", name: "West Bengal", nameHi: "पश्चिम बंगाल" },
];

const generic: Record<StateCode, StateAdapter> = Object.fromEntries(
  STATE_LIST.map((state) => [
    state.code,
    {
      ...state,
      recordName: "Record of Rights (RoR)",
      labels: {},
      hidden: [],
      portal: OFFICIAL_DIRECTORY,
      mutationTerm: "state-specific mutation process (verify locally)",
      fieldOfficer: "local revenue official",
      hilly: false,
      status: "needs-verification",
    } satisfies StateAdapter,
  ]),
) as unknown as Record<StateCode, StateAdapter>;

export const STATES: Record<StateCode, StateAdapter> = {
  ...generic,
  HR: {
    code: "HR", name: "Haryana", nameHi: "हरियाणा", recordName: "Jamabandi",
    labels: {}, hidden: [],
    portal: { name: "Haryana Jamabandi", url: "https://jamabandi.nic.in/" },
    mutationTerm: "Intkal (mutation)", fieldOfficer: "Patwari", hilly: false,
    status: "researched",
  },
  UP: {
    ...generic.UP, recordName: "Khatauni",
    labels: { khewat: "Khata no.", khasra: "Gata no.", khatauni: "Khatauni no." },
    portal: { name: "UP Bhulekh", url: "https://upbhulekh.gov.in/" },
    mutationTerm: "Dakhil-kharij (mutation)", fieldOfficer: "Lekhpal",
  },
  MH: {
    ...generic.MH, recordName: "7/12 Extract (Satbara)",
    labels: { khasra: "Gat / Survey no.", khewat: "Khata no." },
    hidden: ["khatauni"],
    portal: { name: "Mahabhumi", url: "https://mahabhumi.gov.in/" },
    mutationTerm: "Ferfar (mutation entry)", fieldOfficer: "Talathi",
  },
  KA: {
    ...generic.KA, recordName: "RTC (Pahani)",
    labels: { khasra: "Survey no.", khewat: "Hissa no.", tehsil: "Taluk", village: "Village / Hobli" },
    hidden: ["khatauni"],
    portal: { name: "Bhoomi", url: "https://landrecords.karnataka.gov.in/" },
    mutationTerm: "Mutation (MR)", fieldOfficer: "Village Accountant",
  },
  TG: {
    ...generic.TG, recordName: "Pahani / Adangal",
    labels: { khasra: "Survey no.", owner: "Pattadar", tehsil: "Mandal" },
    hidden: ["khatauni", "khewat"],
    portal: { name: "Bhu Bharati", url: "https://bhubharati.telangana.gov.in/" },
    mutationTerm: "Mutation", fieldOfficer: "Revenue official",
  },
};

export function labelFor(state: StateCode, key: RecordKey): string {
  return STATES[state].labels[key] ?? DEFAULT_LABELS[key];
}
