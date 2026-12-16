import { useState, type ComponentType } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, FileScan, Network, Route, Scale, TriangleAlert, Users, Wallet, Landmark, LockKeyhole, House, Plus, Minus } from "lucide-react";
import { AppLink, useGo } from "@/components/nav";
import type { ModuleId } from "@/lib/case/progress";
import { LAND_STEPS, canComplete, completeReview, isLandStep } from "@/lib/case/journey";
import { useCase } from "@/lib/case/store";
import { cn } from "@/lib/utils";
export const PATHS = [
 { id: "clarity", en: "Understand my land", hi: "मेरी ज़मीन समझें", steps: [...LAND_STEPS] as ModuleId[] },
 { id: "home", en: "Plan my home", hi: "मेरे घर की योजना", steps: ["schemes", "money", "value", "approve"] as ModuleId[] },
] as const;
export const STEP: Record<ModuleId, { Icon: ComponentType<{ className?: string }>; en: string; hi: string; hintEn: string; hintHi: string; cta: { en: string; hi: string } }> = {
  scan: { Icon: FileScan, en: "Land documents", hi: "ज़मीन के दस्तावेज़", hintEn: "Take a photo or upload the PDF. You check every field.", hintHi: "फ़ोटो या PDF डालें। हर जानकारी आप जाँचते हैं।", cta: { en: "Add my record", hi: "रिकॉर्ड जोड़ें" } },
  family: { Icon: Users, en: "Family details", hi: "परिवार की जानकारी", hintEn: "Add the recorded owner and family relationships, including relatives who have passed away.", hintHi: "मालिक और वारिस जोड़ें, जीवित या बाहर।", cta: { en: "Add family", hi: "परिवार जोड़ें" } },
  issues: { Icon: TriangleAlert, en: "Record issues", hi: "रिकॉर्ड की समस्याएँ", hintEn: "Problems found in the record, with what to do.", hintHi: "रिकॉर्ड की दिक़्क़तें और उनका हल।", cta: { en: "See the problems", hi: "रुकावटें देखें" } },
  graph: { Icon: Network, en: "Family tree & shares", hi: "परिवार वृक्ष और हिस्से", hintEn: "A simple family tree, and a share example only when its conditions are met.", hintHi: "परिवार का पेड़, और शर्तें पूरी हों तभी हिस्सों का उदाहरण।", cta: { en: "See family tree", hi: "पेड़ देखें" } },
  roadmap: { Icon: Route, en: "Office visit checklist", hi: "दफ़्तर जाने की सूची", hintEn: "Office to visit and papers to take. Read aloud in Hindi.", hintHi: "कौन-सा दफ़्तर और कौन-से काग़ज़। हिंदी में सुनें।", cta: { en: "Open my checklist", hi: "सूची खोलें" } },
  schemes: { Icon: Landmark, en: "Housing support", hi: "आवास सहायता", hintEn: "A first check against PMAY-G rules.", hintHi: "PMAY-G नियमों से पहली जाँच।", cta: { en: "Check house schemes", hi: "आवास योजना जाँचें" } },
  money: { Icon: Wallet, en: "Home budget", hi: "घर का बजट", hintEn: "Spend vs instalments, and the gap to cover.", hintHi: "खर्च बनाम किस्तें, और कमी कितनी।", cta: { en: "Plan the money", hi: "पैसे का हिसाब" } },
  value: { Icon: Scale, en: "Land value reference", hi: "ज़मीन की क़ीमत का संदर्भ", hintEn: "Circle-rate reference, kept apart from market price.", hintHi: "सर्कल रेट का संदर्भ, बाज़ार भाव से अलग।", cta: { en: "See the value", hi: "क़ीमत देखें" } },
  approve: { Icon: BadgeCheck, en: "Family agreement & download", hi: "परिवार की सहमति और डाउनलोड", hintEn: "Everyone agrees, then print or share the case packet.", hintHi: "सब सहमत हों, फिर पैकेट प्रिंट या शेयर करें।", cta: { en: "Finish and print", hi: "पूरा करें और प्रिंट" } },
};

