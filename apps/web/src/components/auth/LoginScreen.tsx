import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { AppLink, useGo } from "@/components/nav";
import { ApiError, api } from "@/lib/api";
import { useCase } from "@/lib/case/store";
import { LanguageSelect } from "@/components/shared/LanguageSelect";

type Step = "signin" | "signup" | "forgot" | "check-email";

const MIN_PASSWORD = 10;

export function LoginScreen({ startAsGuest }: { startAsGuest: boolean }) {
  const { login, signup, startGuest, t, lang } = useCase();
  const go = useGo();
  const [step, setStep] = useState<Step>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const hi = lang === "hi";

  useEffect(() => {
    if (startAsGuest) {
      startGuest();
      go({ to: "/app", tab: "overview" });
    }
  }, [startAsGuest]); // eslint-disable-line react-hooks/exhaustive-deps
  if (startAsGuest) return null;

  const fail = (e: unknown) => {
    if (e instanceof ApiError) setError(e.status === 429 ? `${e.message}${e.retryAfter ? ` (${Math.ceil(e.retryAfter / 60)} min)` : ""}` : e.message);
    else setError("Could not reach the server. Check your connection and try again.");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError(hi ? "सही ईमेल लिखें।" : "Enter a valid email address.");
    setBusy(true);
    try {
      if (step === "signin") {
        await login(email.trim(), password);
        go({ to: "/app", tab: "overview" });
      } else if (step === "signup") {
        if (password.length < MIN_PASSWORD) return setError(`Use a password of at least ${MIN_PASSWORD} characters.`);
        const r = await signup(email.trim(), password, name);
        if (r.verified) go({ to: "/app", tab: "overview" });
        else setStep("check-email");
      } else if (step === "forgot") {
        await api("POST", "/api/auth/recover", { email: email.trim() });
        setInfo("If an account exists for that address, a reset link has been sent.");
      }
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const input = "mt-1.5 h-14 w-full rounded-2xl border border-input bg-card px-4 text-lg outline-none focus:border-primary";

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <aside className="night relative hidden overflow-hidden lg:block">
        <div className="absolute inset-0 bg-gradient-to-br from-forest via-background to-background" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <AppLink dest={{ to: "/" }} className="flex items-center gap-2 font-display text-xl font-bold">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground">स</span> GramSaathi
          </AppLink>
          <div>
            <p className="font-display text-6xl font-extrabold uppercase leading-[0.9] tracking-[-0.04em]">
              One case.
              <br />
              <span className="font-serif font-normal normal-case italic text-primary">Whole family.</span>
            </p>
            <p className="mt-6 max-w-md text-foreground/70">Your record, heirs, papers and housing plan — kept together, explained in your language.</p>
          </div>
        </div>
      </aside>

      <main className="flex flex-col px-5 py-8 md:px-14">
        <div className="flex items-center justify-between">
          <AppLink dest={{ to: "/" }} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> {t("home")}
          </AppLink>
          <LanguageSelect />
        </div>

        <div className="mx-auto my-auto w-full max-w-md py-10">
          {step === "check-email" ? (
            <div>
              <h1 className="font-display text-4xl font-bold tracking-tight">{hi ? "अपना ईमेल देखें" : "Check your email"}</h1>
              <p className="mt-3 text-muted-foreground">If the details are valid, we sent a confirmation link to <strong>{email}</strong>. Open it on this device, then sign in.</p>
              <button onClick={() => { setStep("signin"); setPassword(""); }} className="mt-8 h-14 w-full rounded-full bg-primary font-semibold text-primary-foreground">{hi ? "लॉगिन पर जाएँ" : "Go to sign in"}</button>
            </div>
          ) : (
            <>
              <h1 className="font-display text-5xl font-bold tracking-tight">{step === "signup" ? (hi ? "खाता बनाएँ" : "Create your account") : step === "forgot" ? (hi ? "पासवर्ड रीसेट" : "Reset password") : hi ? "स्वागत है" : "Welcome back"}</h1>
              <p className="mt-2 text-muted-foreground">Your case is saved to your account. Do not enter Aadhaar, bank-account or OTP numbers in case fields.</p>

              <form className="mt-8 space-y-4" onSubmit={submit} noValidate>
                {step === "signup" && (
                  <label className="block text-sm font-medium">
                    {hi ? "आपका नाम" : "Your name"}
                    <input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} autoComplete="name" className={input} />
                  </label>
                )}
                <label className="block text-sm font-medium">
                  Email
                  <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" inputMode="email" autoComplete="email" maxLength={254} placeholder="you@example.com" className={input} />
                </label>
                {step !== "forgot" && (
                  <label className="block text-sm font-medium">
                    {hi ? "पासवर्ड" : "Password"}
                    <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete={step === "signup" ? "new-password" : "current-password"} maxLength={128} className={input} />
                    {step === "signup" && <span className="mt-1 block text-xs text-muted-foreground">At least {MIN_PASSWORD} characters.</span>}
                  </label>
                )}
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                {info && <p role="status" className="text-sm text-primary">{info}</p>}
                <button disabled={busy} className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-base font-semibold text-primary-foreground disabled:opacity-60">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {step === "signup" ? (hi ? "खाता बनाएँ" : "Create account") : step === "forgot" ? (hi ? "लिंक भेजें" : "Send reset link") : hi ? "लॉगिन" : "Sign in"} <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
                {step === "signin" ? (
                  <>
                    <button onClick={() => { setStep("signup"); setError(""); }} className="underline">{hi ? "नया खाता" : "Create an account"}</button>
                    <button onClick={() => { setStep("forgot"); setError(""); }} className="underline">{hi ? "पासवर्ड भूल गए?" : "Forgot password?"}</button>
                  </>
                ) : (
                  <button onClick={() => { setStep("signin"); setError(""); setInfo(""); }} className="underline">{hi ? "लॉगिन पर वापस" : "Back to sign in"}</button>
                )}
              </div>

              <div className="my-8 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
              </div>
              <button onClick={() => { startGuest(); go({ to: "/app", tab: "overview" }); }} className="h-14 w-full rounded-full border border-foreground/20 font-semibold transition-colors hover:border-primary hover:text-primary">
                {t("guest")} — sample family case
              </button>
              <p className="mt-3 text-center text-xs text-muted-foreground">The sample uses invented data, is not saved, and cannot use AI features.</p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
