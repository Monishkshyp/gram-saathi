import { useMemo, useRef, useState } from "react";
import { Camera, Loader2, Plus, Trash2 } from "lucide-react";
import { caseChain, emptyProof, mutationFromScan, proofGaps, runProof, type CaseMutation, type CaseProof, type MutationScanLike } from "@gram-saathi/domain";
import { ApiError, api } from "@/lib/api";
import { MAX_UPLOAD_BYTES } from "@/lib/scan";
import { prepareImage } from "@/components/app/scan-client";
import { AiConsentCard } from "@/components/app/AiConsent";
import { useCase } from "@/lib/case/store";
import { AppLink } from "@/components/nav";
import { SpeakButton } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { OUTCOME, ProofSteps } from "./ProofCheck";

const REL_HI: Record<string, string> = { Spouse: "पति/पत्नी", Son: "बेटा", Daughter: "बेटी", Mother: "माँ", Father: "पिता", Grandson: "पोता", Granddaughter: "पोती", Brother: "भाई", Sister: "बहन", Other: "अन्य" };
const lowCls = (m: CaseMutation, key: string) => (m.fromPhoto && !m.checked && m.fromPhoto.low.includes(key) ? "border-amber-500 bg-amber-50 ring-2 ring-amber-300" : "");
const input = "h-12 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-base outline-none focus:border-primary";

