import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useWorkspaceViewport } from "./useWorkspaceViewport";
import { MobileNavigationPanel } from "./MobileNavigationPanel";
import { Check, Eye, Mic, Volume2, FileScan, FileText, Handshake, Home as HomeIcon, LayoutDashboard, LockKeyhole, ArrowRight, House, ShieldCheck, LogOut, Menu, MoreHorizontal, MessageCircle, Scale, Users } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { AppLink, useGo, NavigationGuard, type Dest, type Tab } from "@/components/nav";
import { listen, say, stopSpeaking, voiceSupported } from "@/lib/case/speech";
import { detectIssues } from "@/lib/case/issues";
import { MODULES } from "@/lib/case/progress";
import { STATES } from "@/lib/case/states";
import { useCase } from "@/lib/case/store";
import type { StateCode } from "@/lib/case/types";
import { cn } from "@/lib/utils";
import { PageHead, SpeakButton } from "./ui";
import { LandJourney, HomePlanning, STEP, StepFooter, label } from "./journey";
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
import { LAND_STEPS, isLandStep, journeyDone, prerequisite, type LandStep } from "@/lib/case/journey";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import "./journey.css";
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
  useWorkspaceViewport();
  const { ready, mode, user, cases, caseId, c, update, t, lang, signOut, saveState, retrySave, helper } = useCase();
  const go = useGo();
  const gateTrigger = useRef<HTMLElement | null>(null);
  const [path, setPath] = useState<"land" | "home">("land");
  const [gate, setGate] = useState<{ destination: ModuleId; need: LandStep } | null>(null);
  const blocked = prerequisite(c, tab);
  useEffect(() => { setGate(blocked && tab !== "overview" ? { destination: tab, need: blocked } : null); }, [blocked, tab, caseId]);
  const [showAccount, setShowAccount] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [phone, setPhone] = useState(() => window.matchMedia("(max-width: 1023px)").matches);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 1023px)");
    const resize = () => { setPhone(query.matches); setMenuOpen(false); setMoreOpen(false); };
    query.addEventListener("change", resize);
    return () => query.removeEventListener("change", resize);
  }, []);
  useEffect(() => { setMenuOpen(false); setMoreOpen(false); }, [tab, caseId]);
  if (!ready) return <div className="min-h-screen" />;
  if (!user) return <StartScreen hi={lang === "hi"} />;

  const hi = lang === "hi";
  const done = journeyDone(c);
  const landComplete = LAND_STEPS.every(step => done[step]);
  const home = tab === "overview" ? path === "home" : !isLandStep(tab);
  const caseName = cases.find(x => x.id === caseId)?.name ?? (mode === "guest" ? "Sample family" : "My case");
  const openHome = () => { setPath("home"); void go({ to: "/app", tab: "overview" }); };
  const guard = (dest: Dest) => {
    if (dest.to !== "/app" || !dest.tab || dest.tab === "overview") return true;
    const need = prerequisite(c, dest.tab);
    if (!need) return true;
    gateTrigger.current = moreOpen ? document.getElementById("phone-more-trigger") : document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setMoreOpen(false);
    setMenuOpen(false);
    setGate({ destination: dest.tab, need });
    return false;
  };
  const issues = detectIssues(c);
  const settings = (
          <div id="settings-bar" className="workspace-menu-controls flex flex-wrap items-center gap-2">
            <label className="workspace-setting-label"><span className={phone ? "workspace-setting-caption" : "sr-only"}>{t("state")}</span><select value={c.jurisdiction} onChange={(e) => update((d) => ({ ...d, jurisdiction: e.target.value as StateCode }))} className="h-9 max-w-full rounded-full border border-input bg-background px-3 text-sm" aria-label={t("state")}>
              {Object.values(STATES).map((s) => (
                <option key={s.code} value={s.code}>{lang === "hi" ? s.nameHi : s.name}{s.status === "needs-verification" ? " (beta)" : ""}</option>
              ))}
            </select></label>
            <LanguageSelect label={phone ? hi ? "भाषा" : "Language" : undefined} />
            <Link to="/check" data-testid="proof-link" className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-3 text-sm"><Scale className="h-3.5 w-3.5" /> {lang === "hi" ? "रिकॉर्ड जाँच" : "Record check"}</Link>
            {(mode === "guest" || helper?.enabled) && <Link to="/helper" data-testid="families-link" className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-3 text-sm"><Users className="h-3.5 w-3.5" /> {lang === "hi" ? "सभी परिवार" : "All families"}</Link>}
            {mode === "account" && <button onClick={() => { setMenuOpen(false); setShowAccount((v) => !v); }} aria-expanded={showAccount} data-testid="account-toggle" className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-3 text-sm"><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />{lang === "hi" ? "खाता और गोपनीयता" : "Account and privacy"}</button>}
            <button onClick={() => { setMenuOpen(false); void signOut(); }} className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-3 text-sm"><LogOut className="h-3.5 w-3.5" /> {t("logout")}</button>
          </div>
  );

  return (
    <NavigationGuard.Provider value={guard}>
    <div className="journey-workspace min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="journey-sidebar hidden print:hidden lg:flex">
        <AppLink dest={{ to: "/" }} className="journey-brand"><span>स</span><div>Gram Saathi<small>{hi ? "आपकी ज़मीन। आपका अगला कदम।" : "Your land. Your next step."}</small></div></AppLink>
        <div className="journey-case"><p>{hi ? "आपका केस" : "CURRENT CASE"}</p><strong>{caseName}</strong><span>{STATES[c.jurisdiction].recordName} · {hi ? STATES[c.jurisdiction].nameHi : STATES[c.jurisdiction].name}</span></div>
        <AppLink dest={{ to: "/app", tab: "overview" }} onClick={() => setPath("land")} className={cn("journey-overview-link", tab === "overview" && !home && "active")}><LayoutDashboard className="h-4 w-4" />{hi ? "केस का सारांश" : "Case overview"}</AppLink>
        <nav className="journey-side-steps" aria-label={hi ? "ज़मीन की समीक्षा के कदम" : "Land review steps"}><h2>{hi ? "मेरी ज़मीन समझें" : "Understand my land"}</h2>{LAND_STEPS.map((id, i) => {
          const locked = !!prerequisite(c, id), current = !done[id] && !locked;
          return <AppLink key={id} dest={{ to: "/app", tab: id }} className={cn("journey-side-step", done[id] && "done", current && "current", tab === id && "active", locked && "locked")}><span className="side-node" aria-hidden="true">{done[id] ? <Check className="h-3 w-3" /> : i + 1}</span><span>{label(STEP[id], hi)}<small>{tab === id ? hi ? "आप इस पेज पर हैं" : "Current page" : done[id] ? hi ? "पूरा" : "Completed" : current ? hi ? "आगे बढ़ने के लिए तैयार" : "Ready to continue" : hi ? "पहले पिछला कदम पूरा करें" : "Complete earlier step"}</small></span>{locked && <LockKeyhole className="ml-auto h-3.5 w-3.5 shrink-0" />}</AppLink>;
        })}</nav>
        <button className="journey-home-link" onClick={openHome}><House className="h-5 w-5" /><span>{hi ? "मेरे घर की योजना" : "Plan my home"}<small>{hi ? "आवास सहायता और बजट" : "Housing support & budget"}</small></span><ArrowRight className="ml-auto h-4 w-4" /></button>
        <p className="journey-side-note"><ShieldCheck className="h-4 w-4 shrink-0" />{hi ? "आपकी जानकारी आपके केस में रहती है। क्या साझा करना है, आप तय करते हैं।" : "Your details stay in your case. You decide what to share."}</p>
      </aside>

      <main className="journey-main min-w-0 p-4 md:p-8">
        <div className="-mx-4 -mt-4 mb-4 flex items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur lg:hidden print:hidden" data-testid="phone-topbar">
          <AppLink dest={{ to: "/" }} className="flex min-w-0 items-center gap-2 font-display text-base font-bold">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground">स</span> GramSaathi
          </AppLink>
          <div className="flex shrink-0 items-center gap-1.5">
          <button className="workspace-ask-action" aria-label="Open Sahayak" data-testid="workspace-ask" onClick={() => window.dispatchEvent(new CustomEvent("saathi:ask"))}><MessageCircle aria-hidden="true" /></button>
          <Dialog open={menuOpen} onOpenChange={open => { setMenuOpen(open); if (open) setMoreOpen(false); }}>
            <DialogTrigger asChild><button aria-haspopup="dialog" data-testid="menu-toggle" className="inline-flex h-11 items-center gap-2 rounded-full border border-border px-3 text-sm font-semibold">
              <Menu className="h-4 w-4" aria-hidden="true" /> {hi ? "मेनू" : "Menu"}
            </button></DialogTrigger>
            {phone && <MobileNavigationPanel title={hi ? "सेटिंग और खाता" : "Settings and account"} description={hi ? "भाषा, राज्य और अपना खाता चुनें।" : "Your language, state and account."} hi={hi} testId="menu-sheet">
              {settings}
            </MobileNavigationPanel>}
          </Dialog>
          </div>
        </div>
        <div className="journey-settings mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <span className="text-sm text-muted-foreground">{user.name}
            {mode === "account" && (
              <span className="ml-2 text-xs" role="status">
                {saveState === "saving" ? "· Saving…" : saveState === "error" ? "" : saveState === "saved" ? "· Saved" : ""}
                {saveState === "error" && <button onClick={retrySave} className="font-semibold text-destructive underline">· Not saved — retry</button>}
              </span>
            )}
          </span>
          {!phone && settings}
        </div>

        {lang !== "en" && lang !== "hi" && (
          <p className="mb-5 text-xs text-muted-foreground">
            Regional-language preview: navigation and key labels are translated; some detailed guidance still appears in English or Hindi.
          </p>
        )}

        {showAccount && mode === "account" && <AccountPanel onClose={() => setShowAccount(false)} />}
        <CaseSwitcher />
        <nav className="journey-goals" aria-label={hi ? "अपना उद्देश्य चुनें" : "Choose your goal"}>
          <button onClick={() => { setPath("land"); void go({ to: "/app", tab: "overview" }); }} aria-pressed={!home}><FileText className="h-5 w-5 shrink-0" /><span>{hi ? "मेरी ज़मीन समझें" : "Understand my land"}<small>{hi ? "काग़ज़, परिवार और अगले कदम" : "Documents, family & next steps"}</small></span></button>
          <button onClick={openHome} aria-pressed={home} className="home-goal"><House className="h-5 w-5 shrink-0" /><span>{hi ? "मेरे घर की योजना" : "Plan my home"}<small>{hi ? "आवास सहायता और बजट" : "Housing support & budget"}</small></span></button>
        </nav>
        <nav aria-label={hi ? "आप यहाँ हैं" : "You are here"} className="journey-breadcrumb"><AppLink dest={{ to: "/app", tab: "overview" }}>{hi ? "केस का सारांश" : "Case overview"}</AppLink><span>/</span><span>{home ? hi ? "मेरे घर की योजना" : "Plan my home" : hi ? "मेरी ज़मीन समझें" : "Understand my land"}</span>{tab !== "overview" && <><span>/</span><span>{label(STEP[tab], hi)}</span></>}</nav>
        <PageHead
          kicker={tab !== "overview" && isLandStep(tab) ? hi ? `कदम ${LAND_STEPS.indexOf(tab) + 1} / 5 · ${done[tab] ? "पूरा" : "मौजूदा कदम"}` : `STEP ${LAND_STEPS.indexOf(tab) + 1} OF 5 · ${done[tab] ? "COMPLETED · AVAILABLE TO REVIEW" : "CURRENT STEP"}` : ""}
          title={tab === "overview" ? home ? hi ? "आपके घर की स्पष्ट योजना।" : "A clearer plan for your home." : landComplete ? hi ? "आपकी ज़मीन की समीक्षा तैयार है।" : "Your land review is ready." : hi ? "आपकी ज़मीन, एक-एक स्पष्ट कदम।" : "Your land, one clear step at a time." : label(STEP[tab], hi)}
          right={<div className="flex flex-wrap items-center gap-2"><SpeakButton text={pageSpeech(tab, hi, done, issues.length)} className="h-11 px-4 text-sm" />{mode === "guest" && <span className="rounded-full border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">{hi ? "नमूना जानकारी · सहेजी नहीं जाती" : "Sample data · not saved"}</span>}</div>}
        />
        {tab === "overview" ? <>
          <p className="journey-intro">{home ? hi ? "आवास सहायता, खर्च और पारिवारिक फैसले समझें। ये साधन ज़मीन की समीक्षा से अलग हैं। आप कहीं से भी शुरू कर सकते हैं।" : "Explore support, costs and family decisions. These tools are separate from your land review, and you can start anywhere." : landComplete ? hi ? "आपने पाँचों कदम जाँच लिए हैं। दफ़्तर जाने की तैयारी के लिए अपनी सूची खोलें।" : "You have reviewed all five steps. Open your checklist to prepare for your office visit." : hi ? "जहाँ छोड़ा था, वहीं से आगे बढ़ें। हर कदम पूरा करने पर अगला कदम खुलेगा।" : "Pick up where you left off. Complete each step to unlock the next."}</p>
          {home ? <HomePlanning hi={hi} /> : <LandJourney key={caseId ?? "guest"} done={done} hi={hi} onHome={openHome} />}
        </> : blocked ? <section className="journey-locked-page" data-testid="locked-step"><LockKeyhole className="h-6 w-6" /><h2>{hi ? `पहले ${STEP[blocked].hi} पूरा करें` : `Complete ${STEP[blocked].en} first`}</h2><p>{hi ? "हर कदम की जानकारी अगले कदम के लिए ज़रूरी है।" : "Each completed step gives us the information needed for the next one."}</p><AppLink dest={{ to: "/app", tab: blocked }} className="journey-primary">{hi ? STEP[blocked].hi : `Go to ${STEP[blocked].en}`} <ArrowRight className="h-4 w-4" /></AppLink></section> : (() => { const Screen = SCREENS[tab]; return <><Screen /><StepFooter tab={tab} hi={hi} done={done} /></>; })()}
        <div className="journey-guide-slot"><SaathiGuide tab={blocked ? "overview" : tab} /></div>
        <footer className="journey-page-footer"><span>{hi ? "तैयारी में मदद करने के लिए मार्गदर्शन। आधिकारिक फ़ैसला संबंधित अधिकारी का रहता है।" : "Guidance to help you prepare. Official decisions rest with the relevant authority."}</span><Link to="/check" data-testid="proof-card" className="journey-text-link inline-flex items-center gap-2"><Scale className="h-4 w-4" />{hi ? "रिकॉर्ड का हिसाब जाँचें" : "Check the record adds up"}</Link></footer>

      </main>
      <Dialog open={!!gate} onOpenChange={open => { if (!open) setGate(null); }}><DialogContent onCloseAutoFocus={event => { if (gateTrigger.current?.isConnected) { event.preventDefault(); gateTrigger.current.focus(); } }} className="journey-gate max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl p-7" data-testid="journey-gate">
        <span className="journey-gate-icon"><LockKeyhole className="h-6 w-6" /></span><p className="journey-eyebrow">{hi ? "एक-एक कदम" : "One step at a time"}</p>
        <DialogTitle className="text-2xl leading-tight">{gate && (hi ? `पहले ${STEP[gate.need].hi} पूरा करें` : `Complete ${STEP[gate.need].en} first`)}</DialogTitle>
        <DialogDescription className="leading-relaxed">{gate && (hi ? `${STEP[gate.destination].hi} खोलने के लिए पहले ${STEP[gate.need].hi} पूरा करें। हर कदम की जानकारी अगले कदम के लिए ज़रूरी है।` : `To open ${STEP[gate.destination].en}, finish ${STEP[gate.need].en} first. Each completed step gives us the information needed for the next one.`)}</DialogDescription>
        {gate && <div className="journey-gate-path"><p><span className="h-2 w-2 rounded-full bg-primary" /><strong>{label(STEP[gate.need], hi)}</strong><small>{hi ? "अगला कदम" : "Complete next"}</small></p><p><LockKeyhole className="h-3 w-3" /><span>{label(STEP[gate.destination], hi)}</span><small>{hi ? "इसके बाद खुलेगा" : "Unlocks after"}</small></p></div>}
        <button className="journey-primary w-full" onClick={() => { if (!gate) return; const need = gate.need; setGate(null); void go({ to: "/app", tab: need }); }}>{gate && (hi ? `${STEP[gate.need].hi} पर जाएँ` : `Go to ${STEP[gate.need].en}`)} <ArrowRight className="h-4 w-4" /></button>
        <button className="journey-text-link min-h-11" onClick={() => setGate(null)}>{hi ? "इसी पेज पर रहें" : "Stay on this page"}</button><p className="text-center text-xs leading-relaxed text-muted-foreground">{hi ? "पूरे हो चुके कदम आप कभी भी फिर देख सकते हैं।" : "You can return to completed steps anytime."}</p>
      </DialogContent></Dialog>

      <PhoneTabs tab={tab} hi={hi} moreOpen={moreOpen} setMoreOpen={setMoreOpen} gateOpen={!!gate} />
    </div>
    </NavigationGuard.Provider>
  );
}

/** Words read out by the speaker button at the top of each screen. */
function pageSpeech(tab: Tab, hi: boolean, done: Record<ModuleId, boolean>, problems: number): string {
  if (tab === "overview") {
    const n = LAND_STEPS.find((m) => !done[m]);
    const p = problems ? (hi ? `आपके केस में ${problems} रुकावटें हैं। ` : `Your case has ${problems} problems to sort out. `) : "";
    if (!n) return p + (hi ? "सब कदम पूरे हैं। अब केस पैकेट प्रिंट या शेयर करें।" : "All steps are done. Print or share the case packet.");
    const s = STEP[n];
    return p + (hi ? `आपका अगला कदम: ${s.hi}। ${s.hintHi}` : `Your next step: ${s.en}. ${s.hintEn}`);
  }
  const s = STEP[tab];
  return hi ? `${s.hi}। ${s.hintHi}` : `${s.en}. ${s.hintEn}`;
}

const MAIN_TABS = ["scan", "family"] as const;

/** Equal-sized phone tabs; additional tools open in a modal without moving the page. */
function PhoneTabs({ tab, hi, moreOpen, setMoreOpen, gateOpen }: { tab: Tab; hi: boolean; moreOpen: boolean; setMoreOpen: (v: boolean) => void; gateOpen: boolean }) {
  const icons = { scan: FileScan, family: Users };
  const rest = MODULES.filter(m => !MAIN_TABS.some(main => main === m));
  const inMore = rest.includes(tab as ModuleId);
  const item = "phone-tab";
  return createPortal(<div className="phone-navigation-viewport"><nav aria-label={hi ? "मुख्य टैब" : "Main tabs"} data-testid="phone-tabs" className="phone-tab-bar lg:hidden print:hidden">
    <AppLink dest={{ to: "/app", tab: "overview" }} current={tab === "overview"} className={cn(item, tab === "overview" && "active")}>
      <HomeIcon aria-hidden="true" /><span>{hi ? "होम" : "Home"}</span>
    </AppLink>
    {MAIN_TABS.map(m => {
      const Icon = icons[m as keyof typeof icons];
      return <AppLink key={m} dest={{ to: "/app", tab: m }} ariaLabel={label(STEP[m], hi)} current={tab === m} className={cn(item, tab === m && "active")}>
        <Icon aria-hidden="true" /><span>{hi ? ({scan:"दस्तावेज़",family:"परिवार"}[m]) : ({scan:"Documents",family:"Family"}[m])}</span>
      </AppLink>;
    })}
    <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
      <DialogTrigger asChild><button id="phone-more-trigger" aria-haspopup="dialog" className={cn(item, (inMore || moreOpen) && "active")}>
        <MoreHorizontal aria-hidden="true" /><span>{hi ? "और" : "More"}</span>
      </button></DialogTrigger>
      <MobileNavigationPanel title={hi ? "और साधन" : "More tools"} description={hi ? "ज़मीन की समीक्षा और घर की योजना।" : "Land review and home planning."} hi={hi} testId="more-sheet" suppressRestore={gateOpen}>
        {[["issues", "graph", "roadmap"], ["schemes", "money", "value", "approve"]].map((group, index) => <section key={index}>
          <h3 className="mb-3 text-sm font-semibold">{index === 0 ? hi ? "मेरी ज़मीन समझें" : "Understand my land" : hi ? "मेरे घर की योजना" : "Plan my home"}</h3>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">{group.map(id => {
            const m = id as ModuleId, S = STEP[m];
            return <li key={m}><AppLink dest={{ to: "/app", tab: m }} onClick={() => setMoreOpen(false)} current={tab === m} className={cn("phone-tool-link", tab === m && "active")}>
              <S.Icon aria-hidden="true" /><span>{label(S, hi)}</span><ArrowRight aria-hidden="true" />
            </AppLink></li>;
          })}</ul>
        </section>)}
      </MobileNavigationPanel>
    </Dialog>
  </nav></div>, document.body);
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
