import { STATES, labelFor } from "./states.ts";
import { nameSimilarity, parseNumber, splitOwners } from "./text.ts";
import { RECORD_KEYS, type CaseState } from "./types.ts";

export type Severity = "high" | "medium" | "low";
export type Issue = {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  evidence: string[];
  action: string;
  /** Step-by-step resolution advice. */
  steps: string[];
};

type Draft = Omit<Issue, "steps">;

function stepsFor(id: string, c: CaseState): string[] {
  const st = STATES[c.jurisdiction];
  const key = id.startsWith("area-") ? "area" : id;
  switch (key) {
    case "deceased-owner":
      return [
        `Get the death certificate from the gram panchayat / municipal registrar (free or small fee).`,
        `List every legal heir with their relationship; get the heir / family document your state asks for.`,
        `Visit the ${st.fieldOfficer} with the latest ${st.recordName}, death certificate, heir list and IDs.`,
        `Submit the ${st.mutationTerm} application (online where available) and note the application number.`,
        `Attend the hearing / public notice period; ask the office how family living away can participate.`,
        `After approval, download the updated ${st.recordName} and check every name and share.`,
      ];
    case "name-id-mismatch":
    case "name-owner-mismatch":
      return [
        "Collect two papers that show each spelling (ID card, ration card, school certificate).",
        "Ask the revenue office what evidence is needed to resolve the spelling difference; an affidavit may not be required.",
        `Ask the ${st.fieldOfficer} / tehsil office for the name-correction process in the record.`,
        "Use one consistent spelling on every new application from now on.",
      ];
    case "area":
      return [
        "Read the sale deed: check whether it sold the full parcel or only a share.",
        `Compare with the latest ${st.recordName} and the mutation entry for that sale.`,
        "If the boundary or area is unclear, apply for demarcation (nishandehi / measurement) at the tehsil.",
        "Do not sell, mortgage or build until the area is matched on paper.",
      ];
    case "heirs-away":
      return [
        "Call each heir living away and explain what the mutation needs.",
        "Ask the revenue office whether a statement, visit, affidavit or another arrangement is required.",
        "Confirm how any required documents should be submitted before sending originals.",
        "Share the hearing date in advance in case their presence is required.",
      ];
    case "old-record":
      return [
        `Open ${st.portal.name} (${st.portal.url}) and search by village and number.`,
        "Download or print the latest copy, or ask at the nearest CSC.",
        "For banks or courts, get a certified copy from the tehsil office.",
      ];
    case "remarks":
      return [
        "Write down the exact remark text and any entry or mutation number in it.",
        `Ask the ${st.fieldOfficer} what the remark means and whether anything is pending.`,
        "If it mentions a loan, stay or case, get the related paper before any sale or new loan.",
      ];
    case "low-confidence":
      return ["Open the Scan step.", "Compare each highlighted field with the paper.", "Correct the value or press Confirm."];
    default:
      return [];
  }
}

/** 1 international acre = 4046.8564224 m² exactly (NIST), so 1 acre = 0.40468564224 ha. One constant is used for every conversion so round trips are exact. */
export const HECTARES_PER_ACRE = 0.40468564224;
const HA_PER: Record<string, number> = { hectare: 1, ha: 1, acre: HECTARES_PER_ACRE, acres: HECTARES_PER_ACRE, "sq m": 0.0001, sqm: 0.0001 };

export function toHectares(area: string, unit: string): number | null {
  const n = parseNumber(area);
  if (n === null) return null;
  const u = (unit || area.replace(/[\d.,\s]/g, "")).toLowerCase().trim() || "hectare";
  const key = Object.keys(HA_PER).find((k) => u.startsWith(k));
  return key ? n * HA_PER[key]! : null;
}

function lastYear(raw: string): number | null {
  const years = raw.match(/\d{4}/g);
  return years ? Number(years[years.length - 1]) : null;
}