/** Record check on the family's own case: three questions, the mutations typed from the papers, and the result. */
export function CaseCheck() {
  const { c, update, lang, mode, caseId, ai, refreshDocs } = useCase();
  const hi = lang === "hi";
  const L = (en: string, h: string) => (hi ? h : en);
  const p: CaseProof = c.proof ?? emptyProof();
  const setP = (fn: (p: CaseProof) => CaseProof) => update((d) => ({ ...d, proof: fn(d.proof ?? emptyProof()) }));
  const setM = (id: string, patch: Partial<CaseMutation>) => setP((x) => ({ ...x, mutations: x.mutations.map((m) => (m.id === id ? { ...m, ...patch, checked: patch.checked ?? false } : m)) }));
  const gaps = proofGaps(c);
  const chain = useMemo(() => caseChain(c), [c]);
  const res = useMemo(() => runProof(chain), [chain]);
  const o = OUTCOME[res.outcome];
  const ready = !gaps.includes("deceased") && !gaps.includes("owner_share") && !gaps.includes("family");

  const fileRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState<"" | "uploading" | "reading">("");
  const [readMsg, setReadMsg] = useState<string>("");
  const canRead = mode === "account" && !!caseId && ai.granted === true;
  const readPhoto = async (file: File) => {
    setReadMsg("");
    const ready = await prepareImage(file);
    const mime = ready.type === "image/jpg" ? "image/jpeg" : ready.type;
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(mime)) return setReadMsg(L("Please choose a JPG, PNG, WEBP photo or a PDF.", "कृपया JPG, PNG, WEBP फ़ोटो या PDF चुनें।"));
    if (ready.size > MAX_UPLOAD_BYTES) return setReadMsg(L("This file is over 10 MB.", "फ़ाइल 10 MB से बड़ी है।"));
    try {
      setReading("uploading");
      const form = new FormData();
      form.set("kind", "mutation"); form.set("title", (file.name || "mutation").slice(0, 300)); form.set("file", new File([ready], file.name || "mutation.jpg", { type: mime }));
      const doc = await api<{ id: string }>("POST", `/api/cases/${caseId}/documents`, undefined, { form });
      setReading("reading");
      const r = await api<{ extractionId: string; mutation: MutationScanLike }>("POST", `/api/cases/${caseId}/documents/${doc.id}/extract-mutation`, {});
      void refreshDocs();
      const res = mutationFromScan(r.mutation, c.heirs, r.extractionId, crypto.randomUUID());
      if (!res.ok) {
        setReadMsg(res.reason === "not_mutation" ? L("This page doesn't look like a mutation (intkal). Nothing was filled in.", "यह पन्ना नामांतरण (इंतक़ाल) जैसा नहीं लगता। कुछ नहीं भरा गया।")
          : res.reason === "unreadable" ? L("The photo couldn't be read clearly. Try a sharper photo in good light, or type it in.", "फ़ोटो साफ़ नहीं पढ़ी गई। रोशनी में साफ़ फ़ोटो लें, या हाथ से भरें।")
          : L(`This is a “${res.kind}” mutation, which the form can't hold yet. Please ask an expert.`, `यह “${res.kind}” नामांतरण है, जो यह फ़ॉर्म अभी नहीं भर सकता। विशेषज्ञ से पूछें।`));
        return;
      }
      setP((x) => ({ ...x, mutations: [...x.mutations, res.draft] }));
    } catch (e) {
      setReadMsg(e instanceof ApiError && e.code === "consent_required" ? L("Please agree to the AI notice first.", "पहले AI वाली सूचना पर सहमति दें।") : e instanceof ApiError ? e.message : L("The photo couldn't be read right now. You can type it in.", "अभी फ़ोटो नहीं पढ़ी जा सकी। हाथ से भर सकते हैं।"));
    } finally { setReading(""); }
  };

  const addMutation = () => setP((x) => ({ ...x, mutations: [...x.mutations, {
    id: crypto.randomUUID(), kind: x.mutations.length ? "sale" : "inheritance", mutationNo: "", eventDate: x.mutations.length ? "" : c.deathDate, entryDate: "",
    shares: Object.fromEntries(c.heirs.map((h) => [h.id, ""])), fromId: "", toName: "", share: "", checked: false,
  }] }));

  if (!ready) {
    return (
      <section className="mt-6 rounded-[1.75rem] border border-border bg-card p-5 md:p-7" data-testid="case-check-gaps">
        <h2 className="font-display text-2xl font-bold">{L("First, a few details", "पहले कुछ जानकारी चाहिए")}</h2>
        <ul className="mt-4 space-y-3 text-base">
          {gaps.includes("deceased") && <Gap text={L("Whose death is the mutation about? Add the owner who died.", "नामांतरण किसकी मृत्यु का है? जिन मालिक की मृत्यु हुई, उनका नाम जोड़ें।")} to="family" label={L("Open Family", "परिवार खोलें")} />}
          {gaps.includes("owner_share") && <Gap text={L("The owner's share in the khewat (like “Ram Singh — 1/2”) from the Jamabandi.", "जमाबंदी से खेवट में मालिक का हिस्सा (जैसे “राम सिंह — 1/2”)।")} to="scan" label={L("Open Scan", "स्कैन खोलें")} />}
          {gaps.includes("family") && <Gap text={L("The family: wife, sons, daughters, mother — alive or not.", "परिवार: पत्नी, बेटे, बेटियाँ, माँ — जीवित हैं या नहीं।")} to="family" label={L("Open Family", "परिवार खोलें")} />}
        </ul>
      </section>
    );
  }

  const Choice = <K extends "deceasedSex" | "religion" | "will" | "property">({ k, q, opts }: { k: K; q: string; opts: [NonNullable<CaseProof[K]>, string][] }) => (
    <fieldset className="rounded-2xl bg-secondary/50 p-4">
      <legend className="sr-only">{q}</legend>
      <p className="text-base font-semibold">{q}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {opts.map(([v, label]) => (
          <button key={String(v)} type="button" aria-pressed={p[k] === v} onClick={() => setP((x) => ({ ...x, [k]: v }))} data-testid={`q-${k}-${v}`}
            className={cn("h-12 rounded-full border px-5 text-base font-semibold", p[k] === v ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary")}>{label}</button>
        ))}
      </div>
    </fieldset>
  );

  return (
    <div className="mt-6 space-y-6" data-testid="case-check">
      <section className="rounded-[1.75rem] border border-border bg-card p-5 md:p-7">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{L("Step 1 · four questions", "क़दम 1 · चार सवाल")}</p>
        <h2 className="mt-1 font-display text-2xl font-bold">{L(`About ${c.deceasedName}`, `${c.deceasedName} के बारे में`)}</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Choice k="deceasedSex" q={L("Man or woman?", "पुरुष या महिला?")} opts={[["male", L("Man", "पुरुष")], ["female", L("Woman", "महिला")]]} />
          <Choice k="religion" q={L("Hindu, Sikh, Jain or Buddhist?", "हिंदू, सिख, जैन या बौद्ध?")} opts={[["hindu", L("Yes", "हाँ")], ["other", L("No", "नहीं")]]} />
          <Choice k="will" q={L("Did they leave a will?", "क्या वसीयत थी?")} opts={[["no", L("No will", "नहीं")], ["yes", L("Yes, a will", "हाँ, थी")]]} />
          <Choice k="property" q={L("Was this land bought or got by them, or is it ancestral family land?", "यह ज़मीन उन्होंने ख़ुद ख़रीदी/पाई थी, या पुश्तैनी (संयुक्त परिवार की) है?")} opts={[["self", L("Their own", "ख़ुद की")], ["ancestral", L("Ancestral", "पुश्तैनी")], ["unknown", L("Don't know", "पता नहीं")]]} />
        </div>
      </section>

      <section className="rounded-[1.75rem] border border-border bg-card p-5 md:p-7">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{L("Step 2 · copy the mutations from the paper", "क़दम 2 · काग़ज़ से नामांतरण भरें")}</p>
        <h2 className="mt-1 font-display text-2xl font-bold">{L("Mutations (intkal)", "नामांतरण (इंतक़ाल)")}</h2>
        <p className="mt-1 text-base text-muted-foreground">{L("Fill each one exactly as the paper says, even if it looks wrong. That is how the check finds mistakes.", "हर एक वैसा ही भरें जैसा काग़ज़ में लिखा है, चाहे ग़लत लगे। इसी से जाँच ग़लती पकड़ती है।")}</p>
        <div className="mt-5 space-y-4">
          {p.mutations.map((m, i) => (
            <div key={m.id} className="rounded-2xl border border-border p-4" data-testid="mutation-form">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2" role="group" aria-label={L("Type", "प्रकार")}>
                  {([["inheritance", L("Inheritance", "विरासत")], ["sale", L("Sale", "बिक्री")], ["gift", L("Gift", "दान")]] as const).map(([k, label]) => (
                    <button key={k} type="button" aria-pressed={m.kind === k} onClick={() => setM(m.id, { kind: k })}
                      className={cn("h-10 rounded-full border px-4 text-sm font-semibold", m.kind === k ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary")}>{label}</button>
                  ))}
                </div>
                <button type="button" onClick={() => setP((x) => ({ ...x, mutations: x.mutations.filter((y) => y.id !== m.id) }))} aria-label={L(`Remove mutation ${i + 1}`, `नामांतरण ${i + 1} हटाएँ`)} className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
              </div>
              {m.fromPhoto && (
                <div className={cn("mt-3 rounded-xl border px-3 py-2 text-sm", m.checked ? "border-border bg-secondary/40" : "border-amber-400 bg-amber-50 text-amber-950")} data-testid="photo-banner">
                  <p className="font-semibold">{L("Read from a photo by AI. Compare every value with the paper before you tick.", "यह AI ने फ़ोटो से पढ़ा है। टिक करने से पहले हर जानकारी काग़ज़ से मिलाएँ।")}</p>
                  {m.fromPhoto.low.length > 0 && !m.checked && <p className="mt-1">{L("Boxes in yellow were unclear or missing: check them carefully.", "पीले डिब्बे साफ़ नहीं पढ़े गए या खाली हैं: इन्हें ध्यान से जाँचें।")}</p>}
                  {m.fromPhoto.handwritten && <p className="mt-1">{L("The page looks handwritten: reading handwriting is less reliable.", "पन्ना हाथ से लिखा लगता है: हाथ की लिखावट पढ़ना कम भरोसेमंद है।")}</p>}
                  {m.fromPhoto.unmatched.length > 0 && <p className="mt-1" data-testid="photo-unmatched">{L("Not in your family list: ", "आपकी परिवार सूची में नहीं: ")}{m.fromPhoto.unmatched.map((u) => `${u.name}${u.share ? ` (${u.share})` : ""}`).join(", ")}. {L("Add them on the Family screen if they are family.", "अगर वे परिवार के हैं तो परिवार वाली स्क्रीन पर जोड़ें।")}</p>}
                  {m.fromPhoto.synthetic && <p className="mt-1">{L("The page is marked as a sample.", "पन्ने पर नमूना (sample) लिखा है।")}</p>}
                </div>
              )}
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <label className="text-sm font-semibold">{L("Mutation number", "नामांतरण नंबर")}<input className={cn(input, "mt-1", lowCls(m, "mutationNo"))} value={m.mutationNo} onChange={(e) => setM(m.id, { mutationNo: e.target.value })} data-testid="m-no" /></label>
                <label className="text-sm font-semibold">{m.kind === "inheritance" ? L("Date of death", "मृत्यु की तारीख़") : L("Date of the deed", "दस्तावेज़ की तारीख़")}<input type="date" className={cn(input, "mt-1", lowCls(m, "eventDate"))} value={m.eventDate} onChange={(e) => setM(m.id, { eventDate: e.target.value })} data-testid="m-event" /></label>
                <label className="text-sm font-semibold">{L("Date entered in the record", "रिकॉर्ड में दर्ज होने की तारीख़")}<input type="date" className={cn(input, "mt-1", lowCls(m, "entryDate"))} value={m.entryDate} onChange={(e) => setM(m.id, { entryDate: e.target.value })} data-testid="m-entry" /></label>
              </div>
              {m.kind === "inheritance" ? (
                <div className="mt-4">
                  <p className="text-sm font-semibold">{L("Share written for each person (leave blank if the paper doesn't name them)", "हर व्यक्ति के नाम लिखा हिस्सा (काग़ज़ में नाम न हो तो खाली छोड़ें)")}</p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {c.heirs.map((h) => (
                      <label key={h.id} className="flex items-center gap-3 rounded-xl bg-secondary/50 px-3 py-2 text-sm">
                        <span className="min-w-0 flex-1 font-semibold">{h.name}<span className="block text-xs font-normal text-muted-foreground">{hi ? REL_HI[h.relation] ?? h.relation : h.relation}{h.alive ? "" : L(" · died", " · गुज़र गए")}</span></span>
                        <input className={cn("h-11 w-24 rounded-lg border border-input bg-card px-2 text-center font-mono text-base outline-none focus:border-primary", lowCls(m, `share:${h.id}`))} placeholder="1/4" inputMode="numeric" value={m.shares[h.id] ?? ""} onChange={(e) => setM(m.id, { shares: { ...m.shares, [h.id]: e.target.value } })} aria-label={L(`Share for ${h.name}`, `${h.name} का हिस्सा`)} data-testid={`m-share-${h.id}`} />
                      </label>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <label className="text-sm font-semibold">{L("Given by", "देने वाले")}
                    <select className={cn(input, "mt-1", lowCls(m, "fromId"))} value={m.fromId} onChange={(e) => setM(m.id, { fromId: e.target.value })} data-testid="m-from">
                      <option value="">{L("Choose…", "चुनें…")}</option>
                      {chain.people.filter((x) => !x.id.startsWith("to-") && x.id !== "deceased").map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                    </select>
                  </label>
                  <label className="text-sm font-semibold">{L("Given to", "किसे दिया")}<input className={cn(input, "mt-1", lowCls(m, "toName"))} value={m.toName} onChange={(e) => setM(m.id, { toName: e.target.value })} data-testid="m-to" /></label>
                  <label className="text-sm font-semibold">{L("Share given", "दिया गया हिस्सा")}<input className={cn(input, "mt-1 font-mono", lowCls(m, "share"))} placeholder="1/8" inputMode="numeric" value={m.share} onChange={(e) => setM(m.id, { share: e.target.value })} data-testid="m-share" /></label>
                </div>
              )}
              <label className={cn("mt-4 flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-base font-semibold", m.checked ? "border-primary bg-ok/15" : "border-dashed border-border")}>
                <input type="checkbox" className="h-5 w-5 accent-primary" checked={m.checked} onChange={(e) => setM(m.id, { checked: e.target.checked })} data-testid="m-checked" />
                {L("I have checked every value above against the paper", "मैंने ऊपर की हर जानकारी काग़ज़ से मिलाकर देख ली है")}
              </label>
            </div>
          ))}
        </div>
        <button type="button" onClick={addMutation} className="mt-4 inline-flex h-12 items-center gap-2 rounded-full border border-primary px-5 text-base font-semibold text-primary hover:bg-primary hover:text-primary-foreground" data-testid="add-mutation"><Plus className="h-4 w-4" /> {L("Add a mutation", "नामांतरण जोड़ें")}</button>
        <button type="button" disabled={!canRead || !!reading} onClick={() => fileRef.current?.click()} className="ml-2 mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-5 text-base font-semibold text-primary-foreground disabled:opacity-50" data-testid="read-mutation-photo">
          {reading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          {reading === "uploading" ? L("Saving it privately…", "सुरक्षित रख रहे हैं…") : reading === "reading" ? L("Reading the mutation…", "नामांतरण पढ़ रहे हैं…") : L("Read a mutation from a photo", "फ़ोटो से नामांतरण पढ़ें")}
        </button>
        <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" data-testid="mutation-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void readPhoto(f); }} />
        {mode !== "account" && <p className="mt-2 text-sm text-muted-foreground" data-testid="photo-signin-note">{L("Reading from a photo works after you sign in. In the sample, type the values.", "फ़ोटो से पढ़ना साइन इन करने के बाद चलता है। नमूने में हाथ से भरें।")}</p>}
        {mode === "account" && ai.granted === false && <div className="mt-3"><AiConsentCard purpose="scan" /></div>}
        {readMsg && <p className="mt-3 rounded-xl bg-secondary/60 px-3 py-2 text-sm" role="status" data-testid="photo-message">{readMsg}</p>}
      </section>

      {p.mutations.length > 0 && (
        <>
          <section className={cn("rounded-[1.75rem] border p-5 md:p-7", o.cls)} data-testid="case-outcome" data-outcome={res.outcome}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-card"><o.Icon className="h-6 w-6" /></span>
                <div>
                  <p className="text-sm font-semibold opacity-80">{L("Step 3 · result", "क़दम 3 · नतीजा")} · {L(`Khewat ${chain.khewat}`, `खेवट ${chain.khewat}`)}</p>
                  <p className="font-display text-3xl font-bold">{hi ? o.hi : o.en}</p>
                  <p className="mt-1 max-w-xl text-base">{hi ? o.sayHi : o.sayEn}</p>
                </div>
              </div>
              <SpeakButton text={hi ? o.sayHi : o.sayEn} className="h-11 px-4 text-sm" />
            </div>
          </section>
          <ProofSteps res={res} entries={chain.entries} hi={hi} />
        </>
      )}
    </div>
  );
}

function Gap({ text, to, label }: { text: string; to: "family" | "scan"; label: string }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary/50 px-4 py-3">
      <span>{text}</span>
      <AppLink dest={{ to: "/app", tab: to }} className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">{label}</AppLink>
    </li>
  );
}

