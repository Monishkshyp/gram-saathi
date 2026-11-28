import { useState } from "react";
import { CheckCircle2, Loader2, MailWarning, KeyRound } from "lucide-react";
import { AppLink, useGo } from "@/components/nav";
import { ApiError, api } from "@/lib/api";
import { useCase } from "@/lib/case/store";
import { LanguageSelect } from "@/components/shared/LanguageSelect";

export type AuthKind = "verified" | "reset" | "invalid";
const MIN_PASSWORD = 10;
const btn = "flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-base font-semibold text-primary-foreground disabled:opacity-60";
const input = "mt-1.5 h-14 w-full rounded-2xl border border-input bg-card px-4 text-lg outline-none focus:border-primary";

/** Landing screens for the links in Supabase emails (/api/auth/callback redirects here). */
export function AuthResult({ kind }: { kind: string }) {
  const { mode, lang, signOut } = useCase();
  const go = useGo();
  const hi = lang === "hi";
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const signedIn = mode === "account";

  let body;
  if (mode === "loading") {
    body = <Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" />;
  } else if (kind === "verified" && signedIn) {
    body = (
      <div data-testid="auth-verified">
        <CheckCircle2 className="h-10 w-10 text-primary" aria-hidden />
        <h1 className="mt-4 font-display text-4xl font-bold tracking-tight">{hi ? "ईमेल सत्यापित हो गया" : "Email verified"}</h1>
        <p className="mt-3 text-muted-foreground">{hi ? "आपका खाता तैयार है और आप लॉग इन हैं।" : "Your account is ready and you are signed in."}</p>
        <button onClick={() => go({ to: "/app", tab: "overview" })} className={`${btn} mt-8`}>{hi ? "मेरे केस पर जाएँ" : "Continue to my case"}</button>
      </div>
    );
  } else if (kind === "reset" && signedIn) {
    const submit = async (e: React.FormEvent) => {
      e.preventDefault();
      setError("");
      if (pw.length < MIN_PASSWORD) return setError(hi ? `कम से कम ${MIN_PASSWORD} अक्षर का पासवर्ड रखें।` : `Use a password of at least ${MIN_PASSWORD} characters.`);
      if (pw !== pw2) return setError(hi ? "दोनों पासवर्ड एक जैसे नहीं हैं।" : "The two passwords do not match.");
      setBusy(true);
      try {
        await api("POST", "/api/auth/password", { password: pw });
        setDone(true);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Could not reach the server. Try again.");
      } finally {
        setBusy(false);
      }
    };
    body = done ? (
      <div data-testid="auth-reset-done">
        <CheckCircle2 className="h-10 w-10 text-primary" aria-hidden />
        <h1 className="mt-4 font-display text-4xl font-bold tracking-tight">{hi ? "पासवर्ड बदल गया" : "Password updated"}</h1>
        <p className="mt-3 text-muted-foreground">{hi ? "अब आप नए पासवर्ड से लॉगिन कर सकते हैं।" : "You can now sign in with your new password."}</p>
        <button onClick={() => go({ to: "/app", tab: "overview" })} className={`${btn} mt-8`}>{hi ? "मेरे केस पर जाएँ" : "Continue to my case"}</button>
      </div>
    ) : (
      <form onSubmit={submit} noValidate data-testid="auth-reset-form">
        <KeyRound className="h-10 w-10 text-primary" aria-hidden />
        <h1 className="mt-4 font-display text-4xl font-bold tracking-tight">{hi ? "नया पासवर्ड बनाएँ" : "Choose a new password"}</h1>
        <label className="mt-6 block text-sm font-medium">
          {hi ? "नया पासवर्ड" : "New password"}
          <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" autoComplete="new-password" maxLength={128} className={input} />
          <span className="mt-1 block text-xs text-muted-foreground">{hi ? `कम से कम ${MIN_PASSWORD} अक्षर।` : `At least ${MIN_PASSWORD} characters.`}</span>
        </label>
        <label className="mt-4 block text-sm font-medium">
          {hi ? "पासवर्ड दोबारा लिखें" : "Repeat password"}
          <input value={pw2} onChange={(e) => setPw2(e.target.value)} type="password" autoComplete="new-password" maxLength={128} className={input} />
        </label>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
        <button disabled={busy} className={`${btn} mt-6`}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{hi ? "पासवर्ड सेव करें" : "Save new password"}</button>
        <button type="button" onClick={() => void signOut().then(() => go({ to: "/login" }))} className="mt-4 w-full text-sm text-muted-foreground underline">{hi ? "रद्द करें और लॉगआउट" : "Cancel and sign out"}</button>
      </form>
    );
  } else {
    // invalid / expired / already-used link, or someone opened /auth/* without a session
    body = (
      <div data-testid="auth-invalid">
        <MailWarning className="h-10 w-10 text-destructive" aria-hidden />
        <h1 className="mt-4 font-display text-4xl font-bold tracking-tight">{hi ? "यह लिंक काम नहीं कर रहा" : "This link did not work"}</h1>
        <p className="mt-3 text-muted-foreground">{hi ? "लिंक की समय-सीमा खत्म हो गई है या वह पहले इस्तेमाल हो चुका है। लॉगिन पेज से नया लिंक मँगवाएँ।" : "The link has expired or was already used. Go to sign in and request a new one with “Forgot password?” (or sign in if your email is already verified)."}</p>
        <AppLink dest={{ to: "/login" }} className={`${btn} mt-8`}>{hi ? "लॉगिन पर जाएँ" : "Go to sign in"}</AppLink>
      </div>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col px-5 py-8">
      <div className="flex justify-end"><LanguageSelect /></div>
      <div className="my-auto py-10">{body}</div>
    </main>
  );
}
