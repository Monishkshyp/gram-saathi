import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Home as HomeIcon, Landmark, Phone, ScrollText, Send, Square, Users, Volume2 } from "lucide-react";
import { HELPLINES, buildRoadmap } from "@/lib/case/roadmap";
import { sampleCase } from "@/lib/case/sample";
import { say, stopSpeaking } from "@/lib/case/speech";
import { cn } from "@/lib/utils";

/**
 * "Simple mode": no sign-in, Hindi first, one question, big buttons, read-aloud. It reuses the same tested roadmap rules as the full app,
 * run on a generic Haryana example case, so the steps are general guidance. Nothing typed or chosen here is saved or sent anywhere.
 */
type Lang = "hi" | "en";
type ProblemId = "mutation" | "house" | "divide" | "loan";

const PROBLEMS: { id: ProblemId; Icon: typeof HomeIcon; hi: string; en: string; steps: string[] }[] = [
  { id: "house", Icon: HomeIcon, hi: "मुझे पक्का घर बनाना है", en: "I want to build a house", steps: ["check-record", "certified-copy", "house"] },
  { id: "mutation", Icon: ScrollText, hi: "ज़मीन अभी भी पिताजी के नाम है", en: "The land is still in my father's name", steps: ["collect", "consent", "mutation"] },
  { id: "divide", Icon: Users, hi: "परिवार में ज़मीन बाँटनी है", en: "The family has to divide the land", steps: ["check-record", "collect", "consent"] },
  { id: "loan", Icon: Landmark, hi: "मुझे पैसे / लोन चाहिए", en: "I need money or a loan", steps: ["check-record", "mutation", "certified-copy"] },
];

const OFFICE: Record<string, { hi: string; en: string }> = {
  "check-record": { hi: "नज़दीकी CSC (जन सेवा केंद्र) या राज्य की जमाबंदी वेबसाइट", en: "Nearest CSC (Common Service Centre) or your state's land record website" },
  collect: { hi: "ग्राम पंचायत सचिव", en: "Gram panchayat secretary" },
  consent: { hi: "नोटरी, वहाँ जहाँ वारिस रहता है", en: "A notary, where the heir lives" },
  mutation: { hi: "पटवारी, फिर तहसील दफ़्तर (नाम राज्य के हिसाब से अलग हो सकते हैं)", en: "Village accountant (patwari), then the tehsil office (names differ by state)" },
  "certified-copy": { hi: "तहसील दफ़्तर या CSC", en: "Tehsil office or CSC" },
  house: { hi: "ग्राम पंचायत या ब्लॉक दफ़्तर (BDO)", en: "Gram panchayat or block office (BDO)" },
};
const HI: Record<string, string> = {
  "Same day": "उसी दिन", "1–2 weeks": "1–2 हफ़्ते", "1–3 weeks": "1–3 हफ़्ते", "1–7 days": "1–7 दिन",
  "30–90 days (varies by state)": "30–90 दिन (राज्य के अनुसार)", "Depends on the survey list — often months": "सर्वे सूची पर निर्भर, अक्सर कई महीने",
  "Village, tehsil and khasra / survey number": "गाँव, तहसील और खसरा / सर्वे नंबर",
  "Death certificate": "मृत्यु प्रमाण पत्र", "Legal-heir / family list (as your state requires)": "वारिसों / परिवार की सूची (राज्य के नियम अनुसार)",
  "ID of each applicant": "हर आवेदक का पहचान पत्र", "Latest record copy": "रिकॉर्ड की ताज़ा प्रति",
  "Consent affidavit": "सहमति का हलफ़नामा", "Heir's ID copy": "वारिस के पहचान पत्र की कॉपी",
  "Heir details": "वारिसों की जानकारी", "Consent of heirs living away": "बाहर रहने वाले वारिसों की सहमति", "Record copy": "रिकॉर्ड की प्रति",
  "Khasra / survey number": "खसरा / सर्वे नंबर", "Small copy fee where applicable": "प्रति की छोटी फ़ीस (जहाँ लगती हो)",
  ID: "पहचान पत्र", "Bank passbook (only in the official, secure process)": "बैंक पासबुक (केवल सरकारी, सुरक्षित प्रक्रिया में)", "Job card if any": "जॉब कार्ड, अगर हो",
};
const t = (s: string, hi: boolean) => (hi ? HI[s] ?? s : s);

