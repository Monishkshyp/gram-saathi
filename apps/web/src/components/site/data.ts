import type { ModuleId } from "@/lib/case/progress";

export type Indicator = {
  label: string;
  value: number;
  group: "land" | "registration";
  detail: string;
};

export const INDICATORS: Indicator[] = [
  { label: "Records of Rights computerised", value: 99.8, group: "land", detail: "40,19,59,754 Records of Rights computerised nationally." },
  { label: "Cadastral maps digitised", value: 94.7, group: "land", detail: "Village maps converted from paper to digital form." },
  { label: "Revenue courts computerised", value: 94.2, group: "land", detail: "Revenue courts running case management digitally." },
  { label: "Modern record rooms completed", value: 81.6, group: "land", detail: "Tehsil-level record rooms modernised." },
  { label: "Villages georeferenced", value: 78.1, group: "land", detail: "Village maps tied to real-world coordinates." },
  { label: "Villages with Bhu-Aadhaar / ULPIN", value: 75.8, group: "land", detail: "Unique land parcel IDs issued at village level." },
  { label: "Drone survey / re-survey stage", value: 14.4, group: "land", detail: "93,545 villages at drone survey or re-survey stage." },
  { label: "Villages with all RoRs Aadhaar-linked", value: 6.3, group: "land", detail: "Villages where every Record of Rights is Aadhaar-seeded." },
  { label: "Legacy revenue record pages scanned", value: 1.1, group: "land", detail: "77,27,808 legacy revenue pages digitised so far." },
  { label: "Sub-Registrar Offices computerised", value: 99.0, group: "registration", detail: "Registration offices running on computerised systems." },
  { label: "Sub-Registrar Offices modernised", value: 67.7, group: "registration", detail: "Offices upgraded with modern infrastructure." },
  { label: "Legacy registered-document pages scanned", value: 4.7, group: "registration", detail: "Old registered deeds scanned into digital archives." },
];

export const MODULE_INFO: { id: ModuleId; side: "clarity" | "home"; desc: string }[] = [
  { id: "scan", side: "clarity", desc: "Photo or PDF of your record — AI proposes field readings for you to review." },
  { id: "family", side: "clarity", desc: "Applicant, ID name, owner, heirs — alive or away." },
  { id: "issues", side: "clarity", desc: "Deceased owner, name or area mismatch, old copy, remarks." },
  { id: "graph", side: "clarity", desc: "Review entered family details and illustrative shares." },
  { id: "roadmap", side: "clarity", desc: "Office to visit, papers to carry — read aloud in Hindi." },
  { id: "schemes", side: "home", desc: "PMAY-G first-look screening using the rules represented in the app; confirm current requirements." },
  { id: "money", side: "home", desc: "Stage-wise spend vs instalments, the gap and bridge cost." },
  { id: "value", side: "home", desc: "Circle-rate reference kept separate from market range." },
  { id: "approve", side: "home", desc: "Family consent, then a case packet to print or WhatsApp." },
];

export const SOURCES = [
  { name: "Dept. of Land Resources", url: "dolr.gov.in" },
  { name: "PMAY-G", url: "pmayg.nic.in" },
  { name: "Haryana Jamabandi", url: "jamabandi.nic.in" },
  { name: "Ministry of Rural Development", url: "rural.gov.in" },
  { name: "India Code", url: "indiacode.nic.in" },
  { name: "DILRMP", url: "dilrmp.gov.in" },
];

export const TRUST = [
  { title: "Consent first", text: "AI use requires consent." },
  { title: "Minimum data", text: "Do not enter Aadhaar, bank-account or OTP numbers in case fields." },
  { title: "Not a verdict", text: "No title, approval or certified valuation claims." },
  { title: "Delete anytime", text: "Delete saved cases from your account; file removal and backups have separate limits." },
];