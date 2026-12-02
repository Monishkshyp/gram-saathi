import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { AlertTriangle, ArrowRight, Building2, Check, ClipboardList, Copy, Plus, Share2, ShieldCheck, Users } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useCase } from "@/lib/case/store";
import { STATES } from "@/lib/case/states";
import { sampleCase } from "@/lib/case/sample";
import { emptyCase } from "@/lib/case/defaults";
import { OFFICE_LABEL, familyStatus, planTrips, shareText, type FamilyRow, type FamilyStatus, type Trip } from "@/lib/case/helper";
import { cn } from "@/lib/utils";
import { FamilyConsentForm, type Consent } from "./FamilyConsent";

export type FamilyItem = FamilyRow & { updatedAt: string; state: string; village: string; consent: Consent | null; sample?: boolean };

/** Three synthetic families so the helper view can be shown without an account. Clearly marked as samples. */
function sampleFamilies(): FamilyItem[] {
  const confirmed = (c: ReturnType<typeof sampleCase>) => { for (const k of Object.keys(c.record) as (keyof typeof c.record)[]) c.record[k] = { ...c.record[k], source: "confirmed" }; return c; };
  const kumar = confirmed(sampleCase());
  const singh = confirmed(sampleCase());
  singh.heirs = singh.heirs.map((h) => ({ ...h, docStatus: "have", away: false }));
  singh.consents = Object.fromEntries(singh.heirs.map((h) => [h.id, true]));
  singh.applicant = { ...singh.applicant, idName: singh.applicant.name };
  const devi = emptyCase();
  devi.record.village = { value: "Rampur Khurd", source: "self" };
  const now = new Date().toISOString();
  const consent = (name: string): Consent => ({ id: "s", given_by_name: name, given_by_relation: "", method: "spoken", language: "hi", notice_version: "sample", created_at: now, withdrawn_at: null });
  return [
    { id: "s1", name: "Kumar family", village: "Demo Nagar", state: "HR", updatedAt: now, status: familyStatus(kumar), consent: consent("Meera Kumar"), sample: true },
    { id: "s2", name: "Singh family", village: "Demo Nagar", state: "HR", updatedAt: now, status: familyStatus(singh), consent: consent("Gurpreet Singh"), sample: true },
    { id: "s3", name: "Devi family", village: "Rampur Khurd", state: "HR", updatedAt: now, status: familyStatus(devi), consent: null, sample: true },
  ];
}

