import { useCase } from "@/lib/case/store";
import { LANGUAGES, type Lang } from "@/lib/case/i18n";

/**
 * First visit only: a full-screen choice of language with two big tiles, the way people already pick a language in
 * GPay, PhonePe or UMANG. The choice is remembered on this device and can be changed later from the menu.
 */
export function LanguageGate() {
  const { langChosen, setLang } = useCase();
  if (langChosen !== false) return null;
  const big: { code: Lang; label: string; hint: string }[] = [
    { code: "hi", label: "हिंदी", hint: "हिंदी में आगे बढ़ें" },
    { code: "en", label: "English", hint: "Continue in English" },
  ];
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="lang-gate-title" className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-background px-5 py-10" data-testid="language-gate">
      <div className="w-full max-w-md text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary font-display text-2xl font-bold text-primary-foreground" aria-hidden>स</span>
        <h1 id="lang-gate-title" className="mt-5 font-display text-3xl font-bold leading-tight">अपनी भाषा चुनें<span className="mt-1 block text-xl font-semibold text-muted-foreground">Choose your language</span></h1>
        <div className="mt-8 grid gap-3">
          {big.map((b) => (
            <button key={b.code} onClick={() => setLang(b.code)} lang={b.code} className="flex min-h-20 items-center justify-between rounded-3xl border-2 border-border bg-card px-6 text-left transition hover:border-primary focus-visible:border-primary">
              <span><span className="block font-display text-3xl font-bold">{b.label}</span><span className="block text-sm text-muted-foreground">{b.hint}</span></span>
              <span aria-hidden className="text-2xl text-primary">→</span>
            </button>
          ))}
        </div>
        <label className="mt-6 block text-sm text-muted-foreground">
          Other languages (preview) / अन्य भाषाएँ
          <select defaultValue="" onChange={(e) => e.target.value && setLang(e.target.value as Lang)} className="mt-2 h-12 w-full rounded-2xl border border-border bg-card px-4 text-base text-foreground">
            <option value="" disabled>—</option>
            {LANGUAGES.filter((l) => l.code !== "hi" && l.code !== "en").map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}
