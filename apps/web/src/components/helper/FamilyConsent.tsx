import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useCase } from "@/lib/case/store";
import { SpeakButton } from "@/components/app/ui";

export type Consent = { id: string; given_by_name: string; given_by_relation: string; method: "spoken" | "signed" | "thumbprint"; language: string; notice_version: string; created_at: string; withdrawn_at: string | null };

/** What the helper reads out to the family. Keep in step with FAMILY_NOTICE_VERSION on the server. */
export const FAMILY_NOTICE = {
  en: "I am helping you with your land papers using Gram Saathi. With your permission I will photograph your papers and store them in your family's case. An AI service will read them to find the details; we must compare the reading with the original together, and our confirmation does not establish legal validity. The case is accessed through my helper account. Gram Saathi and its service providers process the information to provide this service. You can ask me to stop and delete it at any time. Gram Saathi gives guidance, not legal decisions. Do you agree?",
  hi: "मैं ग्राम साथी की मदद से आपके ज़मीन के काग़ज़ों में मदद कर रहा/रही हूँ। आपकी अनुमति से मैं आपके काग़ज़ों की फ़ोटो लेकर आपके परिवार के केस में रखूँगा/रखूँगी। एक AI सेवा उन्हें पढ़कर जानकारी निकालेगी; हम पढ़ी गई जानकारी मूल काग़ज़ से साथ में मिलाएँगे; हमारी पुष्टि से कानूनी वैधता तय नहीं होती। यह केस मेरे सहायता खाते से खोला जाता है। सेवा देने के लिए ग्राम साथी और उसके सेवा प्रदाता जानकारी संसाधित करते हैं। आप कभी भी रोकने और मिटाने को कह सकते हैं। ग्राम साथी सलाह देता है, क़ानूनी फ़ैसले नहीं। क्या आप सहमत हैं?",
};

export function FamilyConsentForm({ caseId, familyName, noticeVersion, onSaved, onCancel }: { caseId: string; familyName: string; noticeVersion: string; onSaved: () => void | Promise<void>; onCancel: () => void }) {
  const { lang } = useCase();
  const hi = lang === "hi";
  const [who, setWho] = useState("");
  const [rel, setRel] = useState("");
  const [method, setMethod] = useState<Consent["method"]>("spoken");
  const [readOut, setReadOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const notice = hi ? FAMILY_NOTICE.hi : FAMILY_NOTICE.en;
  const save = async () => {
    setBusy(true); setErr("");
    try {
      await api("POST", `/api/cases/${caseId}/family-consent`, { givenByName: who.trim(), relation: rel.trim(), method, language: hi ? "hi" : "en", noticeVersion });
      await onSaved();
    } catch (e) { setErr(e instanceof ApiError ? e.message : "Could not save consent."); } finally { setBusy(false); }
  };
  return (
    <div className="rounded-3xl border border-border bg-background p-5" data-testid="family-consent">
      <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5" />{hi ? `${familyName || "परिवार"} की सहमति` : `Consent from ${familyName || "the family"}`}</p>
      <p className="mt-1 text-sm text-muted-foreground">{hi ? "यह संदेश परिवार को पढ़कर सुनाएँ। उनकी अनुमति के बिना काग़ज़ नहीं जोड़े जा सकते।" : "Read this to the family in their language. Their papers can't be added until they agree."}</p>
      <blockquote className="mt-3 rounded-2xl bg-secondary/60 p-4 text-[15px] leading-relaxed">{notice}</blockquote>
      <SpeakButton text={notice} className="mt-2" />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">{hi ? "किसने सहमति दी" : "Who agreed"}<input value={who} onChange={(e) => setWho(e.target.value)} maxLength={200} className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3" /></label>
        <label className="text-sm font-medium">{hi ? "रिश्ता (वैकल्पिक)" : "Relation (optional)"}<input value={rel} onChange={(e) => setRel(e.target.value)} maxLength={100} placeholder={hi ? "जैसे: मालिक की पत्नी" : "e.g. wife of the owner"} className="mt-1 h-11 w-full rounded-xl border border-input bg-card px-3" /></label>
      </div>
      <fieldset className="mt-4">
        <legend className="text-sm font-medium">{hi ? "सहमति कैसे दी" : "How they agreed"}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {([["spoken", hi ? "बोलकर" : "Spoken"], ["signed", hi ? "हस्ताक्षर" : "Signed"], ["thumbprint", hi ? "अंगूठा" : "Thumbprint"]] as const).map(([v, l]) => (
            <label key={v} className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-semibold ${method === v ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
              <input type="radio" name="method" value={v} checked={method === v} onChange={() => setMethod(v)} className="sr-only" />{l}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" checked={readOut} onChange={(e) => setReadOut(e.target.checked)} className="mt-1 h-4 w-4" />{hi ? "मैंने यह संदेश परिवार को उनकी भाषा में पढ़कर सुनाया और उन्होंने सहमति दी।" : "I read this notice to the family in their language and they agreed."}</label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button disabled={!who.trim() || !readOut || busy} onClick={() => void save()} className="h-11 rounded-full bg-primary px-5 font-semibold text-primary-foreground disabled:opacity-50">{busy ? (hi ? "सेव हो रहा है…" : "Saving…") : hi ? "सहमति दर्ज करें" : "Record consent"}</button>
        <button onClick={onCancel} className="h-11 rounded-full border border-border px-5">{hi ? "बाद में" : "Later"}</button>
      </div>
      {err && <p role="alert" className="mt-3 text-sm text-destructive">{err}</p>}
    </div>
  );
}