export function FamiliesPage() {
  const { mode, helper, setHelper, switchCase, createCase, lang, startGuest } = useCase();
  const hi = lang === "hi";
  const navigate = useNavigate();
  const [rows, setRows] = useState<FamilyItem[] | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [err, setErr] = useState("");
  const [adding, setAdding] = useState(false);
  const [consentFor, setConsentFor] = useState<FamilyItem | null>(null);
  const [org, setOrg] = useState("");

  const load = useCallback(async () => {
    if (mode === "guest" || mode === "anon") {
      const s = sampleFamilies();
      setRows(s); setTrips(planTrips(s)); return;
    }
    if (mode !== "account" || !helper?.enabled) return;
    try {
      const r = await api<{ families: FamilyItem[]; trips: Trip[] }>("GET", "/api/helper/families");
      setRows(r.families); setTrips(r.trips); setErr("");
    } catch (e) { setErr(e instanceof ApiError ? e.message : "Could not load families."); }
  }, [mode, helper?.enabled]);
  useEffect(() => { void load(); }, [load]);

  const open = async (f: FamilyItem) => {
    if (f.sample) { if (mode !== "guest") startGuest(); void navigate({ to: "/app", search: { tab: "overview" } as never }); return; }
    await switchCase(f.id);
    void navigate({ to: "/app", search: { tab: "overview" } as never });
  };

  const counts = useMemo(() => {
    const r = rows ?? [];
    return { all: r.length, blocked: r.filter((x) => x.status.blocked).length, noConsent: r.filter((x) => !x.consent).length };
  }, [rows]);

  if (mode === "loading") return null;

  // Signed in, helper mode off: explain it and let them switch it on.
  if (mode === "account" && helper && !helper.enabled)
    return (
      <Shell>
        <div className="mx-auto max-w-xl rounded-3xl border border-border bg-card p-8">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-secondary"><Users className="h-6 w-6" /></span>
          <h1 className="mt-4 font-display text-3xl font-bold">{hi ? "साथी मित्र बनें" : "Become a Saathi Mitra"}</h1>
          <p className="mt-2 text-muted-foreground">{hi ? "अगर आप CSC, स्वयं सहायता समूह या गाँव में दूसरे परिवारों की मदद करते हैं, तो एक ही खाते से कई परिवारों के केस चलाएँ।" : "If you help other families — at a CSC, a self-help group, or as a volunteer — run many families' cases from one account."}</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-ok" />{hi ? "हर परिवार का अगला क़दम एक सूची में" : "Every family's next step in one list"}</li>
            <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-ok" />{hi ? "एक ही दफ़्तर के काम एक साथ: एक तहसील यात्रा में कई परिवार" : "Office trips planned together: one tehsil visit for several families"}</li>
            <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-ok" />{hi ? "परिवार की सहमति दर्ज किए बिना काग़ज़ नहीं जुड़ते" : "No papers are added until the family's consent is recorded"}</li>
          </ul>
          <label className="mt-6 block text-sm font-medium" htmlFor="org">{hi ? "आपकी संस्था (वैकल्पिक)" : "Your organisation (optional)"}</label>
          <input id="org" value={org} onChange={(e) => setOrg(e.target.value)} maxLength={120} placeholder={hi ? "जैसे: डेमो नगर CSC" : "e.g. Demo Nagar CSC"} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3" />
          <button onClick={() => void setHelper(true, org).catch((e) => setErr(e instanceof ApiError ? e.message : "Could not switch on."))} className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground">{hi ? "हेल्पर मोड चालू करें" : "Turn on helper mode"} <ArrowRight className="h-4 w-4" /></button>
          {err && <p role="alert" className="mt-3 text-sm text-destructive">{err}</p>}
        </div>
      </Shell>
    );

  return (
    <Shell>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">{hi ? "साथी मित्र" : "Saathi Mitra"}{helper?.org ? ` · ${helper.org}` : ""}</p>
          <h1 className="mt-1 font-display text-4xl font-bold">{hi ? "जिन परिवारों की आप मदद कर रहे हैं" : "Families you're helping"}</h1>
          <p className="mt-2 text-muted-foreground">
            {hi ? `${counts.all} परिवार · ${counts.blocked} में काग़ज़ बाकी · ${counts.noConsent} की सहमति बाकी` : `${counts.all} families · ${counts.blocked} waiting on papers · ${counts.noConsent} need consent`}
          </p>
        </div>
        {mode === "account" ? (
          <button onClick={() => setAdding(true)} className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-primary-foreground"><Plus className="h-4 w-4" /> {hi ? "परिवार जोड़ें" : "Add a family"}</button>
        ) : (
          <span className="rounded-full border border-dashed border-border px-3 py-1 text-xs font-semibold text-muted-foreground">{hi ? "नमूना परिवार · कुछ भी सेव नहीं होता" : "Sample families · nothing is saved"}</span>
        )}
      </header>
      {err && <p role="alert" className="mt-4 text-sm text-destructive">{err}</p>}

      {adding && (
        <AddFamily onClose={() => setAdding(false)} onDone={async () => { setAdding(false); await load(); }} createCase={createCase} noticeVersion={helper?.noticeVersion ?? ""} />
      )}
      {consentFor && (
        <div className="mt-6"><FamilyConsentForm caseId={consentFor.id} familyName={consentFor.name} noticeVersion={helper?.noticeVersion ?? ""} onCancel={() => setConsentFor(null)} onSaved={async () => { setConsentFor(null); await load(); }} /></div>
      )}

      {trips.length > 0 && (
        <section className="mt-8" aria-labelledby="trips-h">
          <h2 id="trips-h" className="flex items-center gap-2 font-display text-xl font-bold"><Building2 className="h-5 w-5" />{hi ? "दफ़्तर की यात्राएँ" : "Office trips"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{hi ? "जिन परिवारों का अगला काम एक ही दफ़्तर में है, उन्हें साथ रखा गया है।" : "Families whose next step is at the same office, grouped so one visit covers them all."}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{trips.map((t) => <TripCard key={t.office} t={t} hi={hi} />)}</div>
        </section>
      )}

      <section className="mt-10" aria-labelledby="fam-h">
        <h2 id="fam-h" className="font-display text-xl font-bold">{hi ? "सभी परिवार" : "All families"}</h2>
        {rows === null ? <p className="mt-4 text-muted-foreground">{hi ? "लोड हो रहा है…" : "Loading…"}</p>
          : rows.length === 0 ? <p className="mt-4 rounded-2xl border border-dashed border-border p-6 text-muted-foreground">{hi ? "अभी कोई परिवार नहीं। ऊपर “परिवार जोड़ें” दबाएँ।" : "No families yet. Use “Add a family” to start."}</p>
          : <ul className="mt-4 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">{rows.map((f) => <FamilyLine key={f.id} f={f} hi={hi} onOpen={() => void open(f)} onConsent={() => setConsentFor(f)} canEdit={mode === "account"} />)}</ul>}
      </section>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { lang, mode } = useCase();
  const hi = lang === "hi";
  return (
    <div className="min-h-screen bg-background">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pt-5 md:px-8" aria-label="Helper">
        <Link to="/" className="font-display text-lg font-bold">Gram Saathi</Link>
        <div className="flex items-center gap-2">
          <LanguageSelect />
          {mode !== "anon" && <Link to="/app" search={{ tab: "overview" } as never} className="inline-flex h-10 items-center rounded-full border border-border px-4 text-sm font-semibold">{hi ? "केस पर लौटें" : "Back to case"}</Link>}
        </div>
      </nav>
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-10">{children}</main>
    </div>
  );
}

function TripCard({ t, hi }: { t: Trip; hi: boolean }) {
  const [copied, setCopied] = useState(false);
  const carry = [...new Set(t.families.flatMap((f) => f.carry))];
  const text = [`${OFFICE_LABEL[t.office][hi ? "hi" : "en"]} — ${t.families.length} ${hi ? "परिवार" : "families"}`, ...t.families.map((f) => `• ${f.name}: ${hi ? f.stepHi : f.step}`), "", (hi ? "साथ ले जाएँ:" : "Carry:"), ...carry.map((c) => `• ${c}`)].join("\n");
  return (
    <article className="rounded-3xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">{OFFICE_LABEL[t.office][hi ? "hi" : "en"]}</h3>
        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-sm font-semibold">{t.families.length}</span>
      </div>
      <ul className="mt-3 space-y-2 text-sm">
        {t.families.map((f) => (
          <li key={f.id} className="flex items-start gap-2"><div className="min-w-0"><p className="font-medium">{f.name}</p><p className="text-muted-foreground">{hi ? f.stepHi : f.step}</p></div>{f.blocked && <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-destructive"><AlertTriangle className="h-3.5 w-3.5" />{hi ? "काग़ज़ बाकी" : "Papers missing"}</span>}</li>
        ))}
      </ul>
      {carry.length > 0 && <p className="mt-3 text-xs text-muted-foreground"><ClipboardList className="mr-1 inline h-3.5 w-3.5" />{carry.slice(0, 4).join(" · ")}{carry.length > 4 ? ` +${carry.length - 4}` : ""}</p>}
      <button onClick={() => void navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })} className="mt-4 inline-flex h-10 items-center gap-2 rounded-full border border-border px-4 text-sm font-semibold">
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? (hi ? "कॉपी हुआ" : "Copied") : (hi ? "यात्रा सूची कॉपी करें" : "Copy trip list")}
      </button>
    </article>
  );
}

