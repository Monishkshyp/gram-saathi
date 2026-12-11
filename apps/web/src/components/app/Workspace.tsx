import { useState } from "react";
import { AlertTriangle, Check, Eye, Mic, Volume2, FileScan, FileText, Handshake, Home as HomeIcon, LayoutDashboard, LogOut, Menu, MoreHorizontal, Route, Scale, Users, X } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { AppLink, useGo, type Tab } from "@/components/nav";
import { listen, say, stopSpeaking, voiceSupported } from "@/lib/case/speech";
import { detectIssues, issueHi } from "@/lib/case/issues";
import { MODULES, completion, moduleDone } from "@/lib/case/progress";
import { STATES } from "@/lib/case/states";
import { useCase } from "@/lib/case/store";
import type { StateCode } from "@/lib/case/types";
import { cn } from "@/lib/utils";
import { PageHead, Panel, SpeakButton } from "./ui";
import { JourneyGrid, NextStepCard, PATHS, STEP, StepFooter } from "./journey";
import { CaseSwitcher } from "./CaseSwitcher";
import { SaathiGuide } from "./SaathiGuide";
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  if (!ready) return <div className="min-h-screen" />;
  if (!user) return <StartScreen hi={lang === "hi"} />;

  const hi = lang === "hi";
  const done = moduleDone(c);
  const pct = completion(c);
  const issues = detectIssues(c);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="hidden print:hidden border-sidebar-border bg-sidebar p-4 lg:sticky lg:top-0 lg:block lg:h-screen lg:border-r">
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

      <main className="p-4 pb-48 sm:pb-72 md:p-8 md:pb-72 lg:pb-48">
        <div className="-mx-4 -mt-4 mb-4 flex items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur lg:hidden print:hidden" data-testid="phone-topbar">
          <AppLink dest={{ to: "/" }} className="flex items-center gap-2 font-display text-lg font-bold">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground">स</span> GramSaathi
          </AppLink>
          <button onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} aria-controls="settings-bar" data-testid="menu-toggle" className="inline-flex h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-semibold">
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />} {hi ? "मेनू" : "Menu"}
          </button>
        </div>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card px-4 py-2 shadow-soft md:rounded-full">
          <span className="text-sm text-muted-foreground">{user.name}
            {mode === "account" && (
              <span className="ml-2 text-xs" role="status">
                {saveState === "saving" ? "· Saving…" : saveState === "error" ? "" : saveState === "saved" ? "· Saved" : ""}
                {saveState === "error" && <button onClick={retrySave} className="font-semibold text-destructive underline">· Not saved — retry</button>}
              </span>
            )}
          </span>
          <div id="settings-bar" className={cn("w-full flex-wrap items-center gap-2 md:w-auto lg:flex", menuOpen ? "flex" : "hidden")}>
            <select value={c.jurisdiction} onChange={(e) => update((d) => ({ ...d, jurisdiction: e.target.value as StateCode }))} className="h-9 max-w-full rounded-full border border-input bg-background px-3 text-sm" aria-label={t("state")}>
              {Object.values(STATES).map((s) => (
                <option key={s.code} value={s.code}>{lang === "hi" ? s.nameHi : s.name}{s.status === "needs-verification" ? " (beta)" : ""}</option>
              ))}
            </select>
            <LanguageSelect />
            <Link to="/check" data-testid="proof-link" className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-3 text-sm"><Scale className="h-3.5 w-3.5" /> {lang === "hi" ? "रिकॉर्ड जाँच" : "Record check"}</Link>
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
          right={<div className="flex flex-wrap items-center gap-2">
            <SpeakButton text={pageSpeech(tab, hi, done, issues.length)} className="h-11 px-4 text-sm" />
            {mode === "guest" && <span className="rounded-full border border-dashed border-border px-4 py-2 text-xs text-muted-foreground">Sample data · not saved</span>}
          </div>}
        />

        <div className="mb-6 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>

        {tab === "overview" ? (
          <>
            <NextStepCard done={done} hi={hi} />
            {issues.length > 0 && (
              <div className="mb-8">
                <Panel title={`${t("issues")} (${issues.length})`} icon={<AlertTriangle className="h-4 w-4" />} action={<AppLink dest={{ to: "/app", tab: "issues" }} className="inline-flex h-10 items-center rounded-full border border-border px-4 text-sm font-semibold hover:border-primary">{hi ? "सब देखें" : "See all"}</AppLink>}>
                  <ul className="space-y-3">
                    {issues.slice(0, 3).map((i) => (
                      <li key={i.id} className="rounded-2xl border border-border bg-background p-4">
                        <p className="font-semibold">{hi ? issueHi(i.id)?.title ?? i.title : i.title}</p>
                        <p className="mt-1 text-sm text-primary">→ {hi ? issueHi(i.id)?.action ?? i.action : i.action}</p>
                      </li>
                    ))}
                  </ul>
                </Panel>
              </div>
            )}
            <Link to="/check" data-testid="proof-card" className="mb-8 flex items-center gap-4 rounded-[1.5rem] border border-border bg-card p-5 hover:border-primary">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-secondary text-primary"><Scale className="h-6 w-6" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-xl font-bold">{hi ? "रिकॉर्ड का हिसाब जाँचें" : "Check the record adds up"}</span>
                <span className="block text-sm text-muted-foreground">{hi ? "नामांतरण में हर वारिस को सही हिस्सा मिला या नहीं — क़ानून के नियम से, हिसाब के साथ।" : "Did every heir get the right share in the mutation? Checked against the law, with the working shown."}</span>
              </span>
            </Link>
            <JourneyGrid done={done} hi={hi} />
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
      <SaathiGuide tab={tab} />
      <PhoneTabs tab={tab} hi={hi} t={t} done={done} moreOpen={moreOpen} setMoreOpen={setMoreOpen} />
    </div>
  );
}

