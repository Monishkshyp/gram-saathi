import { useCase } from "@/lib/case/store";
import { LANGUAGES } from "@/lib/case/i18n";

export function LanguageSelect({ label }: { label?: string } = {}) {
  const { lang, setLang } = useCase();
  return (
    <label className="inline-flex items-center">
      <span className={label ? "workspace-setting-caption" : "sr-only"}>{label ?? "Interface language"}</span>
      <select
        value={lang}
        onChange={(event) => setLang(event.target.value as typeof lang)}
        aria-label="Interface language" title="Regional-language preview: navigation and key labels are translated; detailed guidance may still appear in English or Hindi."
        className="h-10 max-w-[132px] rounded-full border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none transition-colors hover:border-primary focus:border-primary"
      >
        {LANGUAGES.map((item) => (
          <option key={item.code} value={item.code}>
            {item.label}{item.code !== "en" && item.code !== "hi" ? " · beta" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