export function detectIssues(c: CaseState, now: Date = new Date()): Issue[] {
  const out: Draft[] = [];
  const st = STATES[c.jurisdiction];
  const owners = splitOwners(c.record.owner.value);

  // 1. Deceased owner still on record
  if (c.ownerDeceased && c.deceasedName) {
    const still = owners.find((o) => nameSimilarity(o, c.deceasedName) >= 0.85);
    if (still) {
      out.push({
        id: "deceased-owner",
        severity: "high",
        title: "A deceased owner is still on the record",
        detail: `${still} is listed as an owner, but the family reports ${c.deceasedName} died${c.deathDate ? ` on ${c.deathDate}` : ""}. Ask the revenue office whether an inheritance ${st.mutationTerm} is required.`,
        evidence: [`${labelFor(c.jurisdiction, "owner")}: ${c.record.owner.value}`, `Family: ${c.deceasedName} deceased`],
        action: `Apply for inheritance mutation through the ${st.fieldOfficer} / tehsil office with the death certificate and heir details.`,
      });
    }
  }

  // 2. Name mismatches
  const { name, idName, relation } = c.applicant;
  if (name && idName) {
    const sim = nameSimilarity(name, idName);
    if (sim < 1 && sim >= 0.6) {
      out.push({
        id: "name-id-mismatch",
        severity: "medium",
        title: "Name spelling differs between papers",
        detail: `"${name}" and the ID name "${idName}" are ${Math.round(sim * 100)}% similar. Offices may ask for proof that both refer to the same person.`,
        evidence: [`Applicant: ${name}`, `ID: ${idName}`],
        action: "Carry an affidavit / self-declaration linking both spellings, or get the record corrected.",
      });
    }
  }
  if (name && owners.length && /self|owner/i.test(relation)) {
    const best = owners.reduce((m, o) => Math.max(m, nameSimilarity(o, name)), 0);
    if (best < 1 && best >= 0.6) {
      out.push({
        id: "name-owner-mismatch",
        severity: "medium",
        title: "Applicant's name differs from the recorded owner",
        detail: `The closest owner name on record is ${Math.round(best * 100)}% similar to "${name}".`,
        evidence: [`Owners: ${owners.join(", ")}`],
        action: "Request correction of the name entry before applying for mutation or a loan.",
      });
    }
  }

  // 3. Area discrepancy across documents
  const recHa = toHectares(c.record.area.value, c.record.unit.value);
  if (recHa !== null) {
    for (const d of c.docs) {
      if (d.kind === "record_of_rights" || !d.facts["area"]) continue;
      const docHa = toHectares(d.facts["area"]!, "");
      if (docHa !== null && Math.abs(docHa - recHa) / recHa > 0.05) {
        out.push({
          id: `area-${d.id}`,
          severity: "medium",
          title: "Area differs between documents",
          detail: `The record shows ${recHa.toFixed(3)} ha but ${d.name} shows ${docHa.toFixed(3)} ha. This can be a partial sale, a share, or an error.`,
          evidence: [`Record: ${c.record.area.value} ${c.record.unit.value}`, `${d.name}: ${d.facts["area"]}`],
          action: "Check whether only a share was transferred; ask for demarcation if the boundary is unclear.",
        });
      }
    }
  }

  // 4. Heirs living away
  const away = c.heirs.filter((h) => h.alive && h.away);
  if (away.length) {
    out.push({
      id: "heirs-away",
      severity: "medium",
      title: `${away.length} heir${away.length > 1 ? "s live" : " lives"} away`,
      detail: "The app has not established what participation is required. Ask the revenue office how family living away can take part.",
      evidence: away.map((h) => `${h.name} (${h.relation})`),
      action: "Confirm the required participation and documents with the revenue office before arranging a notary or travel.",
    });
  }

  // 5. Old record
  const yr = lastYear(c.record.year.value);
  if (yr !== null && now.getFullYear() - yr >= 5) {
    out.push({
      id: "old-record",
      severity: "low",
      title: "The record copy is old",
      detail: `This copy is from ${c.record.year.value}. Offices usually want a recent certified copy.`,
      evidence: [`${labelFor(c.jurisdiction, "year")}: ${c.record.year.value}`],
      action: `Download the latest copy free from ${st.portal.name} or get a certified copy.`,
    });
  }

  // 6. Remarks present
  if (c.record.remarks.value.trim()) {
    out.push({
      id: "remarks",
      severity: "low",
      title: "Remarks column has an entry",
      detail: "Remarks can mention pending mutations, loans, stay orders or disputes.",
      evidence: [`Remarks: ${c.record.remarks.value}`],
      action: "Ask the patwari / tehsil office what the remark means before any sale or loan.",
    });
  }

  // 7. Unconfirmed, low-confidence fields
  const shaky = RECORD_KEYS.filter((k) => c.record[k].source === "extracted" && (c.record[k].confidence ?? 1) < 0.8);
  if (shaky.length) {
    out.push({
      id: "low-confidence",
      severity: "low",
      title: "Some scanned fields need your check",
      detail: "The scanner was unsure about these fields. Confirm or correct them.",
      evidence: shaky.map((k) => `${labelFor(c.jurisdiction, k)}: ${c.record[k].value}`),
      action: "Open Scan and confirm each highlighted field.",
    });
  }

  const order: Record<Severity, number> = { high: 0, medium: 1, low: 2 };
  return out.map((i) => ({ ...i, steps: stepsFor(i.id, c) })).sort((a, b) => order[a.severity] - order[b.severity]);
}
/** Short Hindi title and next action for each issue, for Hindi screens, read-aloud and the voice guide. */
export const ISSUE_HI: Record<string, { title: string; action: string }> = {
  "deceased-owner": { title: "मालिक का देहांत हो चुका है, पर रिकॉर्ड में अभी भी उन्हीं का नाम है", action: "मृत्यु प्रमाण पत्र और वारिसों के ब्योरे के साथ पटवारी / तहसील में विरासत इंतक़ाल के लिए आवेदन करें।" },
  "name-id-mismatch": { title: "पहचान पत्र और काग़ज़ में नाम की वर्तनी अलग है", action: "दोनों वर्तनी वाले दो पहचान पत्र और एक शपथ पत्र तैयार रखें।" },
  "name-owner-mismatch": { title: "आवेदक का नाम रिकॉर्ड में लिखे मालिक से मेल नहीं खाता", action: "मालिक से रिश्ता दिखाने वाले काग़ज़ साथ रखें।" },
  area: { title: "अलग-अलग काग़ज़ों में रकबा (क्षेत्रफल) अलग है", action: "पटवारी से ताज़ा जमाबंदी लेकर रकबा मिलाएँ।" },
  "heirs-away": { title: "कुछ वारिस गाँव से बाहर रहते हैं", action: "शामिल होने का तरीका और ज़रूरी काग़ज़ राजस्व कार्यालय से पूछें।" },
  "old-record": { title: "रिकॉर्ड की कॉपी पुरानी है", action: "ऑनलाइन या CSC से नई जमाबंदी निकलवाएँ।" },
  remarks: { title: "कैफ़ियत (remarks) कॉलम में कुछ लिखा है", action: "पटवारी से इस लिखावट का मतलब पूछें।" },
  "low-confidence": { title: "फ़ोटो से पढ़ी कुछ बातें पक्की नहीं हैं", action: "असली काग़ज़ से मिलाकर पुष्टि करें।" },
};
export const issueHi = (id: string) => ISSUE_HI[id.startsWith("area-") ? "area" : id];