/** Words read out by the speaker button at the top of each screen. */
function pageSpeech(tab: Tab, hi: boolean, done: Record<ModuleId, boolean>, problems: number): string {
  if (tab === "overview") {
    const n = MODULES.find((m) => !done[m]);
    const p = problems ? (hi ? `आपके केस में ${problems} रुकावटें हैं। ` : `Your case has ${problems} problems to sort out. `) : "";
    if (!n) return p + (hi ? "सब कदम पूरे हैं। अब केस पैकेट प्रिंट या शेयर करें।" : "All steps are done. Print or share the case packet.");
    const s = STEP[n];
    return p + (hi ? `आपका अगला कदम: ${s.hi}। ${s.hintHi}` : `Your next step: ${s.en}. ${s.hintEn}`);
  }
  const s = STEP[tab];
  return hi ? `${s.hi}। ${s.hintHi}` : `${s.en}. ${s.hintEn}`;
}

const MAIN_TABS: ModuleId[] = ["scan", "family", "roadmap"];

/** Phones: four big tabs at the bottom (home, record, family, next steps) and everything else under "More". */
function PhoneTabs({ tab, hi, t, done, moreOpen, setMoreOpen }: { tab: Tab; hi: boolean; t: (k: any) => string; done: Record<ModuleId, boolean>; moreOpen: boolean; setMoreOpen: (v: boolean) => void }) {
  const icons: Record<string, React.ComponentType<{ className?: string }>> = { scan: FileScan, family: Users, roadmap: Route };
  const rest = MODULES.filter((m) => !MAIN_TABS.includes(m));
  const inMore = rest.includes(tab as ModuleId);
  const item = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[12px] font-semibold";
  return (
    <>
      {moreOpen && (
        <div className="fixed inset-x-0 bottom-[76px] z-50 mx-3 rounded-3xl border border-border bg-card p-3 shadow-soft lg:hidden" data-testid="more-sheet">
          <ul className="grid grid-cols-2 gap-2">
            {rest.map((m) => {
              const S = STEP[m];
              return (
                <li key={m}>
                  <AppLink dest={{ to: "/app", tab: m }} onClick={() => setMoreOpen(false)} className={cn("flex min-h-14 items-center gap-2 rounded-2xl border px-3 text-sm font-semibold", tab === m ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                    {done[m] ? <Check className="h-4 w-4 shrink-0" /> : <S.Icon className="h-4 w-4 shrink-0" />} {t(m)}
                  </AppLink>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <nav aria-label={hi ? "मुख्य टैब" : "Main tabs"} data-testid="phone-tabs" className="fixed inset-x-0 bottom-0 z-40 flex gap-1 border-t border-border bg-card/95 px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 backdrop-blur lg:hidden print:hidden">
        <AppLink dest={{ to: "/app", tab: "overview" }} onClick={() => setMoreOpen(false)} className={cn(item, tab === "overview" ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
          <HomeIcon className="h-5 w-5" /> {hi ? "होम" : "Home"}
        </AppLink>
        {MAIN_TABS.map((m) => {
          const I = icons[m]!;
          return (
            <AppLink key={m} dest={{ to: "/app", tab: m }} onClick={() => setMoreOpen(false)} className={cn(item, tab === m ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
              <I className="h-5 w-5" /> {t(m)}
            </AppLink>
          );
        })}
        <button onClick={() => setMoreOpen(!moreOpen)} aria-expanded={moreOpen} className={cn(item, inMore || moreOpen ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
          <MoreHorizontal className="h-5 w-5" /> {hi ? "और" : "More"}
        </button>
      </nav>
    </>
  );
}

/** Before sign-in: two big, honest choices instead of a login wall. */
function StartScreen({ hi }: { hi: boolean }) {
  const tile = "flex w-full items-center gap-4 rounded-3xl border-2 p-5 text-left transition hover:-translate-y-0.5";
  const { lang } = useCase();
  const go = useGo();
  const [listening, setListening] = useState(false);
  const intro = hi ? "नमस्ते, मैं साथी हूँ। पहले देखना है कि यह कैसे काम करता है, तो “देखें” बोलें। अपना केस शुरू करना है, तो “शुरू” बोलें।" : "Hello, I am Saathi. To see how it works, say “see”. To start your own case, say “start”.";
  const hear = () => {
    stopSpeaking();
    const stop = listen(lang, (t) => {
      if (/(देख|नमूना|डेमो|see|sample|demo)/i.test(t)) go({ to: "/login", guest: true });
      else if (/(शुरू|अपना|मेरा|start|my own|login)/i.test(t)) go({ to: "/login" });
      else say(hi ? "माफ़ कीजिए, समझ नहीं पाया। “देखें” या “शुरू” बोलें।" : "Sorry, I did not catch that. Say “see” or “start”.", lang);
    }, () => setListening(false), () => setListening(false));
    setListening(!!stop);
  };
  return (
    <div className="grid min-h-screen place-items-center px-5 py-10" data-testid="start-screen">
      <div className="w-full max-w-lg">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary font-display text-xl font-bold text-primary-foreground" aria-hidden>स</span>
        <h1 className="mt-5 font-display text-4xl font-bold leading-tight">{hi ? "आप क्या करना चाहते हैं?" : "What would you like to do?"}</h1>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={() => say(intro, lang)} className="inline-flex h-12 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold"><Volume2 className="h-4 w-4" /> {hi ? "सुनें" : "Listen"}</button>
          {voiceSupported() && <button onClick={hear} aria-pressed={listening} className="inline-flex h-12 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold"><Mic className="h-4 w-4" /> {listening ? (hi ? "सुन रहा हूँ…" : "Listening…") : hi ? "बोलकर बताएँ" : "Tell me by voice"}</button>}
        </div>
        <div className="mt-7 grid gap-3">
          <AppLink dest={{ to: "/login", guest: true }} className={cn(tile, "border-primary bg-primary text-primary-foreground")}>
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary-foreground/15"><Eye className="h-7 w-7" /></span>
            <span><span className="block text-xl font-bold">{hi ? "पहले देखें कैसे काम करता है" : "See how it works first"}</span><span className="block text-sm opacity-85">{hi ? "एक नमूना परिवार का केस। साइन इन की ज़रूरत नहीं।" : "A sample family's case. No sign-in needed."}</span></span>
          </AppLink>
          <AppLink dest={{ to: "/login" }} className={cn(tile, "border-border bg-card")}>
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-secondary text-primary"><FileText className="h-7 w-7" /></span>
            <span><span className="block text-xl font-bold">{hi ? "अपने परिवार का केस शुरू करें" : "Start my family's case"}</span><span className="block text-sm text-muted-foreground">{hi ? "मुफ़्त। ईमेल से साइन इन करें ताकि आपके काग़ज़ सिर्फ़ आप देख सकें।" : "Free. Sign in with email so only you can see your papers."}</span></span>
          </AppLink>
          <Link to="/helper" className={cn(tile, "border-border bg-card")}>
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-secondary text-primary"><Handshake className="h-7 w-7" /></span>
            <span><span className="block text-xl font-bold">{hi ? "मैं परिवारों की मदद करता/करती हूँ" : "I help families"}</span><span className="block text-sm text-muted-foreground">{hi ? "CSC संचालक या साथी मित्र: कई परिवारों के केस।" : "CSC operator or Saathi Mitra: many families' cases."}</span></span>
          </Link>
        </div>
      </div>
    </div>
  );
}
