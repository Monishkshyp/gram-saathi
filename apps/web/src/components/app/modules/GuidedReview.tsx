import { ChevronLeft, ChevronRight } from "lucide-react";
import type { RecordKey } from "@/lib/case/types";

/** Step grouping ported from the live site's guided record review (legacy/wix-live/guided-record.js). */
export const REVIEW_STEPS: { id: string; en: string; hi: string; descEn: string; descHi: string; keys: RecordKey[] }[] = [
  { id: "location", en: "Where is this land?", hi: "यह ज़मीन कहाँ है?", descEn: "Match the village, tehsil and district exactly as printed on the paper.", descHi: "गाँव, तहसील और जिला काग़ज़ में छपे अनुसार ही मिलाएँ।", keys: ["village", "tehsil", "district"] },
  { id: "numbers", en: "Identify the record", hi: "रिकॉर्ड की पहचान", descEn: "Check every digit, slash and letter of these numbers carefully.", descHi: "इन नंबरों का हर अंक, स्लैश और अक्षर ध्यान से जाँचें।", keys: ["year", "khewat", "khatauni", "khasra"] },
  { id: "ownership", en: "Land and people", hi: "ज़मीन और लोग", descEn: "Check the area, unit, recorded names and shares. Do not guess a missing name or share.", descHi: "क्षेत्रफल, इकाई, दर्ज नाम और हिस्से जाँचें। छूटा नाम या हिस्सा अंदाज़े से न भरें।", keys: ["area", "unit", "owner", "share", "landUse"] },
  { id: "remarks", en: "Anything written in the notes?", hi: "टिप्पणी में कुछ लिखा है?", descEn: "Read the remarks exactly as shown. A pending mutation is something to check, not a final decision.", descHi: "टिप्पणी जैसी लिखी है वैसी ही पढ़ें। लंबित इंतकाल जाँचने की बात है, अंतिम फैसला नहीं।", keys: ["remarks"] },
];

/** Keys to show for a step index; -1 means all fields. Unknown keys are never dropped: they fall into the ownership step. */
export function keysForStep(step: number, keys: RecordKey[]): RecordKey[] {
  if (step < 0) return keys;
  const known = new Set(REVIEW_STEPS.flatMap((s) => s.keys));
  const s = REVIEW_STEPS[step]!;
  return keys.filter((k) => (s.keys as string[]).includes(k) || (s.id === "ownership" && !known.has(k)));
}

export function GuidedReview({ step, setStep, L }: { step: number; setStep: (n: number) => void; L: (en: string, hi: string) => string }) {
  const s = step >= 0 ? REVIEW_STEPS[step]! : null;
  return (
    <div className="mb-4 rounded-2xl border border-border bg-muted p-4" data-testid="guided-review">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{s ? L(`Step ${step + 1} of ${REVIEW_STEPS.length}`, `चरण ${step + 1} / ${REVIEW_STEPS.length}`) : L("All fields", "सभी फ़ील्ड")}</p>
        <button type="button" onClick={() => setStep(s ? -1 : 0)} className="text-xs underline">{s ? L("Show all fields", "सभी फ़ील्ड दिखाएँ") : L("Guided review", "चरण-दर-चरण जाँच")}</button>
      </div>
      {s && (
        <>
          <ol className="mt-3 flex gap-1.5" aria-label={L("Review steps", "जाँच के चरण")}>
            {REVIEW_STEPS.map((x, i) => (
              <li key={x.id} className="flex-1"><button type="button" onClick={() => setStep(i)} aria-current={i === step ? "step" : undefined} aria-label={L(x.en, x.hi)} className={`h-2 w-full rounded-full ${i <= step ? "bg-primary" : "bg-border"}`} /></li>
            ))}
          </ol>
          <h3 className="mt-3 font-display text-lg font-bold">{L(s.en, s.hi)}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{L(s.descEn, s.descHi)}</p>
          <div className="mt-3 flex justify-between gap-2">
            <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)} className="inline-flex h-10 items-center gap-1 rounded-full border border-border px-4 text-sm disabled:opacity-40"><ChevronLeft className="h-4 w-4" />{L("Back", "पीछे")}</button>
            <button type="button" disabled={step === REVIEW_STEPS.length - 1} onClick={() => setStep(step + 1)} className="inline-flex h-10 items-center gap-1 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-40">{L("Next", "आगे")}<ChevronRight className="h-4 w-4" /></button>
          </div>
        </>
      )}
    </div>
  );
}
