import { useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import type { DocStatus, Heir } from "@/lib/case/types";
import { cn } from "@/lib/utils";
import { useL } from "../ui";

type Draft = { name: string; relation: string; alive: boolean; away: boolean; docStatus: DocStatus };
const REL: { v: string; en: string; hi: string }[] = [
  { v: "Spouse", en: "Wife / husband", hi: "पत्नी / पति" },
  { v: "Son", en: "Son", hi: "बेटा" },
  { v: "Daughter", en: "Daughter", hi: "बेटी" },
  { v: "Mother", en: "Mother", hi: "माँ" },
  { v: "Father", en: "Father", hi: "पिता" },
  { v: "Grandson", en: "Grandson", hi: "पोता" },
  { v: "Granddaughter", en: "Granddaughter", hi: "पोती" },
  { v: "Brother", en: "Brother", hi: "भाई" },
  { v: "Sister", en: "Sister", hi: "बहन" },
  { v: "Other", en: "Someone else", hi: "कोई और" },
];

/** Adds one family member by asking one short question at a time, with big answer buttons. */
export function AddPersonWizard({ onAdd, onClose }: { onAdd: (h: Heir) => void; onClose: () => void }) {
  const L = useL();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Draft>({ name: "", relation: "", alive: true, away: false, docStatus: "missing" });
  const steps = d.alive ? 5 : 3;
  const next = (patch: Partial<Draft>, skipAway = false) => {
    const nd = { ...d, ...patch };
    setD(nd);
    const after = step + (skipAway ? 2 : 1);
    if (after >= 5 || (!nd.alive && step >= 2 && after >= 4)) finish(nd);
    else setStep(after);
  };
  const finish = (x: Draft) => {
    onAdd({ id: crypto.randomUUID(), name: x.name.trim(), relation: x.relation, alive: x.alive, away: x.alive && x.away, docStatus: x.docStatus, claimant: x.alive });
    onClose();
  };
  const choice = "flex min-h-16 items-center justify-center rounded-2xl border-2 border-border bg-background px-4 text-lg font-semibold transition hover:border-primary focus-visible:border-primary";
  const who = d.name.trim() || L("this person", "यह व्यक्ति");
  return (
    <div className="rounded-3xl border-2 border-primary bg-card p-5" data-testid="add-person">
      <div className="flex items-center justify-between gap-3">
        <button onClick={() => (step ? setStep(step - 1) : onClose())} className="inline-flex h-11 items-center gap-1 rounded-full border border-border px-4 text-sm font-semibold"><ArrowLeft className="h-4 w-4" /> {step ? L("Back", "पीछे") : L("Cancel", "रद्द करें")}</button>
        <p className="text-sm text-muted-foreground">{L(`Question ${Math.min(step + 1, steps)} of ${steps}`, `सवाल ${Math.min(step + 1, steps)} / ${steps}`)}</p>
      </div>
      {step === 0 && (
        <form className="mt-5" onSubmit={(e) => { e.preventDefault(); if (d.name.trim()) next({}); }}>
          <label className="block font-display text-2xl font-bold" htmlFor="ap-name">{L("What is their name?", "उनका नाम क्या है?")}</label>
          <input id="ap-name" autoFocus value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} maxLength={80} className="mt-4 h-14 w-full rounded-2xl border-2 border-input bg-background px-4 text-lg" />
          <button type="submit" disabled={!d.name.trim()} className="mt-4 h-14 w-full rounded-full bg-primary text-lg font-semibold text-primary-foreground disabled:opacity-50">{L("Next", "आगे")}</button>
        </form>
      )}
      {step === 1 && (
        <div className="mt-5">
          <p className="font-display text-2xl font-bold">{L(`How is ${who} related to the land owner?`, `${who} का ज़मीन मालिक से क्या रिश्ता है?`)}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {REL.map((r) => <button key={r.v} onClick={() => next({ relation: r.v })} className={cn(choice, d.relation === r.v && "border-primary")}>{L(r.en, r.hi)}</button>)}
          </div>
        </div>
      )}
      {step === 2 && (
        <div className="mt-5">
          <p className="font-display text-2xl font-bold">{L(`Is ${who} alive?`, `क्या ${who} जीवित हैं?`)}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => next({ alive: true })} className={choice}>{L("Yes", "हाँ")}</button>
            <button onClick={() => next({ alive: false }, true)} className={choice}>{L("No, passed away", "नहीं, देहांत हो गया")}</button>
          </div>
        </div>
      )}
      {step === 3 && (
        <div className="mt-5">
          <p className="font-display text-2xl font-bold">{L(`Does ${who} live in the village?`, `क्या ${who} गाँव में रहते हैं?`)}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => next({ away: false })} className={choice}>{L("Yes, in the village", "हाँ, गाँव में")}</button>
            <button onClick={() => next({ away: true })} className={choice}>{L("No, lives away", "नहीं, बाहर रहते हैं")}</button>
          </div>
        </div>
      )}
      {step === 4 && (
        <div className="mt-5">
          <p className="font-display text-2xl font-bold">{L(`Do you have an ID paper for ${who}?`, `क्या ${who} का पहचान पत्र आपके पास है?`)}</p>
          <p className="mt-1 text-muted-foreground">{L("Aadhaar, voter card or family ID. Do not type the number here.", "आधार, वोटर कार्ड या परिवार पहचान पत्र। नंबर यहाँ न लिखें।")}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => next({ docStatus: "have" })} className={choice}><Check className="mr-2 h-5 w-5" />{L("Yes", "हाँ")}</button>
            <button onClick={() => next({ docStatus: "missing" })} className={choice}>{L("Not yet", "अभी नहीं")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
