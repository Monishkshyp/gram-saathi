import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useCase } from "@/lib/case/store";

/** Account and privacy. Deleting the account is irreversible, so it needs the current password AND the typed word DELETE; the server checks both. */
export function AccountPanel({ onClose }: { onClose: () => void }) {
  const { user, deleteAccount, helper, setHelper } = useCase();
  const go = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ready = password.length > 0 && word === "DELETE" && !busy;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setErr("");
    try {
      await deleteAccount(password);
      void go({ to: "/account-deleted" });
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "Could not delete the account. Nothing was changed; please try again.");
      setBusy(false);
    }
  };
  return (
    <section aria-labelledby="acct-h" className="mb-5 rounded-2xl border border-border bg-card p-4 text-sm" data-testid="account-panel">
      <div className="flex items-start justify-between gap-3">
        <h2 id="acct-h" className="text-base font-semibold">Account and privacy</h2>
        <button onClick={onClose} className="h-8 rounded-full border border-border px-3">Close</button>
      </div>
      <p className="mt-1 text-muted-foreground">Signed in as {user?.contact || "your account"}. <Link to="/privacy" className="text-primary underline">What we store, how long, and how to erase it</Link></p>
      <p className="mt-3 text-muted-foreground">{helper?.enabled ? <>Helper mode is on{helper.org ? ` (${helper.org})` : ""}. <Link to="/helper" className="text-primary underline">See all families</Link> · <button onClick={() => void setHelper(false)} className="text-primary underline">Turn off</button></> : <>Helping other families? <Link to="/helper" className="text-primary underline">Become a Saathi Mitra</Link></>}</p>
      {!open ? (
        <button onClick={() => setOpen(true)} data-testid="delete-account-open" className="mt-3 h-9 rounded-full border border-destructive px-4 font-semibold text-destructive">Delete my account…</button>
      ) : (
        <form onSubmit={submit} role="alertdialog" aria-labelledby="del-h" aria-describedby="del-d" className="mt-3 rounded-2xl border border-destructive/50 p-4" data-testid="delete-account-form">
          <h3 id="del-h" className="font-semibold text-destructive">Delete your account permanently</h3>
          <div id="del-d" className="mt-1 text-muted-foreground">
            <p>This removes, right now and for good:</p>
            <ul className="mt-1 list-disc pl-5">
              <li>your sign-in account</li>
              <li>every case, land record and family entry</li>
              <li>every uploaded document and what the AI read from it</li>
              <li>every Ask Saathi conversation and your AI consent record</li>
            </ul>
            <p className="mt-1 font-medium text-foreground">It cannot be undone. Download or note down anything you need first.</p>
          </div>
          <label className="mt-3 block">
            <span className="font-medium">Your password</span>
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 block h-10 w-full max-w-xs rounded-lg border border-input bg-background px-3" />
          </label>
          <label className="mt-3 block">
            <span className="font-medium">Type DELETE to confirm</span>
            <input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} className="mt-1 block h-10 w-full max-w-xs rounded-lg border border-input bg-background px-3" />
          </label>
          {err && <p role="alert" className="mt-2 text-destructive">{err}</p>}
          <div className="mt-3 flex gap-2">
            <button disabled={!ready} className="inline-flex h-9 items-center gap-2 rounded-full bg-destructive px-4 font-semibold text-destructive-foreground disabled:opacity-50">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Delete my account permanently
            </button>
            <button type="button" onClick={() => { setOpen(false); setPassword(""); setWord(""); setErr(""); }} className="h-9 rounded-full border border-border px-4">Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}
