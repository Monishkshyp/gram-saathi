import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { Square, Volume2 } from "lucide-react";
import type { Provenance } from "@/lib/case/types";
import { say, stopSpeaking, subscribeSpeech, speechSnapshot } from "@/lib/case/speech";
import { useCase } from "@/lib/case/store";
import { cn } from "@/lib/utils";

export function Panel({ title, icon, action, className, children }: { title?: ReactNode; icon?: ReactNode; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("rounded-3xl border border-border bg-card p-5 shadow-soft md:p-6", className)}>
      {(title || action) && (
        <header className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h3 className="flex min-w-0 items-center gap-2.5 font-display text-lg font-semibold">
            {icon && <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-primary">{icon}</span>}
            <span className="truncate">{title}</span>
          </h3>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHead({ kicker, title, sub, right }: { kicker: string; title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
      <div className="min-w-0">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">{kicker}</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
        {sub && <p className="mt-2 max-w-2xl text-muted-foreground">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function TextInput({ label, value, onChange, placeholder, type = "text", hint, badge, className }: { label: string; value: string | number; onChange: (v: string) => void; placeholder?: string; type?: string; hint?: string; badge?: ReactNode; className?: string }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="flex items-center justify-between gap-2 text-sm font-medium">
        {label}
        {badge}
      </span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base outline-none transition-colors focus:border-primary"
      />
      {hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string | undefined }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className={cn("flex w-full items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-colors", checked ? "border-primary bg-secondary" : "border-border bg-background hover:border-primary/40")} aria-pressed={checked}>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>}
      </span>
      <span className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", checked ? "bg-primary" : "bg-input")}>
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-card shadow transition-all", checked ? "left-[22px]" : "left-0.5")} />
      </span>
    </button>
  );
}

const PROV: Record<Provenance, { label: string; cls: string }> = {
  empty: { label: "empty", cls: "border-border text-muted-foreground" },
  self: { label: "self-declared", cls: "border-primary/30 bg-secondary text-primary" },
  extracted: { label: "AI read · check", cls: "border-warn/50 bg-warn/15 text-foreground" },
  confirmed: { label: "user confirmed", cls: "border-ok/40 bg-ok/15 text-primary" },
};
export function ProvBadge({ p, confidence }: { p: Provenance; confidence?: number | undefined }) {
  const x = PROV[p];
  return (
    <span className={cn("whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide", x.cls)}>
      {x.label}
      {p === "extracted" && confidence !== undefined ? ` ${Math.round(confidence * 100)}%` : ""}
    </span>
  );
}

export function SpeakButton({ text, className }: { text: string; className?: string }) {
  const { lang, t } = useCase();
  const speaking = useSyncExternalStore(subscribeSpeech, speechSnapshot, () => false);
  useEffect(() => () => stopSpeaking(), [text, lang]);
  return (
    <button type="button" aria-pressed={speaking} onClick={() => speaking ? stopSpeaking() : say(text, lang)} className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-semibold transition-colors hover:border-primary hover:text-primary", className)}>
      {speaking ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />} {speaking ? (lang === "hi" ? "रोकें" : "Stop reading") : t("readAloud")}
    </button>
  );
}

export function askSaathi(text: string) {
  window.dispatchEvent(new CustomEvent("saathi:ask", { detail: text }));
}

export function Stat({ label, value, tone = "default" }: { label: string; value: ReactNode; tone?: "default" | "good" | "bad" | "warn" }) {
  return (
    <div className="rounded-2xl border border-border bg-background p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 font-display text-2xl font-bold tracking-tight", tone === "good" && "text-primary", tone === "bad" && "text-destructive", tone === "warn" && "text-clay")}>{value}</p>
    </div>
  );
}

/** Inline bilingual copy: L("Save", "सेव करें"). */
export function useL() {
  const { lang } = useCase();
  return (en: string, hi: string) => (lang === "hi" ? hi : en);
}

export function SelectInput<T extends string>({ label, value, onChange, options, className }: { label: string; value: T; onChange: (v: T) => void; options: readonly { value: T; label: string }[]; className?: string }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="text-sm font-medium">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="mt-1.5 h-12 w-full rounded-xl border border-input bg-background px-3 text-base outline-none focus:border-primary">
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

export function NumInput({ label, value, onChange, hint, prefix, className, step }: { label: string; value: number; onChange: (v: number) => void; hint?: string; prefix?: string; className?: string; step?: number }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="text-sm font-medium">{label}</span>
      <span className="mt-1.5 flex h-12 items-center rounded-xl border border-input bg-background px-3.5 focus-within:border-primary">
        {prefix && <span className="mr-1.5 text-muted-foreground">{prefix}</span>}
        <input type="number" inputMode="decimal" min={0} step={step ?? 1} value={Number.isFinite(value) ? value : 0} onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))} className="h-full w-full min-w-0 bg-transparent text-base outline-none" />
      </span>
      {hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function Btn({ children, onClick, variant = "primary", className, disabled, type = "button" }: { children: ReactNode; onClick?: () => void; variant?: "primary" | "outline" | "ghost" | "dark"; className?: string; disabled?: boolean; type?: "button" | "submit" }) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-primary text-primary-foreground hover:bg-primary/90",
        variant === "outline" && "border border-border bg-background hover:border-primary hover:text-primary",
        variant === "ghost" && "hover:bg-secondary",
        variant === "dark" && "bg-forest text-forest-foreground hover:bg-forest/90",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Pill({ children, tone = "default", className }: { children: ReactNode; tone?: "default" | "high" | "medium" | "low" | "good"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide",
        tone === "default" && "border-border text-muted-foreground",
        tone === "high" && "border-destructive/40 bg-destructive/10 text-destructive",
        tone === "medium" && "border-warn/50 bg-warn/15 text-foreground",
        tone === "low" && "border-border bg-muted text-muted-foreground",
        tone === "good" && "border-ok/40 bg-ok/15 text-primary",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Disclaimer({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-primary/30 bg-secondary/50 px-4 py-3 text-xs leading-relaxed text-secondary-foreground">{children}</p>;
}