import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { AppLink } from "@/components/nav";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { useCase } from "@/lib/case/store";
import { startEarth } from "./scene";
import { smooth, createPhotoGround } from "./photoGround";
import "./earth.css";

const IndiaMap = lazy(() => import("../IndiaMap").then((m) => ({ default: m.IndiaMap })));

const T = {
  en: {
    where: "Where we work", sample: "Sample case", how: "How it works",
    h1: "Your land papers, made clear.", tag: "ज़मीन के काग़ज़, अब आसान भाषा में।",
    sub: "Photograph your Jamabandi. Review the proposed reading, add family details, and prepare questions and papers for your next office visit. AI readings can be wrong. In Hindi or English, read aloud.",
    start: "Start my family's case", see: "See how it works",
    p1: "Do not enter Aadhaar, bank-account or OTP numbers", p2: "Guidance only. The tehsil decides.",
    loading: "Loading Earth imagery", loadFail: "3D Earth unavailable. Showing still imagery.",
    iH: "Built for India's land records.", iP: "Pick any of 36 states and union territories. Each uses its own words for the record, the office and the officer: Jamabandi in Haryana, Khatauni in Uttar Pradesh, 7/12 in Maharashtra.",
    k1: "Initial focus:", k1v: "Haryana", k2: "Additional state labels, in beta:", k2v: "Uttar Pradesh, Maharashtra, Karnataka, Telangana", k3: "Everywhere else:", k3v: "general guidance, clearly marked",
    src: "Boundaries as shown by the Survey of India, via DataMeet.",
    hH: "Starting in Haryana.", hP: "Our initial workflow uses Haryana record names and office references; real-document accuracy and local procedures still need validation. From here we go down to one village, one murabba, and one family's killa.",
    sH: "One family's example journey.", sNote: "Sample case. Ramesh Kumar and family are not real people.",
    steps: [["Read the paper", "A photo of the Jamabandi. Owner, khewat 112, khasra 45//12 and one killa of land are read out for the family to confirm."], ["Map the family", "Ramesh died in 2019. His wife Meera, sons Raju and Vikram, and daughter Sita each get an illustrative quarter."], ["Find what blocks them", "The record still shows Ramesh, and Sita lives in Delhi. The family should ask the revenue office how she can participate."], ["Know the next visit", "Ask the revenue office which family documents and participation arrangements this case requires."]],
    caseT: "Ramesh Kumar's land", shares: "Illustrative shares", bad: "Record still shows Ramesh (died 2019). Sita lives in Delhi: ask how she can participate.", next: "Next:", nextV: "Confirm the required papers and family participation with the revenue office.",
    fieldNote: "Punjab drone photograph; sample overlay only, not a survey, partition or legal boundary.",
    fH: "One case file for the land, the family and the house.", fP: "Land problems are rarely one form. They are papers in different places, heirs in different cities and offices nobody explains. Gram Saathi keeps it in one place and tells you the next step.",
    feats: [["Read your papers", "Jamabandi, mutation, death certificate. Review the extracted fields against the original. Missing or incorrect readings are possible."], ["Map the family", "Spouse, sons and daughters, heirs living away. Illustrative shares use the family details entered; missing information can change the result."], ["Find what blocks you", "A deceased owner still on record, a spelling that does not match, an area that differs. Flags are based on your entries and readings, which need review."], ["Know the next visit", "Which office, what to carry, in what order. Patwari, tehsil, gram panchayat or simply online."], ["Check house schemes", "A first look at PMAY-G and nine other land and housing schemes, using the rules represented in the app; confirm current requirements with the scheme office."], ["Saathi Mitra for helpers", "CSC operators and volunteers run many families' cases, record each family's consent and prepare office visits."]],
    rH: "What is real today.", rP: "AI readings need your review. No measured real-document accuracy benchmark is published here.",
    facts: [["36", "States and union territories to choose from. Haryana is the initial focus; local procedures and reading accuracy still need real-world validation."], ["10", "Land and housing scheme entries in the app; inclusion or approval is not guaranteed."], ["2", "Languages, Hindi and English, with optional read-aloud controls where available."], ["0", "Aadhaar, bank-account or OTP numbers needed to try the sample."]],
    note: "Gram Saathi prepares and explains. It does not decide ownership, approve a scheme or replace the Patwari, the tehsil or a lawyer.",
    cH: "Start with one photo.", cP: "No app to install. Designed for modern phone browsers, or ask your village Saathi Mitra to sit with you.",
    tryDemo: "Try the sample case", privacy: "Privacy", footLine: "Land, family and home papers, explained for rural India.",
    credits: "Guidance, not a legal decision. Your Patwari and tehsil office decide. Earth imagery: NASA Visible Earth (Blue Marble Next Generation). Clouds after turban/webgl-earth. India and state boundaries: DataMeet, CC BY 4.0. Farmland: DP Singh Bhullar (Bhullargraphic), Punjab aerial photograph, CC BY-SA 4.0; colour-graded and resized. Sample parcel overlays are illustrative.",
  },
  hi: {
    where: "हम कहाँ काम करते हैं", sample: "नमूना केस", how: "कैसे काम करता है",
    h1: "ज़मीन के काग़ज़, अब साफ़-साफ़।", tag: "Your land papers, made clear.",
    sub: "अपनी जमाबंदी की फ़ोटो लें। AI का पढ़ा हुआ जाँचें, परिवार जोड़ें और अगले दफ़्तर के लिए सवाल व काग़ज़ तैयार करें। AI से पढ़ने में गलती हो सकती है। हिंदी या अंग्रेज़ी में, बोलकर भी।",
    start: "अपने परिवार का केस शुरू करें", see: "देखें कैसे काम करता है",
    p1: "आधार, बैंक खाता या OTP नंबर न लिखें", p2: "सिर्फ़ सलाह। फ़ैसला तहसील का।",
    loading: "पृथ्वी की तस्वीरें लोड हो रही हैं", loadFail: "3D पृथ्वी उपलब्ध नहीं है। स्थिर तस्वीरें दिख रही हैं।",
    iH: "भारत के ज़मीन रिकॉर्ड के लिए बना।", iP: "36 राज्य और केंद्र शासित प्रदेश चुन सकते हैं। हर जगह रिकॉर्ड, दफ़्तर और अधिकारी के अपने नाम हैं: हरियाणा में जमाबंदी, उत्तर प्रदेश में खतौनी, महाराष्ट्र में 7/12।",
    k1: "शुरुआती क्षेत्र:", k1v: "हरियाणा", k2: "अतिरिक्त राज्य के नाम, बीटा में:", k2v: "उत्तर प्रदेश, महाराष्ट्र, कर्नाटक, तेलंगाना", k3: "बाकी सब जगह:", k3v: "सामान्य मार्गदर्शन, साफ़ लिखा हुआ",
    src: "सीमाएँ भारतीय सर्वेक्षण विभाग के अनुसार, DataMeet से।",
    hH: "हरियाणा से शुरुआत।", hP: "शुरुआती प्रक्रिया में हरियाणा के रिकॉर्ड और दफ़्तर के नाम हैं। असली काग़ज़ों पर सटीकता और स्थानीय प्रक्रिया की जाँच अभी बाकी है। यहाँ से हम एक गाँव, एक मुरब्बा और एक परिवार के किल्ले तक जाते हैं।",
    sH: "एक परिवार की नमूना यात्रा।", sNote: "नमूना केस। रमेश कुमार और परिवार असली लोग नहीं हैं।",
    steps: [["काग़ज़ पढ़ें", "जमाबंदी की फ़ोटो। मालिक, खेवट 112, खसरा 45//12 और एक किल्ला ज़मीन परिवार को पढ़कर सुनाई जाती है ताकि वे पुष्टि करें।"], ["परिवार जोड़ें", "रमेश का 2019 में देहांत हुआ। पत्नी मीरा, बेटे राजू और विक्रम, और बेटी सीता को अनुमानित चौथाई-चौथाई हिस्सा।"], ["रुकावट पहचानें", "रिकॉर्ड में अब भी रमेश का नाम है, और सीता दिल्ली में रहती हैं। परिवार राजस्व कार्यालय से पूछे कि वे प्रक्रिया में कैसे शामिल हो सकती हैं।"], ["अगला दफ़्तर जानें", "राजस्व कार्यालय से पूछें कि इस केस में कौन-से पारिवारिक काग़ज़ और शामिल होने का तरीका चाहिए।"]],
    caseT: "रमेश कुमार की ज़मीन", shares: "अनुमानित हिस्से", bad: "रिकॉर्ड में अब भी रमेश (देहांत 2019)। सीता दिल्ली में: शामिल होने का तरीका पूछें।", next: "अगला:", nextV: "ज़रूरी काग़ज़ और परिवार के शामिल होने का तरीका राजस्व कार्यालय से जाँचें।",
    fieldNote: "पंजाब की ड्रोन तस्वीर; नमूना रेखाएँ हैं, सर्वे या कानूनी सीमा नहीं।",
    fH: "ज़मीन, परिवार और घर की एक फ़ाइल।", fP: "ज़मीन की दिक़्क़त कभी एक फ़ॉर्म की नहीं होती। काग़ज़ अलग-अलग जगह, वारिस अलग-अलग शहर, और दफ़्तर जिन्हें कोई नहीं समझाता। ग्राम साथी सब एक जगह रखता है और अगला क़दम बताता है।",
    feats: [["काग़ज़ पढ़ें", "जमाबंदी, इंतक़ाल, मृत्यु प्रमाण पत्र। निकाली गई जानकारी मूल काग़ज़ से मिलाएँ। जानकारी छूट सकती है या गलत पढ़ी जा सकती है।"], ["परिवार जोड़ें", "पति/पत्नी, बेटे-बेटियाँ, बाहर रहने वाले वारिस। उदाहरण के हिस्से भरी गई पारिवारिक जानकारी पर हैं; अधूरी जानकारी से नतीजा बदल सकता है।"], ["रुकावट पहचानें", "रिकॉर्ड में दिवंगत मालिक, नाम की अलग वर्तनी, अलग रकबा। संकेत आपकी भरी और पढ़ी गई जानकारी पर हैं; उन्हें जाँचें।"], ["अगला दफ़्तर जानें", "कौन-सा दफ़्तर, क्या ले जाना है, किस क्रम में। पटवारी, तहसील, ग्राम पंचायत या ऑनलाइन।"], ["आवास योजनाएँ जाँचें", "PMAY-G और नौ अन्य ज़मीन व आवास योजनाओं की पहली जाँच, ऐप में दर्ज नियमों पर आधारित; वर्तमान शर्तें योजना कार्यालय से जाँचें।"], ["मदद करने वालों के लिए साथी मित्र", "CSC संचालक और स्वयंसेवक कई परिवारों के केस चलाते हैं, हर परिवार की सहमति दर्ज करते हैं और दफ़्तर जाने की तैयारी करते हैं।"]],
    rH: "आज क्या सच में बना है।", rP: "AI का पढ़ा हुआ आपको जाँचना है। यहाँ असली दस्तावेज़ों पर मापी गई सटीकता के परिणाम प्रकाशित नहीं हैं।",
    facts: [["36", "राज्य और केंद्र शासित प्रदेश। हरियाणा शुरुआती क्षेत्र है; स्थानीय प्रक्रिया और पढ़ने की सटीकता की असली मामलों में जाँच बाकी है।"], ["10", "ऐप में ज़मीन और आवास योजनाओं की जानकारी; सूची में आना या मंज़ूरी तय नहीं है।"], ["2", "भाषाएँ, हिंदी और अंग्रेज़ी, जहाँ उपलब्ध हो, अपनी इच्छा से सुनने के बटन।"], ["0", "नमूना आज़माने के लिए आधार, बैंक खाता या OTP नंबर की ज़रूरत।"]],
    note: "ग्राम साथी तैयारी कराता है और समझाता है। मालिकाना हक़ तय नहीं करता, योजना मंज़ूर नहीं करता, न पटवारी, तहसील या वकील की जगह लेता है।",
    cH: "एक फ़ोटो से शुरुआत करें।", cP: "कोई ऐप नहीं डाउनलोड करना। आधुनिक फ़ोन ब्राउज़र के लिए बनाया गया है, या गाँव के साथी मित्र के साथ बैठें।",
    tryDemo: "नमूना केस आज़माएँ", privacy: "गोपनीयता", footLine: "ज़मीन, परिवार और घर के काग़ज़, ग्रामीण भारत के लिए आसान भाषा में।",
    credits: "यह सलाह है, क़ानूनी फ़ैसला नहीं। फ़ैसला पटवारी और तहसील का। पृथ्वी की तस्वीरें: NASA Visible Earth। बादल: turban/webgl-earth से। भारत और राज्यों की सीमाएँ: DataMeet, CC BY 4.0। खेतों की तस्वीर: डी. पी. सिंह भुल्लर, पंजाब, CC BY-SA 4.0; रंग व आकार बदले गए। नमूना सीमाएँ केवल समझाने के लिए हैं।",
  },
};

