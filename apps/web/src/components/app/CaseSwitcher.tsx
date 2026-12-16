import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useCase } from "@/lib/case/store";
import { STATES } from "@/lib/case/states";

/** Switch between a person's cases (e.g. two plots, or two families they help). Each case has its own record, family, documents and Sahayak conversations. */
export function CaseSwitcher() {
  const { mode, cases, caseId, switchCase, createCase, deleteCase, lang } = useCase();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [st, setSt] = useState("HR");
  const [confirmDel, setConfirmDel] = useState(false);
  const [err, setErr] = useState("");
  if (mode !== "account" || !caseId) return null;
  const run = async (f: () => Promise<void>) => { setErr(""); try { await f(); } catch (e) { setErr(e instanceof ApiError ? e.message : "Something went wrong."); } };
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
      <label className="sr-only" htmlFor="case-select">Case</label>
      <select id="case-select" value={caseId} onChange={(e) => void run(() => switchCase(e.target.value))} className="h-9 max-w-[16rem] rounded-full border border-input bg-background px-3">
        {cases.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      <button onClick={() => setAdding((a) => !a)} className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-3 hover:border-primary"><Plus className="h-3.5 w-3.5" /> {lang === "hi" ? "नया केस" : "New case"}</button>
      <button onClick={() => setConfirmDel(true)} aria-label="Delete this case" className="inline-flex h-9 items-center rounded-full border border-border px-3 text-muted-foreground hover:border-destructive hover:text-destructive"><Trash2 className="mr-1.5 h-3.5 w-3.5" />{lang === "hi" ? "केस हटाएँ" : "Delete case"}</button>
      {adding && (
        <form className="flex w-full flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { await createCase(name, st); setAdding(false); setName(""); }); }}>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} placeholder={lang === "hi" ? "केस का नाम" : "Case name (e.g. Father's plot)"} aria-label="Case name" className="h-9 min-w-[12rem] flex-1 rounded-full border border-input bg-background px-4" />
          <select value={st} onChange={(e) => setSt(e.target.value)} aria-label="State" className="h-9 rounded-full border border-input bg-background px-3">
            {Object.values(STATES).map((s) => <option key={s.code} value={s.code}>{lang === "hi" ? s.nameHi : s.name}</option>)}
          </select>
          <button className="h-9 rounded-full bg-primary px-4 font-semibold text-primary-foreground">Create</button>
        </form>
      )}
      {confirmDel && (
        <div role="alertdialog" className="flex w-full flex-wrap items-center gap-2 rounded-2xl border border-destructive/40 bg-card p-3">
          <span>Delete “{cases.find((x) => x.id === caseId)?.name}” with its record, family, documents and chats? This cannot be undone.</span>
          <button onClick={() => void run(async () => { await deleteCase(caseId); setConfirmDel(false); })} className="h-9 rounded-full bg-destructive px-4 font-semibold text-destructive-foreground">Delete permanently</button>
          <button onClick={() => setConfirmDel(false)} className="h-9 rounded-full border border-border px-4">Cancel</button>
        </div>
      )}
      {err && <p role="alert" className="w-full text-destructive">{err}</p>}
    </div>
  );
}