function FamilyLine({ f, hi, onOpen, onConsent, canEdit }: { f: FamilyItem; hi: boolean; onOpen: () => void; onConsent: () => void; canEdit: boolean }) {
  const s: FamilyStatus = f.status;
  const officer = STATES[f.state as keyof typeof STATES]?.fieldOfficer ?? "revenue official";
  const msg = shareText(s, { lang: hi ? "hi" : "en", familyName: f.name, fieldOfficer: officer });
  return (
    <li className="grid gap-3 p-5 md:grid-cols-[1.3fr_1.6fr_auto] md:items-center">
      <div className="min-w-0">
        <p className="truncate font-semibold">{f.name}</p>
        <p className="text-sm text-muted-foreground">{f.village || (hi ? "गाँव अभी नहीं" : "Village not added")} · {s.completion}%</p>
        <div className="mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${s.completion}%` }} /></div>
      </div>
      <div className="min-w-0 text-sm">
        <p className="font-medium">{s.next ? (hi ? s.next.titleHi : s.next.title) : hi ? "सभी क़दम पूरे" : "All steps done"}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {s.office && <Chip>{OFFICE_LABEL[s.office][hi ? "hi" : "en"]}</Chip>}
          {s.urgent > 0 && <Chip tone="bad">{s.urgent} {hi ? "ज़रूरी" : "urgent"}</Chip>}
          {s.missingPapers.length > 0 && <Chip tone="bad">{hi ? `${s.missingPapers.join(", ")} के काग़ज़ बाकी` : `Papers missing: ${s.missingPapers.join(", ")}`}</Chip>}
          {f.consent ? <Chip tone="good"><ShieldCheck className="h-3.5 w-3.5" />{hi ? "सहमति दर्ज" : "Consent recorded"}</Chip> : <Chip tone="warn">{hi ? "सहमति बाकी" : "Consent needed"}</Chip>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 md:justify-end">
        {!f.consent && canEdit && <button onClick={onConsent} className="inline-flex h-10 items-center rounded-full border border-border px-4 text-sm font-semibold">{hi ? "सहमति दर्ज करें" : "Record consent"}</button>}
        <a href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer noopener" className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-semibold" aria-label={`${hi ? "परिवार को भेजें" : "Send to family"}: ${f.name}`}><Share2 className="h-4 w-4" />{hi ? "परिवार को भेजें" : "Send to family"}</a>
        <button onClick={onOpen} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">{hi ? "खोलें" : "Open"} <ArrowRight className="h-4 w-4" /></button>
      </div>
    </li>
  );
}

function Chip({ children, tone }: { children: React.ReactNode; tone?: "good" | "bad" | "warn" }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tone === "good" ? "bg-ok/15 text-foreground" : tone === "bad" ? "bg-destructive/10 text-destructive" : tone === "warn" ? "bg-secondary text-foreground" : "bg-muted text-foreground")}>{children}</span>;
}

