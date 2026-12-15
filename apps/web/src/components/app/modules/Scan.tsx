import { PdfPreview } from "./PdfPreview";
import { GuidedReview, keysForStep } from "./GuidedReview";
import { useEffect, useRef, useState } from "react";
import { Camera, Check, FileText, Loader2, ScanLine, Trash2, Upload, AlertTriangle } from "lucide-react";
import { ApiError, api } from "@/lib/api";
import { MAX_UPLOAD_BYTES, toScanResult, type Extraction, type ScanResult } from "@/lib/scan";
import { STATES, labelFor } from "@/lib/case/states";
import { useCase } from "@/lib/case/store";
import { RECORD_KEYS, type DocKind, type RecordKey } from "@/lib/case/types";
import { cn } from "@/lib/utils";
import { prepareImage } from "../scan-client";
import { AiConsentCard } from "../AiConsent";
import { DocumentRescue } from "../DocumentRescue";
import { Btn, Disclaimer, Panel, Pill, ProvBadge, useL } from "../ui";

export const KIND_LABEL: Record<DocKind, string> = {
  record_of_rights: "Record of rights",
  mutation: "Mutation",
  sale_deed: "Sale deed",
  death_certificate: "Death certificate",
  legal_heir: "Legal-heir / family list",
  identity: "Identity",
  income_certificate: "Income certificate",
  encumbrance: "Encumbrance search",
  construction_estimate: "Construction estimate",
  other: "Other",
};

type Pending = { name: string; mime: string; url: string; blob: Blob; extractionId?: string; result: ScanResult | null; error: string | null; busy: boolean; stage?: "uploading" | "reading"; dup?: { docId: string; at: string; confirmed: boolean }; waitFor?: { id: string; at: string } };

const sleep = (ms: number, signal: AbortSignal) => new Promise<void>((ok, no) => { const t = setTimeout(ok, ms); signal.addEventListener("abort", () => { clearTimeout(t); no(new DOMException("aborted", "AbortError")); }, { once: true }); });
/** A reading still marked 'processing' after this long was interrupted; the server lets a new reading start. */
const STUCK_MS = 5 * 60 * 1000;
class WaitTimeout extends ApiError { constructor(public doc: { id: string; at: string }, message: string) { super(409, "already_processing", message); } }

function isRecordKind(k: string) {
  return k === "record_of_rights";
}

function confTone(x: number) {
  return x >= 0.85 ? "good" : x >= 0.6 ? "medium" : "high";
}