const ICONS = [
  "M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9Zm3 4.5a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
  "M12 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM5 14a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm14 0a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM11 8h2v3h5a2 2 0 0 1 2 2v1h-2v-1h-5v1h-2v-1H6v1H4v-1a2 2 0 0 1 2-2h5V8Z",
  "M12 2 1 21h22L12 2Zm1 16h-2v-2h2v2Zm0-4h-2V9h2v5Z",
  "M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z",
  "M12 3 2 11h3v9h5v-6h4v6h5v-9h3L12 3Z",
  "M8 3.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Zm9 1.7a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6ZM1 20c0-3.9 3.1-7 7-7s7 3.1 7 7H1Zm15.5 0c0-2.3-.8-4.4-2.2-6 .9-.6 1.9-.9 2.7-.9 3.3 0 6 2.6 6 6.9h-6.5Z",
];

/** The public homepage: a turning Earth that zooms to India, Haryana, and one sample family's field. */
export function EarthHome() {
  const { lang, t } = useCase();
  const c = T[lang === "hi" ? "hi" : "en"];
  const cv = useRef<HTMLCanvasElement>(null);
  const story = useRef<HTMLElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const parcelSlot = useRef<HTMLDivElement>(null);
  const caseRef = useRef<HTMLDivElement>(null);
  const [load, setLoad] = useState<string>("…");
  const [webglReady, setWebglReady] = useState(false);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const ids = ["top", "india", "haryana", "story", "how", "real", "states", "start"];
    const els = () => ids.map((id) => document.getElementById(id)!).filter(Boolean);
    const chapter = () => { const mid = innerHeight * 0.5, list = els(); for (let i = 0; i < list.length; i++) { const r = list[i]!.getBoundingClientRect(); if (mid >= r.top && mid < r.bottom) return i + (mid - r.top) / r.height; } return list[0] && list[0].getBoundingClientRect().top > 0 ? 0 : list.length - 0.01; };
    const storyProgress = () => { const r = story.current?.getBoundingClientRect(); return r ? Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight))) : 0; };
    const photo = photoRef.current && parcelSlot.current && cv.current ? createPhotoGround(photoRef.current, parcelSlot.current, cv.current) : null;
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const previousTheme = theme?.content;
    if (theme) theme.content = "#04060b";
    const canvas = cv.current;
    let frame = 0;
    const paint = () => {
      frame = 0;
      const sp = storyProgress(), ch = chapter();
      setActive(sp < 0.26 ? 0 : sp < 0.46 ? 1 : sp < 0.72 ? 2 : 3);
      photo?.paint(ch, sp);
      document.querySelector<HTMLElement>(".hero-scrim")?.style.setProperty("opacity", String(1-smooth(.35,1.05,ch)));
      // Reversible, scroll-linked appearance, rather than a one-shot mount animation.
      if (caseRef.current) caseRef.current.style.opacity = String(Math.min(1, Math.max(0, (ch - 2.9) / .2)));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const onLoad = (value: string) => { setLoad(value); setWebglReady(value === ""); };
    const onContextLost = () => { setWebglReady(false); setLoad(""); schedule(); };
    let stop: (() => void) | null = null;
    try { if (canvas) stop = startEarth(canvas, { chapter, onLoad, base: "/earth/" }); } catch { /* Still imagery and the HTML story remain usable. */ }
    if (!stop) setLoad("");
    // This driver also runs while textures load, after context loss and without WebGL.
    const observer = new ResizeObserver(schedule);
    if (story.current) observer.observe(story.current);
    const nav = document.querySelector<HTMLElement>(".eh .nav");
    const measureNav = () => { if (nav) document.querySelector<HTMLElement>(".eh")?.style.setProperty("--nav-height", `${nav.getBoundingClientRect().height}px`); schedule(); };
    const navObserver = new ResizeObserver(measureNav);
    if (nav) navObserver.observe(nav);
    addEventListener("scroll", schedule, { passive: true }); addEventListener("resize", measureNav);
    canvas?.addEventListener("webglcontextlost", onContextLost);
    measureNav(); paint();
    return () => {
      if (theme && previousTheme) theme.content = previousTheme;
      stop?.(); cancelAnimationFrame(frame); observer.disconnect(); navObserver.disconnect();
      removeEventListener("scroll", schedule); removeEventListener("resize", measureNav);
      canvas?.removeEventListener("webglcontextlost", onContextLost); photo?.stop();
    };
  }, []);
  const hi = lang === "hi";
  return (
    <div className="eh" lang={hi ? "hi" : "en"}>
      <div className={`earth-fallback${webglReady ? " ready" : ""}`} aria-hidden="true" />
      <canvas id="earth" className={webglReady ? "ready" : ""} ref={cv} aria-hidden="true" />
      <div className="hero-scrim" aria-hidden="true" />
      <div className="photo-ground" ref={photoRef} data-stage={active} aria-hidden="true">
        <div className="photo-backdrop" />
        <div className="photo-map">
          <picture>
            <source media="(max-width: 820px)" srcSet="/earth/farmland-mobile.webp" />
            <img src="/earth/farmland-4k.webp" alt="" loading="eager" decoding="async" draggable={false} />
          </picture>
          <svg viewBox="0 0 1200 675" aria-hidden="true">
            <path className="parcel-fill" d="M596 199 L844 199 L842 330 L595 334 Z" />
            <g className="parcel-shares">
              <path fill="#173c31" d="M596 199 L658 199 L657 333 L595 334 Z" />
              <path fill="#243f4d" d="M658 199 L720 199 L719 332 L657 333 Z" />
              <path fill="#214e37" d="M720 199 L782 199 L781 331 L719 332 Z" />
              <path fill="#304c49" d="M782 199 L844 199 L842 330 L781 331 Z" />
              <path className="parcel-divisions" d="M658 199 L657 333 M720 199 L719 332 M782 199 L781 331" />
            </g>
            <path className="parcel-issue" d="M782 199 L844 199 L842 330 L781 331 Z" />
            <path className="parcel-shadow" d="M596 199 L844 199 L842 330 L595 334 Z" pathLength={1} />
            <path className="parcel-outline" data-testid="sample-parcel-outline" d="M596 199 L844 199 L842 330 L595 334 Z" pathLength={1} />
            <path className="parcel-next" d="M596 199 L844 199 L842 330 L595 334 Z" />
          </svg>
        </div>
        <div className="parcel-tag" data-testid="parcel-stage-label">
          <b>{String(active+1).padStart(2,"0")}/04 · {c.steps[active]?.[0]}</b>
          <span>{hi ? "नमूना खसरा" : "Sample parcel"} · 45//12</span>
        </div>
      </div>
      <main>
        <nav className="nav" aria-label={hi ? "मुख्य" : "Main"}>
          <a className="brand" href="#top" aria-label="Gram Saathi home"><svg viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="16" fill="#1f5a3e" /><text x="16" y="22" textAnchor="middle" fontSize="17" fontWeight="700" fill="#f7f4e8" fontFamily="Mukta, sans-serif">स</text></svg>Gram Saathi <span className="hi">ग्राम साथी</span></a>
          <div className="links"><a href="#india">{c.where}</a><a href="#story">{c.sample}</a><a href="#how">{c.how}</a></div>
          <div className="navr"><button type="button" className="short-ask" aria-label={hi ? "सहायक खोलें" : "Open Sahayak"} onClick={() => window.dispatchEvent(new CustomEvent("saathi:ask", { detail: "" }))}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-2 2v-9.5A8.5 8.5 0 1 1 21 11.5Z" /></svg></button><LanguageSelect /><AppLink dest={{ to: "/login" }} className="btn o">{t("login")}</AppLink></div>
        </nav>
        <header className="hero" id="top">
          <div className="wrap">
            <h1>{c.h1}</h1>
            <p className="tag">{c.tag}</p>
            <p className="sub">{c.sub}</p>
            <div className="acts">
              <AppLink dest={{ to: "/app" }} className="btn p"><span className="start-label-full">{c.start}</span><span className="start-label-short">{hi ? "अपना केस शुरू करें" : "Start my case"}</span> <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg></AppLink>
              <a className="btn o" href="#story">{c.see}</a>
            </div>
            <ul className="promise">
              <li><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Zm-1.2 13.6-3.5-3.5 1.4-1.4 2.1 2.1 4.7-4.7 1.4 1.4-6.1 6.1Z" /></svg>{c.p1}</li>
              <li><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-6h2v6Zm0-8h-2V7h2v2Z" /></svg>{c.p2}</li>
            </ul>
          </div>
          {load && <p id="load" role="status">{load === "error" ? c.loadFail : `${c.loading}… ${load === "…" ? "" : load}`}</p>}
        </header>

        <section className="chap" id="india">
          <div className="wrap"><div className="panel">
            <h2>{c.iH}</h2>
            <p>{c.iP}</p>
            <ul className="key">
              <li><i style={{ background: "#d5ee8e" }} /><span><b>{c.k1}</b> {c.k1v}</span></li>
              <li><i style={{ background: "rgba(213,238,142,.45)" }} /><span><b>{c.k2}</b> {c.k2v}</span></li>
              <li><i style={{ border: "1.5px solid #f7f4e8" }} /><span><b>{c.k3}</b> {c.k3v}</span></li>
            </ul>
            <p className="src">{c.src}</p>
          </div></div>
        </section>
        <section className="chap" id="haryana">
          <div className="wrap"><div className="panel"><h2>{c.hH}</h2><p>{c.hP}</p></div></div>
        </section>

        <section className="story" id="story" ref={story}>
          <div className="stick"><div className="wrap stage">
            <div className="steps" data-stage={active}>
              <h2>{c.sH}</h2>
              <p className="sample">{c.sNote}</p>
              <ol>
                {c.steps.map(([b, p], i) => (
                  <li key={b} aria-current={i === active ? "step" : undefined} className={i === active ? "on" : i < active ? "done" : ""}><span className="n">{i + 1}</span><b>{b}</b><p>{p}</p></li>
                ))}
              </ol>
            </div>
            <div className="parcel-slot" ref={parcelSlot} aria-hidden="true" />
            <div className="case" ref={caseRef} aria-label={c.caseT}>
              <header data-s="0" className={`lit${active===0?" current":""}`}><div><b>{c.caseT}</b><span>Khewat 112 · Khasra 45//12 · 1 killa</span></div><span className="pill">{c.sample}</span></header>
              <div data-s="1" className={`shares-block${active>=1?" lit":""}${active===1?" current":""}`}><h4>{c.shares}</h4>
                {(hi ? ["मीरा", "राजू", "विक्रम", "सीता"] : ["Meera", "Raju", "Vikram", "Sita"]).map((n, i) => <div key={n} className={`share${i === 3 ? " flag" : ""}`}><span>{n}</span><i /><em>¼</em></div>)}
              </div>
              <div className={`row bad${active >= 2 ? " lit" : ""}${active===2?" current":""}`} data-s="2"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={ICONS[2]} /></svg><span>{c.bad}</span></div>
              <div className={`row next${active >= 3 ? " lit" : ""}${active===3?" current":""}`} data-s="3"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={ICONS[3]} /></svg><span><b>{c.next}</b> {c.nextV}</span></div>
            </div>
          </div><p className="fieldnote">{c.fieldNote}</p></div>
        </section>

        <section className="band" id="how">
          <div className="wrap"><div className="panel">
            <div className="head"><h2>{c.fH}</h2><p>{c.fP}</p></div>
            <div className="feat">
              {c.feats.map(([h, p], i) => (
                <div key={h} id={i === 5 ? "helpers" : undefined}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={ICONS[i]} /></svg><h3>{h}</h3><p>{p}</p></div>
              ))}
            </div>
          </div></div>
        </section>
        <section className="band" id="real">
          <div className="wrap"><div className="panel">
            <div className="head"><h2>{c.rH}</h2><p>{c.rP}</p></div>
            <div className="facts">{c.facts.map(([n, s]) => <div key={n}><strong>{n}</strong><span>{s}</span></div>)}</div>
            <p className="note">{c.note}</p>
            <p style={{ marginTop: 18 }}><a className="btn o" href="/check" data-testid="home-proof-link">{hi ? "देखें: रिकॉर्ड का हिसाब कैसे जाँचते हैं →" : "See how we check a record adds up →"}</a></p>
          </div></div>
        </section>
        <section className="band" id="states">
          <div className="wrap"><div className="statesbox">
            <Suspense fallback={<p className="p-8 text-sm" role="status">{hi ? "नक्शा लोड हो रहा है…" : "Loading map…"}</p>}><IndiaMap /></Suspense>
          </div></div>
        </section>
        <section className="band" id="start" style={{ paddingBottom: 0 }}>
          <div className="wrap">
            <div className="panel cta">
              <div><h2>{c.cH}</h2><p>{c.cP}</p></div>
              <div className="acts"><AppLink dest={{ to: "/app" }} className="btn p">{c.start}</AppLink><AppLink dest={{ to: "/login", guest: true }} className="btn o">{c.tryDemo}</AppLink></div>
            </div>
          </div>
          <div className="footband"><div className="wrap">
            <footer className="foot">
              <div><a className="brand" href="#top">Gram Saathi <span className="hi">ग्राम साथी</span></a><p>{c.footLine}</p></div>
              <nav aria-label="Footer"><a href="#india">{c.where}</a><a href="#story">{c.sample}</a><a href="#how">{c.how}</a><a href="/privacy">{c.privacy}</a></nav>
              <small>{c.credits}{" "}
                <a href="https://commons.wikimedia.org/wiki/File:Aerial_view_of_agricultural_fields_in_Punjab,_India.jpg">{hi ? "फ़ोटो का स्रोत" : "Photograph source"}</a>{" · "}
                <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.
              </small>
            </footer>
          </div></div>
        </section>
      </main>
    </div>
  );
}

