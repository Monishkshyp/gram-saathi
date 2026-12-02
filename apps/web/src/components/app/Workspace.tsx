import { useState } from "react";
import { AlertTriangle, Check, LayoutDashboard, LogOut, Users } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { AppLink, type Tab } from "@/components/nav";
import { detectIssues } from "@/lib/case/issues";
import { MODULES, completion, moduleDone } from "@/lib/case/progress";
import { STATES } from "@/lib/case/states";
import { useCase } from "@/lib/case/store";
import type { StateCode } from "@/lib/case/types";
import { cn } from "@/lib/utils";
import { PageHead, Panel } from "./ui";
import { JourneyGrid, NextStepCard, PATHS, STEP, StepFooter } from "./journey";
import { CaseSwitcher } from "./CaseSwitcher";
import { AccountPanel } from "./AccountPanel";
import { ScanModule } from "./modules/Scan";
import { FamilyModule } from "./modules/Family";
import { IssuesModule } from "./modules/Issues";
import { GraphModule } from "./modules/Graph";
import { RoadmapModule } from "./modules/Roadmap";
import { SchemesModule } from "./modules/Schemes";
import { MoneyModule } from "./modules/Money";
import { ValueModule } from "./modules/Value";
import { ApproveModule } from "./modules/Approve";
import type { ModuleId } from "@/lib/case/progress";
import { LanguageSelect } from "@/components/shared/LanguageSelect";

const SCREENS: Record<ModuleId, () => React.JSX.Element> = {
  scan: ScanModule,
  family: FamilyModule,
  issues: IssuesModule,
  graph: GraphModule,
  roadmap: RoadmapModule,
  schemes: SchemesModule,
  money: MoneyModule,
  value: ValueModule,
  approve: ApproveModule,
};

export function Workspace({ tab }: { tab: Tab }) {
  const { ready, mode, user, c, update, t, lang, signOut, saveState, retrySave, helper } = useCase();
  const [showAccount, setShowAccount] = useState(false);
  if (!ready) return <div className="min-h-screen" />;
  if (!user)
    return (
      <div className="grid min-h-screen place-items-center px-5 text-center">
        <div>
          <h1 className="font-display text-4xl font-bold">{lang === "hi" ? "पहले लॉगिन करें" : "Log in to open your case"}</h1>
          <div className="mt-6 flex justify-center gap-3">
            <AppLink dest={{ to: "/login" }} className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground">{t("login")}</AppLink>
            <AppLink dest={{ to: "/login", guest: true }} className="rounded-full border border-border px-6 py-3 font-semibold">{t("guest")}</AppLink>
          </div>
        </div>
      </div>
    );

  const hi = lang === "hi";
  const done = moduleDone(c);
  const pct = completion(c);
  const issues = detectIssues(c);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="print:hidden border-b border-sidebar-border bg-sidebar p-4 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <AppLink dest={{ to: "/" }} className="flex items-center gap-2 px-2 font-display text-lg font-bold">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground">स</span> GramSaathi
        </AppLink>
        <nav className="mt-6 flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label={hi ? "मुख्य मेनू" : "Main menu"}>
          <AppLink dest={{ to: "/app", tab: "overview" }} className={cn("flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold", tab === "overview" ? "bg-primary text-primary-foreground" : "hover:bg-sidebar-accent")}>
            <LayoutDashboard className="h-4 w-4" /> {hi ? "मेरा अगला कदम" : "My next step"}
          </AppLink>
          {PATHS.map((p) => (
            <div key={p.id} className="flex shrink-0 gap-1 lg:mt-4 lg:flex-col">
              <p className="hidden px-3 pb-1 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground lg:block">{hi ? p.hi : p.en}</p>
              {p.steps.map((id) => {
                const S = STEP[id];
                return (
                  <AppLink key={id} dest={{ to: "/app", tab: id }} className={cn("flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium", tab === id ? "bg-primary text-primary-foreground" : "hover:bg-sidebar-accent")}>
                    {done[id] ? <Check className="h-4 w-4 shrink-0 text-ok" aria-label={hi ? "पूरा" : "done"} /> : <S.Icon className="h-4 w-4 shrink-0 opacity-70" />}
                    {t(id)}
                  </AppLink>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      <main className="p-4 md:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card px-4 py-2 shadow-soft md:rounded-full">
          <span className="text-sm text-muted-foreground">{user.name}
            {mode === "account" && (
              <span className="ml-2 text-xs" role="status">
                {saveState === "saving" ? "· Saving…" : saveState === "error" ? "" : saveState === "saved" ? "· Saved" : ""}
                {saveState === "error" && <button onClick={retrySave} className="font-semibold text-destructive underline">· Not saved — retry</button>}
              </span>
            )}
          </span>
          <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
            <select value={c.jurisdiction} onChange={(e) => update((d) => ({ ...d, jurisdiction: e.target.value as StateCode }))} className="h-9 max-w-full rounded-full border border-input bg-background px-3 text-sm" aria-label={t("state")}>
              {Object.values(STATES).map((s) => (
                <option key={s.code} value={s.code}>{lang === "hi" ? s.nameHi : s.name}{s.status === "needs-verification" ? " (beta)" : ""}</option>
              ))}
            </select>
            <LanguageSelect />
            {(mode === "guest" || helper?.enabled) && <Link to="/helper" data-testid="families-link" className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-3 text-sm"><Users className="h-3.5 w-3.5" /> {lang === "hi" ? "सभी परिवार" : "All families"}</Link>}
            {mode === "account" && <button onClick={() => setShowAccount((v) => !v)} aria-expanded={showAccount} data-testid="account-toggle" className="inline-flex h-9 items-center rounded-full border border-border px-3 text-sm">{lang === "hi" ? "खाता और गोपनीयता" : "Account and privacy"}</button>}
            <button onClick={() => void signOut()} className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-3 text-sm"><LogOut className="h-3.5 w-3.5" /> {t("logout")}</button>
          </div>
        </div>

        {lang !== "en" && lang !== "hi" && (
          <p className="mb-5 text-xs text-muted-foreground">
            Regional-language preview: navigation and key labels are translated; some detailed guidance still appears in English or Hindi.
          </p>
        )}

        {showAccount && mode === "account" && <AccountPanel onClose={() => setShowAccount(false)} />}
        <CaseSwitcher />
        <PageHead
          kicker={`${STATES[c.jurisdiction].recordName} · ${t("progress")} ${pct}%`}
          title={tab === "overview" ? t("dashboard") : t(tab)}
          right={mode === "guest" ? <span className="rounded-full border border-dashed border-border px-4 py-2 text-xs text-muted-foreground">Sample data · not saved</span> : undefined}
        />

        <div className="mb-6 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>

        {tab === "overview" ? (
          <>
            <NextStepCard done={done} hi={hi} />
            <JourneyGrid done={done} hi={hi} />
            {issues.length > 0 && (
              <div className="mt-8">
                <Panel title={`${t("issues")} (${issues.length})`} icon={<AlertTriangle className="h-4 w-4" />}>
                  <ul className="space-y-3">
                    {issues.map((i) => (
                      <li key={i.id} className="rounded-2xl border border-border bg-background p-4">
                        <p className="font-semibold">{i.title}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{i.detail}</p>
                        <p className="mt-2 text-sm text-primary">→ {i.action}</p>
                      </li>
                    ))}
                  </ul>
                </Panel>
              </div>
            )}
          </>
        ) : (
          (() => {
            const Screen = SCREENS[tab];
            return (
              <>
                <Screen />
                <StepFooter tab={tab} hi={hi} />
              </>
            );
          })()
        )}
      </main>
    </div>
  );
}