function AddFamily({ onClose, onDone, createCase, noticeVersion }: { onClose: () => void; onDone: () => Promise<void>; createCase: (name: string, st: string) => Promise<string>; noticeVersion: string }) {
  const { lang } = useCase();
  const hi = lang === "hi";
  const [name, setName] = useState("");
  const [st, setSt] = useState("HR");
  const [created, setCreated] = useState<string | null>(null);
  const [err, setErr] = useState("");
  return (
    <section className="mt-6 rounded-3xl border border-border bg-card p-6" aria-labelledby="add-h">
      <h2 id="add-h" className="font-display text-xl font-bold">{hi ? "नया परिवार" : "Add a family"}</h2>
      {!created ? (
        <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setErr(""); setCreated("pending"); void createCase(name || (hi ? "नया परिवार" : "New family"), st).then((id) => setCreated(id)).catch((x) => { setCreated(null); setErr(x instanceof ApiError ? x.message : "Could not create."); }); }}>
          <label className="block min-w-[14rem] flex-1 text-sm font-medium">{hi ? "परिवार का नाम" : "Family name"}<input required value={name} onChange={(e) => setName(e.target.value)} maxLength={200} placeholder={hi ? "जैसे: कुमार परिवार, डेमो नगर" : "e.g. Kumar family, Demo Nagar"} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3" /></label>
          <label className="block text-sm font-medium">{hi ? "राज्य" : "State"}<select value={st} onChange={(e) => setSt(e.target.value)} className="mt-1 h-11 rounded-xl border border-input bg-background px-3">{Object.values(STATES).map((s) => <option key={s.code} value={s.code}>{hi ? s.nameHi : s.name}</option>)}</select></label>
          <button className="h-11 rounded-full bg-primary px-5 font-semibold text-primary-foreground">{hi ? "आगे: सहमति" : "Next: consent"}</button>
          <button type="button" onClick={onClose} className="h-11 rounded-full border border-border px-5">{hi ? "रद्द करें" : "Cancel"}</button>
        </form>
      ) : created === "pending" ? <p className="mt-4 text-muted-foreground">{hi ? "बन रहा है…" : "Creating…"}</p>
        : <div className="mt-4"><FamilyConsentForm caseId={created} familyName={name} noticeVersion={noticeVersion} onCancel={() => void onDone()} onSaved={onDone} /></div>}
      {err && <p role="alert" className="mt-3 text-sm text-destructive">{err}</p>}
    </section>
  );
}
