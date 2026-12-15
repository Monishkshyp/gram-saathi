import { detectIssues } from "./issues.ts";
import { STATES } from "./states.ts";
import type { CaseState } from "./types.ts";

export type Contact = { name: string; detail: string; url?: string };

export type RoadStep = {
  id: string;
  priority: "now" | "next" | "later";
  title: string;
  titleHi: string;
  why: string;
  whyHi: string;
  where: string;
  /** Rough time estimate; real timelines vary by office. */
  eta: string;
  etaDays: number;
  authority: Contact;
  carry: string[];
  source: { name: string; url: string };
  done: boolean;
};

export const HELPLINES: Contact[] = [
  { name: "PMAY-G helpline", detail: "Check contact details on pmayg.nic.in", url: "https://pmayg.nic.in/" },
  { name: "Free legal aid (NALSA / DLSA)", detail: "Check contact details on nalsa.gov.in", url: "https://nalsa.gov.in/" },
  { name: "Public grievance portal (CPGRAMS)", detail: "pgportal.gov.in", url: "https://pgportal.gov.in/" },
];

/** Prioritised plan built from the case. Deterministic; the AI only explains it. */
export function buildRoadmap(c: CaseState): RoadStep[] {
  const st = STATES[c.jurisdiction];
  const issues = detectIssues(c);
  const ids = new Set(issues.map((i) => i.id));
  const needsMutation = ids.has("deceased-owner");
  const has = (k: string) => c.docs.some((d) => d.kind === k);
  const tehsil = c.record.tehsil.value || "your tehsil";
  const revenue: Contact = { name: `${st.fieldOfficer}, ${tehsil}`, detail: "Tehsil / revenue office; confirm opening hours before visiting" };
  const steps: RoadStep[] = [
    {
      id: "check-record",
      priority: "now",
      title: `Check your ${st.recordName} on the official portal`,
      titleHi: `अपना ${st.recordName} आधिकारिक पोर्टल पर देखें`,
      why: "See exactly what the government record says today before paying anyone.",
      whyHi: "किसी को पैसे देने से पहले देखें कि सरकारी रिकॉर्ड में आज क्या लिखा है।",
      where: `${st.portal.name} website or the nearest CSC`,
      eta: "Same day",
      etaDays: 1,
      authority: { name: st.portal.name, detail: "Online, or any Common Service Centre (CSC)", url: st.portal.url },
      carry: ["Village, tehsil and khasra / survey number"],
      source: st.portal,
      done: c.record.khasra.source === "confirmed" || c.record.khasra.source === "self",
    },
    {
      id: "collect",
      priority: "now",
      title: "Collect the family papers",
      titleHi: "परिवार के काग़ज़ इकट्ठा करें",
      why: needsMutation ? "Inheritance mutation needs proof of death and of who the heirs are." : "Offices ask for identity and relationship proof.",
      whyHi: needsMutation ? "विरासत के नामांतरण के लिए मृत्यु और वारिसों का प्रमाण चाहिए।" : "दफ़्तर पहचान और रिश्ते का प्रमाण माँगते हैं।",
      where: "Home, gram panchayat, tehsil office",
      eta: "1–2 weeks",
      etaDays: 14,
      authority: { name: "Gram panchayat secretary", detail: "Death certificate, family / kutumb register extract" },
      carry: [
        ...(needsMutation ? ["Death certificate", "Legal-heir / family list (as your state requires)"] : []),
        "ID of each applicant",
        "Latest record copy",
      ],
      source: { name: "Dept. of Land Resources", url: "https://dolr.gov.in/" },
      done: needsMutation ? has("death_certificate") && has("legal_heir") : c.docs.length > 0,
    },
  ];
  if (ids.has("name-id-mismatch") || ids.has("name-owner-mismatch"))
    steps.push({
      id: "name-fix",
      priority: "now",
      title: "Fix the name spelling difference",
      titleHi: "नाम की वर्तनी का अंतर ठीक करें",
      why: "Offices may stop the file if names do not match across papers.",
      whyHi: "काग़ज़ों में नाम अलग हों तो दफ़्तर फ़ाइल रोक सकते हैं।",
      where: "Notary + tehsil office",
      eta: "1–3 weeks",
      etaDays: 21,
      authority: revenue,
      carry: ["Two IDs showing each spelling", "Self-declaration / affidavit"],
      source: st.portal,
      done: false,
    });
  if (ids.has("heirs-away"))
    steps.push({
      id: "consent",
      priority: "next",
      title: "Ask how family members living away can participate",
      titleHi: "बाहर रहने वाले परिवार के शामिल होने का तरीका पूछें",
      why: "Ask the revenue office which notices, statements or documents are required for this case.",
      whyHi: "राजस्व कार्यालय से पूछें कि इस केस में कौन-सी सूचना, बयान या दस्तावेज़ चाहिए।",
      where: "Revenue office first; use its instructions for remote participation",
      eta: "1–2 weeks",
      etaDays: 10,
      authority: { name: "Notary / oath commissioner", detail: "Ask the revenue office whether a notary or oath commissioner is needed" },
      carry: ["Affidavit only if the office requires it", "Heir's ID copy"],
      source: st.portal,
      done: c.heirs.filter((h) => h.alive && h.away).every((h) => c.consents[h.id]),
    });
  if (needsMutation)
    steps.push({
      id: "mutation",
      priority: "next",
      title: `Apply for ${st.mutationTerm}`,
      titleHi: `${st.mutationTerm} के लिए आवेदन करें`,
      why: "Ask the revenue office whether this record needs updating and what effect that has on your planned application or transaction.",
      whyHi: "राजस्व कार्यालय से पूछें कि रिकॉर्ड अपडेट करना है या नहीं और उसका आपके आवेदन या लेन-देन पर क्या असर होगा।",
      where: `${st.fieldOfficer} → tehsil office (or the state's online mutation service)`,
      eta: "30–90 days (varies by state)",
      etaDays: 60,
      authority: revenue,
      carry: ["Death certificate", "Heir details", "Participation documents for family living away, if required", "Record copy"],
      source: st.portal,
      done: false,
    });
  steps.push(
    {
      id: "certified-copy",
      priority: "later",
      title: "Get a certified copy of the updated record",
      titleHi: "अपडेट रिकॉर्ड की प्रमाणित प्रति लें",
      why: "Banks and housing schemes ask for a recent, updated copy.",
      whyHi: "बैंक और आवास योजनाएँ नई, अपडेट प्रति माँगते हैं।",
      where: `${st.portal.name} / tehsil office`,
      eta: "1–7 days",
      etaDays: 5,
      authority: revenue,
      carry: ["Khasra / survey number", "Small copy fee where applicable"],
      source: st.portal,
      done: false,
    },
    {
      id: "house",
      priority: "later",
      title: "Apply for housing support (PMAY-G)",
      titleHi: "आवास सहायता (PMAY-G) के लिए आवेदन करें",
      why: "PMAY-G helps eligible rural families build a pucca house.",
      whyHi: "PMAY-G पात्र ग्रामीण परिवारों को पक्का घर बनाने में मदद करती है।",
      where: "Gram panchayat / block office (Awaas+ survey list)",
      eta: "Depends on the survey list — often months",
      etaDays: 120,
      authority: { name: "Block Development Officer (BDO)", detail: "Block office; confirm contact details on the PMAY-G portal", url: "https://pmayg.nic.in/" },
      carry: ["ID", "Bank passbook only if requested by the official scheme office; do not upload account numbers here", "Job card if any"],
      source: { name: "PMAY-G", url: "https://pmayg.nic.in/" },
      done: c.pmay.onAwaasList === "yes",
    },
  );
  return steps;
}

export function roadmapSpeech(steps: RoadStep[], lang: "en" | "hi"): string {
  return steps
    .filter((s) => !s.done)
    .map((s, i) => (lang === "hi" ? `कदम ${i + 1}: ${s.titleHi}. ${s.whyHi}` : `Step ${i + 1}: ${s.title}. ${s.why} Time: ${s.eta}.`))
    .join(" ");
}