export function ScanModule() {
  const { c, update, mode, caseId, ai, refreshDocs, reloadLand } = useCase();
  const L = useL();
  const st = STATES[c.jurisdiction];
  const [p, setP] = useState<Pending | null>(null);
  const [edits, setEdits] = useState<Partial<Record<RecordKey, string>>>({});
  const [accept, setAccept] = useState<RecordKey[]>([]);
  const [overwrite, setOverwrite] = useState<RecordKey[]>([]);
  const [saved, setSaved] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const [rescue, setRescue] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => { if (p?.url) URL.revokeObjectURL(p.url); }, [p?.url]);
  // the voice guide's "Take the photo" button: opens the camera on a phone, the file picker elsewhere (runs inside that click)
  useEffect(() => {
    const open = () => { if (!(mode === "account" && ai.granted === true)) return; (matchMedia("(max-width: 639px)").matches ? camRef : fileRef).current?.click(); };
    window.addEventListener("saathi:photo", open);
    return () => window.removeEventListener("saathi:photo", open);
  }, [mode, ai.granted]);

  const canScan = mode === "account" && ai.granted === true;
  const keys = RECORD_KEYS.filter((k) => !st.hidden.includes(k));
  const [reviewStep, setReviewStep] = useState(-1); // -1 = all fields; 0..3 = guided review

  const run = async (blob: Blob, name: string) => {
    if (!caseId || ai.granted !== true) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setSaved(null);
    setEdits({});
    const ready = await prepareImage(blob);
    const mime = ready.type === "image/jpg" ? "image/jpeg" : ready.type;
    const url = URL.createObjectURL(ready);
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(mime)) {
      setP({ name, mime, url, blob: ready, result: null, error: L("Please choose a JPG, PNG, WEBP photo or a PDF.", "कृपया JPG, PNG, WEBP फ़ोटो या PDF चुनें।"), busy: false });
      return;
    }
    if (ready.size > MAX_UPLOAD_BYTES) {
      setP({ name, mime, url, blob: ready, result: null, error: L("This file is over 10 MB. Try a smaller photo or fewer pages.", "फ़ाइल 10 MB से बड़ी है। छोटी फ़ोटो आज़माएँ।"), busy: false });
      return;
    }
    setP({ name, mime, url, blob: ready, result: null, error: null, busy: true, stage: "uploading" });
    try {
      // 1) store privately (ownership is checked on the server before anything is written)
      const form = new FormData();
      form.set("kind", "other");
      form.set("title", name.slice(0, 300));
      form.set("file", new File([ready], name, { type: mime }));
      const doc = await api<{ id: string; duplicate?: boolean; created_at?: string; status?: string }>("POST", `/api/cases/${caseId}/documents`, undefined, { form, signal: ctrl.signal });
      // 1b) the exact same file was added before: show that earlier reading, no new AI call (the person can still ask for one)
      if (doc.duplicate && (await fromEarlier({ id: doc.id, at: doc.created_at ?? "" }, url, ctrl.signal))) return;
      setP((x) => (x && x.url === url ? { ...x, stage: "reading" } : x));
      // 2) read it with the AI; the result is only a PROPOSAL
      const ex = await api<Extraction>("POST", `/api/cases/${caseId}/documents/${doc.id}/extract`, {}, { signal: ctrl.signal });
      show(ex, url);
    } catch (e) {
      failed(e, url);
    }
  };
  const failed = (e: unknown, url: string) => {
    if (e instanceof DOMException && e.name === "AbortError") return;
    void refreshDocs();
    const msg = e instanceof ApiError ? (e.code === "consent_required" ? L("Please agree to the AI notice first.", "पहले AI सहमति दें।") : e.message) : L("Could not read this document.", "दस्तावेज़ नहीं पढ़ सका।");
    // a same-file wait that ran out keeps the document it was waiting for, so "Try again" can resume without uploading again
    const waitFor = e instanceof WaitTimeout ? e.doc : undefined;
    setP((x) => (x && x.url === url ? { ...x, busy: false, error: msg, waitFor } : x));
  };
  /**
   * The same file is already in this case. Waits if it is still being read (another tab, or a moment ago), then shows the
   * latest good reading. Returns false when there is none (the first reading failed or never ran): read it normally.
   */
  const fromEarlier = async (doc: { id: string; at: string }, url: string, signal: AbortSignal): Promise<boolean> => {
    const latest = (completed = false) => api<Extraction>("GET", `/api/cases/${caseId}/documents/${doc.id}/extraction${completed ? "?completed=1" : ""}`, undefined, { signal }).catch((e) => { if (e instanceof DOMException && e.name === "AbortError") throw e; return null; });
    let last = await latest();
    if (last?.status === "processing" && Date.now() - new Date(last.created_at ?? 0).getTime() < STUCK_MS) {
      setP((x) => (x && x.url === url ? { ...x, stage: "reading" } : x));
      for (let i = 0; i < 45 && last?.status === "processing"; i++) { await sleep(2000, signal); last = await latest(); }
      if (last?.status === "processing") throw new WaitTimeout(doc, L("This same file is still being read. Wait a little, then press Try again.", "यही फ़ाइल अभी पढ़ी जा रही है। थोड़ा रुककर फिर से कोशिश करें दबाएँ।"));
    }
    // the latest good reading, even if a later attempt failed
    const prev = last?.status === "completed" ? last : await latest(true);
    if (!prev || prev.status !== "completed") return false;
    // "checked and saved" only when the person really confirmed values from THIS reading
    const confirmed = prev.fields.some((f) => f.kind === "record" && f.state === "confirmed");
    show(prev, url, { docId: doc.id, at: doc.at, confirmed });
    return true;
  };
  /** "Try again" after a same-file wait ran out: check the same document again (no new upload, no new AI call while it is still being read). */
  const retryWait = async () => {
    if (!p?.waitFor || !caseId || p.busy) return;
    abortRef.current?.abort();
    const ctrl = new AbortController(); abortRef.current = ctrl;
    const { url, waitFor } = p;
    setP((x) => (x ? { ...x, busy: true, stage: "reading", error: null, waitFor: undefined } : x));
    try {
      if (await fromEarlier(waitFor, url, ctrl.signal)) return;
      const ex = await api<Extraction>("POST", `/api/cases/${caseId}/documents/${waitFor.id}/extract`, {}, { signal: ctrl.signal });
      show(ex, url);
    } catch (e) {
      failed(e, url);
    }
  };

  const show = (ex: Extraction, url: string, dup?: Pending["dup"]) => {
    const result = toScanResult(ex);
    const found = keys.filter((k) => result.fields[k]?.value);
    // pre-select only confident, unlocked values; shaky ones need a deliberate tick
    setAccept(found.filter((k) => (result.fields[k]?.confidence ?? 0) >= 0.8 && c.record[k].source !== "confirmed" && c.record[k].source !== "self"));
    setOverwrite([]);
    void refreshDocs();
    setP((x) => (x && x.url === url ? { ...x, result, extractionId: ex.id, busy: false, dup } : x));
  };
  /** The person chose a fresh AI reading of a file they had added before. */
  const readAgain = async () => {
    if (!p?.dup || !caseId || p.busy) return; // busy: a second click does nothing (the server also refuses a second reading)
    const { url, result: before, extractionId: beforeId, dup } = p, docId = dup.docId;
    setP((x) => (x ? { ...x, busy: true, stage: "reading", error: null } : x));
    try {
      const ex = await api<Extraction>("POST", `/api/cases/${caseId}/documents/${docId}/extract`, {});
      show(ex, url);
    } catch (e) {
      // the earlier reading stays on screen (and in the case); only the new attempt failed
      const msg = e instanceof ApiError ? e.message : L("Could not read this document.", "दस्तावेज़ नहीं पढ़ सका।");
      setP((x) => (x && x.url === url ? { ...x, busy: false, result: before, extractionId: beforeId, dup, error: L(`The new reading did not work (${msg}). The earlier reading is still shown below.`, `नई पढ़ाई नहीं हो पाई (${msg})। पहले वाली पढ़ाई नीचे दिख रही है।`) } : x));
    }
  };

  const onFile = (f: File | undefined) => {
    if (f) void run(f, f.name);
  };
  const apply = async () => {
    if (!p?.result || !p.extractionId || !caseId) return;
    const r = p.result;
    try {
      const take = isRecordKind(r.kind) ? accept.filter((k) => !!(edits[k] ?? r.fields[k]?.value)) : [];
      const locked = (k: RecordKey) => c.record[k].source === "confirmed" || c.record[k].source === "self";
      const send = take.filter((k) => !locked(k) || overwrite.includes(k));
      const reject = keys.filter((k) => r.fields[k]?.value && !send.includes(k));
      await api("POST", `/api/cases/${caseId}/extractions/${p.extractionId}/confirm`, { accept: send.map((k) => ({ key: k, value: (edits[k] ?? r.fields[k]!.value ?? "").trim() })), reject });
      await Promise.all([reloadLand(), refreshDocs()]);
      setSaved(p.name);
      setP(null);
    } catch (e) {
      setP((x) => (x ? { ...x, error: e instanceof ApiError ? e.message : L("Could not save. Please try again.", "सहेज नहीं सका।") } : x));
    }
  };

  const cur = p ? (p.busy ? 2 : p.result ? 3 : 1) : saved ? 4 : 1; // which of the three steps the person is on
  const r = p?.result;
  const isRecord = !!r && isRecordKind(r.kind);
  const usableSelection = isRecord ? accept.filter(k => !!(edits[k] ?? r?.fields[k]?.value) && (!(c.record[k].source === "confirmed" || c.record[k].source === "self") || overwrite.includes(k))).length : 0;

  return (
    <div className="space-y-5">
      {st.status !== "researched" && (
        <div className="rounded-2xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm leading-relaxed">
          <strong>{L("State adapter in beta:", "राज्य मैपिंग बीटा में है:")}</strong>{" "}
          {L("the field names and mutation process shown here are a general starting point, not a verified state-specific workflow. Check the official state portal before relying on them.", "यहाँ दिखाए गए फ़ील्ड और नामांतरण प्रक्रिया सामान्य मार्गदर्शन हैं, राज्य-विशिष्ट सत्यापित प्रक्रिया नहीं। इन पर निर्भर होने से पहले आधिकारिक राज्य पोर्टल देखें।")}{" "}
          <a href={st.portal.url} target="_blank" rel="noreferrer" className="font-semibold underline">{L("Open official land-record directory", "आधिकारिक भूमि रिकॉर्ड निर्देशिका खोलें")}</a>
        </div>
      )}
      <section className="overflow-hidden rounded-[1.75rem] border border-border bg-card" data-testid="scan-hero">
        <div className="grid gap-6 p-5 md:p-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); if (canScan) onFile(e.dataTransfer.files[0]); }}
          >
            <h2 className="font-display text-3xl font-bold leading-tight md:text-4xl">{L(`Add your ${st.recordName}`, `अपना ${({ Jamabandi: "जमाबंदी", Khatauni: "खतौनी" } as Record<string, string>)[st.recordName] ?? "ज़मीन का रिकॉर्ड"} जोड़ें`)}</h2>
            <p className="mt-2 max-w-xl text-base text-muted-foreground">{L("Take a clear photo of the paper. The AI reads it, then you check every value before anything is saved.", "काग़ज़ की साफ़ फ़ोटो लें। AI उसे पढ़ेगा, फिर कुछ भी सेव होने से पहले आप हर जानकारी जाँचेंगे।")}</p>
            <ol className="mt-5 grid grid-cols-3 gap-2" aria-label={L("Steps", "कदम")}>
              {[L("Photo", "फ़ोटो"), L("AI reads", "AI पढ़े"), L("You check", "आप जाँचें")].map((label, i) => {
                const n = i + 1;
                return (
                  <li key={label} className={cn("flex items-center gap-1.5 rounded-2xl border px-2 py-2 text-xs font-semibold sm:gap-2 sm:px-3 sm:py-2.5 sm:text-sm", cur === n ? "border-primary bg-primary text-primary-foreground" : cur > n ? "border-primary/40 bg-secondary text-primary" : "border-border text-muted-foreground")} aria-current={cur === n ? "step" : undefined}>
                    <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs", cur === n ? "bg-primary-foreground text-primary" : "bg-background")}>{cur > n ? <Check className="h-3.5 w-3.5" /> : n}</span>{label}
                  </li>
                );
              })}
            </ol>
            {mode === "guest" ? (
              <div className="mt-6 rounded-2xl border border-primary/30 bg-secondary/60 p-4">
                <p className="font-semibold">{L("This is the sample family, so photos can’t be added here.", "यह नमूना परिवार है, इसलिए यहाँ फ़ोटो नहीं जोड़ सकते।")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{L("Sign in to read your own family’s papers. Your papers stay private to you.", "अपने परिवार के काग़ज़ पढ़ने के लिए साइन इन करें। आपके काग़ज़ सिर्फ़ आप देख सकते हैं।")}</p>
              </div>
            ) : mode === "account" && ai.granted === false ? (
              <div className="mt-6"><AiConsentCard purpose="scan" /></div>
            ) : null}
            <div className="mt-6 grid gap-2 sm:hidden" data-testid="scan-phone-actions" data-guide="scan-photo">
              <Btn disabled={!canScan} onClick={() => camRef.current?.click()} className="h-14 w-full text-base" >
                <Camera className="h-5 w-5" /> {L("Take a photo of the paper", "काग़ज़ की फ़ोटो लें")}
              </Btn>
              <Btn variant="outline" disabled={!canScan} onClick={() => fileRef.current?.click()} className="h-12 w-full">
                <Upload className="h-4 w-4" /> {L("Choose a file or PDF", "फ़ाइल या PDF चुनें")}
              </Btn>
            </div>
            <div className="mt-6 hidden flex-wrap gap-2 sm:flex" data-guide="scan-photo">
              <Btn disabled={!canScan} onClick={() => fileRef.current?.click()} className="h-12 px-6 text-base">
                <Upload className="h-4 w-4" /> {L("Choose photo or PDF", "फ़ोटो या PDF चुनें")}
              </Btn>
              <Btn variant="outline" disabled={!canScan} onClick={() => camRef.current?.click()} className="h-12 px-6 text-base">
                <Camera className="h-4 w-4" /> {L("Use the camera", "कैमरा से लें")}
              </Btn>
            </div>
            <button type="button" onClick={() => setRescue(true)} className="mt-3 text-sm font-semibold text-primary underline underline-offset-4">{L("Photo unclear? Check and fix it first", "फ़ोटो साफ़ नहीं? पहले जाँचें और सुधारें")}</button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
            <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
            {saved && (
              <p className="mt-4 flex items-center gap-2 rounded-xl bg-ok/15 px-3 py-2 text-sm font-semibold text-primary" role="status">
                <Check className="h-4 w-4" /> {L(`${saved} added to your case.`, `${saved} केस में जुड़ गया।`)}
              </p>
            )}
          </div>
          <figure className="hidden lg:block" aria-hidden>
            <div className="relative mx-auto aspect-[4/5] w-full max-w-[320px] rounded-[1.5rem] bg-[#173d2c] p-5 shadow-soft">
              <div className="absolute inset-5 rounded-xl border-2 border-dashed border-[#d5ee8e]/70" />
              <div className="relative h-full rounded-lg bg-[#fbf8ee] p-4">
                <div className="h-3 w-2/3 rounded bg-[#d9d2bd]" />
                <div className="mt-3 grid grid-cols-4 gap-1.5">{Array.from({ length: 24 }, (_, i) => <div key={i} className={cn("h-3 rounded-sm", i % 4 === 0 ? "bg-[#c9c1a8]" : "bg-[#e7e1cf]")} />)}</div>
                <div className="mt-4 h-3 w-1/2 rounded bg-[#d9d2bd]" />
                <div className="mt-2 h-3 w-3/4 rounded bg-[#e7e1cf]" />
              </div>
            </div>
            <ul className="mx-auto mt-4 grid max-w-[320px] grid-cols-3 gap-2 text-center text-xs font-semibold text-muted-foreground">
              <li className="rounded-xl bg-secondary/70 px-2 py-2">{L("Paper flat", "काग़ज़ सीधा")}</li>
              <li className="rounded-xl bg-secondary/70 px-2 py-2">{L("Daylight", "रोशनी में")}</li>
              <li className="rounded-xl bg-secondary/70 px-2 py-2">{L("Whole page", "पूरा पन्ना")}</li>
            </ul>
          </figure>
        </div>
        <p className="border-t border-border bg-secondary/40 px-5 py-3 text-sm text-muted-foreground md:px-8">{L("Access to uploaded files is checked against your account. Review extracted fields before adding them to your case; this does not independently verify them.", "अपलोड की गई फ़ाइल खोलने से पहले खाते की अनुमति जाँची जाती है। निकाली जानकारी केस में जोड़ने से पहले मूल काग़ज़ से मिलाएँ; यह स्वतंत्र सत्यापन नहीं है।")}</p>
      </section>

      {rescue && <DocumentRescue onClose={() => setRescue(false)} onUse={(b, n) => { if (canScan) void run(b, n); }} />}
      {p && (
        <Panel title={<>{L("Check what the AI read", "AI ने क्या पढ़ा, जाँचें")} · <span className="font-mono text-sm font-normal text-muted-foreground">{p.name}</span></>} icon={<ScanLine className="h-4 w-4" />} action={<button onClick={() => { abortRef.current?.abort(); setP(null); }} className="text-sm text-muted-foreground hover:text-foreground">{L("Cancel", "रद्द करें")}</button>}>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="overflow-hidden rounded-2xl border border-border bg-muted">
              {p.mime === "application/pdf" ? (
                <PdfPreview blob={p.blob} name={p.name} labels={{ loading: L("Loading preview…", "प्रीव्यू लोड हो रहा है…"), failed: L("Could not draw this PDF here.", "यह PDF यहाँ नहीं दिखाया जा सका।"), open: L("Open it in a new tab", "नए टैब में खोलें"), page: (n, t) => L(`Page ${n} of ${t}`, `पृष्ठ ${n} / ${t}`) }} />
              ) : (
                <img src={p.url} alt={p.name} className="max-h-[560px] w-full object-contain" />
              )}
            </div>

            <div className="min-w-0">
              {p.busy && (
                <div className="grid h-full min-h-60 place-items-center text-center">
                  <div>
                    <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
                    <p className="mt-3 font-semibold">{p.stage === "uploading" ? L("Saving it privately…", "सुरक्षित रख रहे हैं…") : L("Reading the document…", "दस्तावेज़ पढ़ रहे हैं…")}</p>
                    <p className="text-sm text-muted-foreground">{L("Usually 5–15 seconds.", "आमतौर पर 5–15 सेकंड।")}</p>
                  </div>
                </div>
              )}
              {p.error && (
                <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
                  <p className="font-semibold text-destructive">{p.error}</p>
                  {p.waitFor ? (
                    <button type="button" onClick={() => void retryWait()} data-testid="scan-retry-wait" className="mt-3 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{L("Try again", "फिर से कोशिश करें")}</button>
                  ) : (
                    <p className="mt-1 text-muted-foreground">{L("You can still type the fields in the record table below.", "आप नीचे तालिका में खुद भर सकते हैं।")}</p>
                  )}
                </div>
              )}
              {r && (
                <div className="space-y-4">
                  {p.dup && (
                    <div className="rounded-2xl border border-primary/30 bg-secondary px-4 py-3 text-sm" data-testid="scan-same-file">
                      <p className="font-semibold">
                        {L("You added this same file before", "आप यही फ़ाइल पहले जोड़ चुके हैं")}
                        {p.dup.at ? ` (${new Date(p.dup.at).toLocaleDateString(L("en-IN", "hi-IN"), { day: "numeric", month: "short", year: "numeric" })})` : ""}.
                      </p>
                      <p className="mt-1 text-muted-foreground">
                        {p.dup.confirmed
                          ? L("Below is what was read then, and you already checked and saved it. No new AI reading was done.", "नीचे वही है जो तब पढ़ा गया था, और आप इसे जाँचकर सेव कर चुके हैं। AI ने दोबारा नहीं पढ़ा।")
                          : L("Below is what was read then. No new AI reading was done. Please check it before saving.", "नीचे वही है जो तब पढ़ा गया था। AI ने दोबारा नहीं पढ़ा। सेव करने से पहले जाँच लें।")}
                      </p>
                      <button type="button" onClick={() => void readAgain()} disabled={p.busy} className="mt-2 font-semibold text-primary underline disabled:opacity-50">{L("Read it again with AI", "AI से दोबारा पढ़वाएँ")}</button>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill tone="good">{KIND_LABEL[r.kind]}</Pill>
                    {r.language && <Pill>{r.language}</Pill>}
                    {r.synthetic && <Pill tone="medium">{L("Sample — not official", "नमूना — सरकारी नहीं")}</Pill>}
                  </div>
                  <p className="text-sm">{r.summary}</p>
                  <p className="text-xs text-muted-foreground" data-testid="extraction-limits">{L("AI readings can omit or misread text. Model confidence is not measured accuracy. Your confirmation records your review; it does not verify the document or legal rights.", "AI जानकारी छोड़ सकता है या गलत पढ़ सकता है। मॉडल का भरोसा मापी गई सटीकता नहीं है। आपकी पुष्टि आपकी समीक्षा दर्ज करती है; इससे दस्तावेज़ या कानूनी अधिकार सत्यापित नहीं होते।")}</p>
                  {!r.quality.readable || r.quality.note ? (
                    <p className="flex gap-2 rounded-xl bg-warn/15 px-3 py-2 text-sm"><AlertTriangle className="h-4 w-4 shrink-0" /> {r.quality.note || L("Hard to read — retake the photo.", "पढ़ना मुश्किल — फिर से फ़ोटो लें।")}</p>
                  ) : null}

                  {isRecord ? (
                    <div className="overflow-hidden rounded-2xl border border-border">
                      <div className="grid grid-cols-[auto_1fr_auto] gap-x-3 border-b border-border bg-muted px-3 py-2 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                        <span>{L("Use", "लें")}</span><span>{L("Field · AI reading (check against paper)", "फ़ील्ड · AI पठन")}</span><span>{L("Model confidence", "मॉडल का भरोसा")}</span>
                      </div>
                      <ul className="divide-y divide-border">
                        {keys.map((k) => {
                          const f = r.fields[k];
                          if (!f?.value) return null;
                          const cur = c.record[k];
                          const locked = cur.source === "confirmed" || cur.source === "self";
                          const on = accept.includes(k);
                          return (
                            <li key={k} className="grid grid-cols-[auto_1fr_auto] items-start gap-x-3 px-3 py-2.5">
                              <input type="checkbox" checked={on} onChange={() => setAccept((a) => (on ? a.filter((x) => x !== k) : [...a, k]))} className="mt-3 h-4 w-4 accent-primary" aria-label={`Use ${labelFor(c.jurisdiction, k)}`} />
                              <div className="min-w-0">
                                <p className="text-xs text-muted-foreground">{labelFor(c.jurisdiction, k)}</p>
                                <input value={edits[k] ?? f.value} onChange={(e) => setEdits((x) => ({ ...x, [k]: e.target.value }))} className="mt-0.5 h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus:border-primary" />
                                {cur.value && cur.value !== f.value && (
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    {L("In your case:", "आपके केस में:")} <span className="text-foreground">{cur.value}</span> <ProvBadge p={cur.source} confidence={cur.confidence} />
                                    {locked && on && (
                                      <label className="ml-2 inline-flex items-center gap-1">
                                        <input type="checkbox" checked={overwrite.includes(k)} onChange={(e) => setOverwrite((o) => (e.target.checked ? [...o, k] : o.filter((x) => x !== k)))} className="accent-primary" /> {L("replace it", "बदलें")}
                                      </label>
                                    )}
                                  </p>
                                )}
                              </div>
                              <Pill tone={confTone(f.confidence)} className="mt-2.5">{Math.round(f.confidence * 100)}%</Pill>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : (
                    <dl className="divide-y divide-border rounded-2xl border border-border">
                      {Object.entries(r.facts).map(([k, v]) => (
                        <div key={k} className="grid grid-cols-[120px_1fr] gap-3 px-3 py-2 text-sm">
                          <dt className="capitalize text-muted-foreground">{k.replace(/_/g, " ")}</dt>
                          <dd className="min-w-0 break-words">{v}</dd>
                        </div>
                      ))}
                      {!Object.keys(r.facts).length && <p className="p-3 text-sm text-muted-foreground">{L("No key facts found.", "कोई मुख्य जानकारी नहीं मिली।")}</p>}
                    </dl>
                  )}
                  <div className="flex flex-wrap items-center gap-3">
                    <Btn onClick={() => void apply()} disabled={isRecord && usableSelection === 0}><Check className="h-4 w-4" /> {isRecord ? L(`Add ${usableSelection} fields to my case`, `${usableSelection} फ़ील्ड केस में जोड़ें`) : L("Add document to my case", "दस्तावेज़ केस में जोड़ें")}</Btn>
                    {isRecord && usableSelection === 0 && <p className="text-sm text-muted-foreground" role="status">{L("No new fields selected. Your saved record stays unchanged.", "कोई नया फ़ील्ड नहीं चुना गया। आपका सहेजा रिकॉर्ड नहीं बदलेगा।")}</p>}
                    <span className="text-xs text-muted-foreground">{L("Fields you typed or confirmed are kept unless you tick “replace it”.", "आपके भरे या पुष्ट फ़ील्ड नहीं बदलेंगे।")}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Panel>
      )}

      <Panel title={L(`${st.recordName} in your case`, `आपके केस में ${st.recordName}`)} action={<span className="hidden text-xs text-muted-foreground sm:block">{L("Edit any value · confirm what the AI read", "कोई भी मान बदलें · AI वाले पुष्ट करें")}</span>}>
        <GuidedReview step={reviewStep} setStep={setReviewStep} L={L} />
        <div className="grid gap-3 md:grid-cols-2">
          {keysForStep(reviewStep, keys).map((k) => {
            const f = c.record[k];
            const shaky = f.source === "extracted" && (f.confidence ?? 1) < 0.8;
            return (
              <div key={k} className={cn("rounded-2xl border bg-background p-3", shaky ? "border-warn" : "border-border")}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{labelFor(c.jurisdiction, k)}</span>
                  <ProvBadge p={f.source} confidence={f.confidence} />
                </div>
                <div className="mt-1.5 flex gap-2">
                  <input value={f.value} onChange={(e) => update((d) => ({ ...d, record: { ...d.record, [k]: { value: e.target.value, source: e.target.value ? "self" : "empty" } } }))} aria-label={labelFor(c.jurisdiction, k)} className="h-10 w-full min-w-0 rounded-lg border border-input bg-card px-2.5 text-sm outline-none focus:border-primary" />
                  {f.source === "extracted" && (
                    <button onClick={() => update((d) => ({ ...d, record: { ...d.record, [k]: { value: f.value, source: "confirmed" } } }))} className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">
                      <Check className="h-3.5 w-3.5" /> {L("Confirm", "पुष्टि")}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel title={`${L("Documents", "दस्तावेज़")} (${c.docs.length})`} icon={<FileText className="h-4 w-4" />}>
        {c.docs.length === 0 ? (
          <p className="text-sm text-muted-foreground">{L("No documents yet.", "अभी कोई दस्तावेज़ नहीं।")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {c.docs.map((d) => (
              <li key={d.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium">{d.name} <Pill>{KIND_LABEL[d.kind]}</Pill>{d.synthetic && <Pill tone="medium">sample</Pill>}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{d.summary}</p>
                </div>
                {caseId && mode === "account" && <a href={`/api/cases/${caseId}/documents/${d.id}/file`} className="rounded-full px-3 py-2 text-xs font-semibold text-primary hover:bg-muted">{L("Download", "डाउनलोड")}</a>}
                <button onClick={() => update((x) => ({ ...x, docs: x.docs.filter((y) => y.id !== d.id) }))} aria-label={`Remove ${d.name}`} className="rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Disclaimer>{L("The AI only reads what is written. It never decides who owns the land. Always check each value against the paper.", "AI केवल लिखा हुआ पढ़ता है, मालिकाना तय नहीं करता। हर मान काग़ज़ से मिलाएँ।")}</Disclaimer>
    </div>
  );
}