const UI = {
  hello: { hi: "नमस्ते! आपको किसमें मदद चाहिए?", en: "Namaste! What do you need help with?" },
  pick: { hi: "अपनी बात पर उंगली रखें", en: "Tap what matches your situation" },
  steps: { hi: "आपके कदम", en: "Your steps" },
  where: { hi: "कहाँ जाएँ", en: "Where to go" },
  time: { hi: "कितना समय", en: "How long" },
  carry: { hi: "साथ ले जाएँ", en: "Carry these" },
  listen: { hi: "सुनिए", en: "Listen" },
  listenAll: { hi: "सब सुनिए", en: "Listen to all" },
  stop: { hi: "बंद करें", en: "Stop" },
  back: { hi: "दूसरी बात चुनें", en: "Choose something else" },
  share: { hi: "WhatsApp पर भेजें", en: "Send on WhatsApp" },
  full: { hi: "पूरा ऐप: अपना केस बनाएँ", en: "Full app: build your own case" },
  help: { hi: "मदद के लिए फ़ोन करें", en: "Call for help" },
  note: { hi: "यह आम जानकारी है, आपके केस का फ़ैसला नहीं। असली फ़ैसला तहसील या अधिकारी का होता है, और नियम राज्य के अनुसार बदलते हैं। यहाँ आपकी कोई जानकारी सेव नहीं होती।", en: "This is general guidance, not a decision on your case. The tehsil or the officer decides, and rules differ by state. Nothing you tap here is saved." },
} as const;