export const label = (s: { en: string; hi: string }, hi: boolean) => hi ? s.hi : s.en;
export const nextStep = (done: Record<ModuleId, boolean>): ModuleId | null => LAND_STEPS.find(m => !done[m]) ?? null;

export function LandJourney({ done, hi, onHome }: { done: Record<ModuleId, boolean>; hi: boolean; onHome: () => void }) {
  const [expanded, setExpanded] = useState<ModuleId | null>(null);
  const next = nextStep(done);
  const count = LAND_STEPS.filter(m => done[m]).length;
  return <section className="land-journey" data-testid="land-journey">
    <div className="journey-progress"><strong>{hi ? `${count} / 5 कदम पूरे` : `${count} of 5 steps complete`}</strong><div className="journey-pips" role="img" aria-label={hi ? `${count} / 5 पूरे` : `${count} of 5 complete`}>{LAND_STEPS.map(m => <span key={m} className={done[m] ? "filled" : ""} />)}</div></div>
    {!next && <div className="journey-finished" role="status"><Check className="h-6 w-6 shrink-0" /><div><h2>{hi ? "आपकी दफ़्तर जाने की सूची तैयार है" : "Your office visit checklist is ready"}</h2><p>{hi ? "आप अपनी जानकारी दोबारा देख सकते हैं। यह आधिकारिक मंज़ूरी नहीं है।" : "You can revisit and update your details anytime. This is preparation, not official approval."}</p></div><AppLink dest={{ to: "/app", tab: "roadmap" }} className="journey-primary">{hi ? "मेरी सूची खोलें" : "Open my checklist"}<ArrowRight className="h-4 w-4" /></AppLink></div>}
    <ol className="land-timeline">{LAND_STEPS.map((m, i) => {
      const s = STEP[m], complete = done[m], current = next === m, locked = !complete && !current;
      const heading = <><span className="milestone-meta">{hi ? `कदम ${i + 1}` : `Step ${i + 1}`}<span className={cn(complete && "completed-label", current && "current-label")}>{complete ? hi ? "पूरा" : "Completed" : current ? hi ? "आपका अगला कदम" : "Your next step" : hi ? "अभी बंद" : "Locked"}</span></span><span className="milestone-title">{label(s, hi)}</span></>;
      return <li key={m} className={cn("milestone", complete ? "done" : current ? "current" : "locked")} data-step={m}>
        <span className="milestone-node" aria-hidden="true">{complete ? <Check /> : locked ? <LockKeyhole /> : i + 1}</span>
        <div className="milestone-content">{complete ? <button className="milestone-row" onClick={() => setExpanded(expanded === m ? null : m)} aria-expanded={expanded === m} aria-controls={`journey-detail-${m}`}><span>{heading}</span>{expanded === m ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</button> : <AppLink dest={{ to: "/app", tab: m }} className="milestone-row"><span>{heading}</span>{locked && <LockKeyhole className="h-4 w-4" />}</AppLink>}
          {current && <><p className="milestone-description">{hi ? s.hintHi : s.hintEn}</p><AppLink dest={{ to: "/app", tab: m }} guide="next" className="journey-primary">{label(s.cta, hi)} <ArrowRight className="h-4 w-4" /></AppLink><p className="unlock-hint"><LockKeyhole className="h-3 w-3" />{i < 4 ? hi ? `इसके बाद खुलेगा: ${STEP[LAND_STEPS[i + 1]!].hi}` : `Unlocks ${STEP[LAND_STEPS[i + 1]!].en}` : hi ? "ज़मीन की समीक्षा का आख़िरी कदम" : "Finishes your land review"}</p></>}
          {complete && <div id={`journey-detail-${m}`} className="completed-details" hidden={expanded !== m}><p>{hi ? "इस कदम की जानकारी जाँच ली गई है। आप इसे फिर देख या बदल सकते हैं।" : "You have checked this step. You can review it and update the details."}</p><AppLink dest={{ to: "/app", tab: m }} className="journey-text-link">{hi ? "फिर देखें" : "Review this step"} →</AppLink></div>}
        </div>
      </li>;
    })}</ol>
    <div className="home-invitation"><span><House className="h-5 w-5" /></span><div><strong>{hi ? "घर बनाने की सोच रहे हैं?" : "Thinking about a home?"}</strong><p>{hi ? "आवास सहायता और बजट के लिए अलग जगह है।" : "Housing support and budgets have their own space."}</p></div><button onClick={onHome} className="journey-text-link">{hi ? "घर की योजना देखें" : "Explore home planning"} →</button></div>
  </section>;
}

export function HomePlanning({ hi }: { hi: boolean }) {
  return <section data-testid="home-planning"><div className="home-start"><p className="journey-eyebrow">{hi ? "यहाँ से शुरू कर सकते हैं" : "A place to start"}</p><h2>{hi ? "क्या आपके परिवार को आवास सहायता मिल सकती है?" : "Could your household get housing support?"}</h2><p>{hi ? "आवास योजनाओं की शुरुआती जाँच के लिए कुछ सवालों के जवाब दें।" : "Answer a few questions for an initial housing scheme check."}</p><AppLink dest={{ to: "/app", tab: "schemes" }} className="journey-primary">{hi ? "आवास सहायता देखें" : "Explore housing support"} <ArrowRight className="h-4 w-4" /></AppLink></div><div className="planning-tools">{PATHS[1].steps.map(m => { const s = STEP[m]; return <AppLink key={m} dest={{ to: "/app", tab: m }} className="planning-tool"><s.Icon className="h-5 w-5" /><h2>{label(s, hi)} →</h2><p>{hi ? s.hintHi : s.hintEn}</p></AppLink>; })}</div></section>;
}

export function StepFooter({ tab, hi, done }: { tab: ModuleId; hi: boolean; done: Record<ModuleId, boolean> }) {
  const { c, update, saveState, mode } = useCase();
  const go = useGo();
  if (!isLandStep(tab)) return <nav className="journey-step-footer print:hidden"><AppLink dest={{ to: "/app", tab: "overview" }} className="journey-secondary"><ArrowLeft className="h-4 w-4" />{hi ? "केस का सारांश" : "Case overview"}</AppLink></nav>;
  const index = LAND_STEPS.indexOf(tab), next = LAND_STEPS[index + 1];
  const ready = canComplete(c, tab);
  const saving = mode === "account" && (saveState === "saving" || saveState === "error");
  const advance = () => { update(d => completeReview(d, tab)); void go({ to: "/app", tab: "overview" }); };
  return <section className="journey-step-footer print:hidden" data-testid="step-footer">
    {!done[tab] && <p className="w-full text-sm text-muted-foreground">{tab === "scan" ? hi ? "रिकॉर्ड की जानकारी जाँचकर अपने केस में जोड़ें।" : "Check the document details and add them to your case to unlock Family details." : !ready ? hi ? "आवेदक का नाम और परिवार के हर सदस्य का नाम व रिश्ता भरें।" : "Add the applicant’s name and a name and relationship for every family member before continuing." : hi ? "इस कदम की जानकारी जाँच ली हो, तो इसे पूरा चिह्नित करें। इसका मतलब कानूनी फ़ैसला या दफ़्तर का काम पूरा होना नहीं है।" : "When you have checked this step, mark the review complete. This does not mean a legal issue is resolved or an office visit has happened."}</p>}
    <AppLink dest={{ to: "/app", tab: "overview" }} className="journey-secondary"><ArrowLeft className="h-4 w-4" />{hi ? "मेरे कदम" : "Back to journey"}</AppLink>
    {done[tab] ? <AppLink dest={{ to: "/app", tab: next ?? "overview" }} className="journey-primary">{next ? hi ? `अगला: ${STEP[next].hi}` : `Next: ${STEP[next].en}` : hi ? "समीक्षा पूरी" : "Review complete"}<ArrowRight className="h-4 w-4" /></AppLink> : tab !== "scan" && <button onClick={advance} disabled={!ready || saving} className="journey-primary" data-testid="complete-review">{saving ? hi ? "बदलाव सहेजे जा रहे हैं…" : "Waiting for changes to save…" : tab === "roadmap" ? hi ? "ज़मीन की समीक्षा पूरी करें" : "Finish land review" : hi ? "समीक्षा पूरी करें और आगे बढ़ें" : "Complete review and continue"}<ArrowRight className="h-4 w-4" /></button>}
  </section>;
}