export function SimpleMode() {
  const [lang, setLang] = useState<Lang>("hi");
  const [pick, setPick] = useState<ProblemId | null>(null);
  const [got, setGot] = useState<Record<string, boolean>>({});
  const [talking, setTalking] = useState(false);
  const hi = lang === "hi";
  const L = (k: keyof typeof UI) => UI[k][lang];

  const steps = useMemo(() => {
    if (!pick) return [];
    const all = buildRoadmap(sampleCase());
    return PROBLEMS.find((p) => p.id === pick)!.steps.map((id) => all.find((s) => s.id === id)).filter((s): s is NonNullable<typeof s> => !!s);
  }, [pick]);

  const speak = (text: string) => { setTalking(true); if (!say(text, lang)) setTalking(false); };
  const stop = () => { stopSpeaking(); setTalking(false); };
  const stepText = (i: number) => {
    const s = steps[i]!;
    return `${hi ? "कदम" : "Step"} ${i + 1}: ${hi ? s.titleHi : s.title}. ${hi ? s.whyHi : s.why} ${L("where")}: ${OFFICE[s.id]?.[lang] ?? ""}. ${L("time")}: ${t(s.eta, hi)}. ${L("carry")}: ${s.carry.map((c) => t(c, hi)).join(", ")}.`;
  };
  const shareText = () =>
    `${hi ? "ज़मीन से घर तक: मेरे कदम" : "Land to home: my steps"}\n` +
    steps.map((s, i) => `${i + 1}. ${hi ? s.titleHi : s.title}\n   ${L("where")}: ${OFFICE[s.id]?.[lang] ?? ""}\n   ${L("carry")}: ${s.carry.map((c) => t(c, hi)).join(", ")}`).join("\n") +
    `\n\nGramSaathi (${hi ? "आम जानकारी" : "general guidance"})`;

  return (
    <div className={cn("min-h-screen bg-[#f5f4ec] text-[#193a2c]", hi && "font-deva")}>
      <header className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-4">
        <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold" aria-label="GramSaathi">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#e7f5b8] to-[#bfe477] font-black text-[#153c2d]">Gस</span>
          <span className="hidden sm:inline">GramSaathi</span>
        </Link>
        <div role="group" aria-label={hi ? "भाषा" : "Language"} className="flex rounded-full border-2 border-[#193a2c]/20 bg-white p-1 text-base font-bold">
          {(["hi", "en"] as const).map((l) => (
            <button key={l} type="button" onClick={() => { stop(); setLang(l); }} aria-pressed={lang === l} className={cn("min-h-11 min-w-14 rounded-full px-4", lang === l ? "bg-[#245b40] text-white" : "text-[#193a2c]")}>
              {l === "hi" ? "हिंदी" : "EN"}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-24">
        {!pick ? (
          <section aria-labelledby="q">
            <h1 id="q" className="mt-4 font-display text-4xl font-extrabold leading-tight sm:text-5xl">{L("hello")}</h1>
            <button type="button" onClick={() => speak(`${L("hello")} ${PROBLEMS.map((p) => p[lang]).join(". ")}`)} className="mt-5 inline-flex min-h-14 items-center gap-3 rounded-full bg-[#245b40] px-7 text-xl font-bold text-white">
              <Volume2 className="h-6 w-6" /> {L("listen")}
            </button>
            <p className="mt-6 text-xl text-[#4a5d52]">{L("pick")}</p>
            <ul className="mt-4 grid gap-4">
              {PROBLEMS.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => { stop(); setPick(p.id); setGot({}); window.scrollTo({ top: 0 }); }} className="flex w-full items-center gap-5 rounded-3xl border-2 border-[#193a2c]/15 bg-white p-5 text-left shadow-sm transition active:scale-[0.99] hover:border-[#245b40]">
                    <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[#e7eee4] text-[#245b40]"><p.Icon className="h-9 w-9" /></span>
                    <span className="text-2xl font-bold leading-snug">{p[lang]}</span>
                    <ArrowRight className="ml-auto h-7 w-7 shrink-0 text-[#245b40]" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section aria-labelledby="ans">
            <button type="button" onClick={() => { stop(); setPick(null); }} className="inline-flex min-h-12 items-center gap-2 text-lg font-bold text-[#245b40]"><ArrowLeft className="h-5 w-5" /> {L("back")}</button>
            <h1 id="ans" className="mt-3 font-display text-3xl font-extrabold leading-tight sm:text-4xl">{PROBLEMS.find((p) => p.id === pick)![lang]}</h1>
            <p className="mt-2 text-2xl font-bold text-[#245b40]">{L("steps")}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={() => (talking ? stop() : speak(steps.map((_, i) => stepText(i)).join(" ")))} className="inline-flex min-h-14 items-center gap-3 rounded-full bg-[#245b40] px-7 text-xl font-bold text-white">
                {talking ? <Square className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />} {talking ? L("stop") : L("listenAll")}
              </button>
              <a href={`https://wa.me/?text=${encodeURIComponent(shareText())}`} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-14 items-center gap-3 rounded-full border-2 border-[#245b40] bg-white px-7 text-xl font-bold text-[#245b40]"><Send className="h-6 w-6" /> {L("share")}</a>
            </div>

            <ol className="mt-6 space-y-5">
              {steps.map((s, i) => (
                <li key={s.id} className="rounded-3xl border-2 border-[#193a2c]/15 bg-white p-5 sm:p-6">
                  <div className="flex items-start gap-4">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#245b40] text-2xl font-extrabold text-white">{i + 1}</span>
                    <div>
                      <h2 className="text-2xl font-extrabold leading-snug">{hi ? s.titleHi : s.title}</h2>
                      <p className="mt-2 text-xl leading-relaxed text-[#3d4f45]">{hi ? s.whyHi : s.why}</p>
                    </div>
                  </div>
                  <dl className="mt-4 space-y-3 text-xl">
                    <div><dt className="font-bold text-[#245b40]">{L("where")}</dt><dd>{OFFICE[s.id]?.[lang]}</dd></div>
                    <div><dt className="font-bold text-[#245b40]">{L("time")}</dt><dd>{t(s.eta, hi)}</dd></div>
                  </dl>
                  <p className="mt-4 text-xl font-bold text-[#245b40]">{L("carry")}</p>
                  <ul className="mt-2 space-y-2">
                    {s.carry.map((c) => {
                      const k = `${s.id}:${c}`;
                      return (
                        <li key={k}>
                          <label className="flex min-h-12 cursor-pointer items-center gap-4 rounded-2xl bg-[#f5f4ec] px-4 py-2 text-xl">
                            <input type="checkbox" className="peer sr-only" checked={!!got[k]} onChange={(e) => setGot((g) => ({ ...g, [k]: e.target.checked }))} />
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-[#245b40] peer-checked:bg-[#245b40] peer-focus-visible:ring-4 peer-focus-visible:ring-[#bfe477] [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100"><Check className="h-5 w-5 text-white" /></span>
                            <span className={cn(got[k] && "text-[#6b7d72] line-through")}>{t(c, hi)}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                  <button type="button" onClick={() => speak(stepText(i))} className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-[#245b40] px-5 text-lg font-bold text-[#245b40]"><Volume2 className="h-5 w-5" /> {L("listen")}</button>
                </li>
              ))}
            </ol>

            <div className="mt-8 rounded-3xl bg-[#153c2d] p-6 text-[#fbf8ee]">
              <p className="text-2xl font-extrabold">{L("help")}</p>
              <ul className="mt-3 space-y-3">
                {HELPLINES.filter((h) => /^\d/.test(h.detail)).map((h) => (
                  <li key={h.name}>
                    <a href={`tel:${h.detail.replace(/[^\d]/g, "")}`} className="flex min-h-14 items-center gap-4 rounded-2xl bg-[#d5ee8e] px-5 py-3 text-[#153c2d]">
                      <Phone className="h-7 w-7 shrink-0" />
                      <span><span className="block text-lg font-bold">{h.name}</span><span className="block text-2xl font-extrabold">{h.detail}</span></span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <Link to="/login" search={{ guest: 1 }} className="mt-6 inline-flex min-h-14 items-center gap-3 rounded-full bg-[#245b40] px-7 text-xl font-bold text-white">{L("full")} <ArrowRight className="h-6 w-6" /></Link>
          </section>
        )}
        <p className="mt-10 text-lg leading-relaxed text-[#4a5d52]">{L("note")}</p>
      </main>
    </div>
  );
}
