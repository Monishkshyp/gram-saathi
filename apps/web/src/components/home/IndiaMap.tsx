import { useId, useMemo, useState } from "react";
import { ArrowRight, ExternalLink } from "lucide-react";
import { AppLink } from "@/components/nav";
import { STATES } from "@/lib/case/states";
import { useCase } from "@/lib/case/store";
import { cn } from "@/lib/utils";
import { coverageOf, type Coverage } from "./coverage";
import { MAP_STATES, MAP_VIEWBOX } from "./india-map-data";

const COVERAGE_TEXT: Record<Coverage, { en: string; hi: string }> = {
  researched: { en: "Initial Haryana workflow · local review needed", hi: "शुरुआती हरियाणा प्रक्रिया · स्थानीय जाँच ज़रूरी" },
  formats: { en: "Record names and field labels set up; rules still need local verification", hi: "रिकॉर्ड के नाम और फ़ील्ड तैयार; नियमों की स्थानीय पुष्टि बाकी" },
  generic: { en: "Generic record format; rules need local verification", hi: "सामान्य रिकॉर्ड प्रारूप; नियमों की स्थानीय पुष्टि ज़रूरी" },
};

/**
 * Clickable map of all 36 states and Union Territories (geometry © OpenStreetMap contributors). Pointer users click a state; keyboard and
 * screen-reader users use the state list under it, which drives the same details panel. The shapes are drawn by React, not injected into the page.
 */
export function IndiaMap() {
  const { lang } = useCase();
  const hi = lang === "hi";
  const [sel, setSel] = useState<string>("HR");
  const [hover, setHover] = useState<string | null>(null);
  const selectId = useId();
  const byCode = useMemo(() => new Map(MAP_STATES.map((s) => [s.code, s])), []);
  const info = (STATES as Record<string, (typeof STATES)[keyof typeof STATES]>)[sel];
  const cov = coverageOf(sel);
  const ordered = useMemo(() => [...MAP_STATES].sort((a, b) => Number(sel === a.code) - Number(sel === b.code)), [sel]); // selected state is drawn last so its outline is not covered
  const fillFor = (code: string) => {
    const c = coverageOf(code);
    return c === "researched" ? "fill-primary/70" : c === "formats" ? "fill-primary/35" : "fill-secondary";
  };
  return (
    <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-8" aria-labelledby="map-h" data-testid="india-map-section">
      <p className="font-mono text-xs uppercase tracking-widest text-primary">{hi ? "पूरा भारत" : "All of India"}</p>
      <h2 id="map-h" className="mt-2 font-display text-4xl font-bold md:text-5xl">{hi ? "36 राज्य और केंद्र शासित प्रदेश" : "36 states and Union Territories"}</h2>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        {hi ? "हर राज्य में ज़मीन के रिकॉर्ड का नाम और तरीका अलग है। किसी राज्य को चुनकर देखें कि ऐप उसके लिए आज क्या देता है।" : "Every state names and handles land records differently. Pick a state to see what the app offers for it today."}
      </p>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div>
          <svg viewBox={MAP_VIEWBOX} className="h-auto w-full" aria-hidden="true" data-testid="india-map">
            <g>
              {ordered.map((s) => (
                <path
                  key={s.code}
                  d={s.d}
                  fillRule="evenodd"
                  data-state={s.code}
                  onClick={() => setSel(s.code)}
                  onMouseEnter={() => setHover(s.code)}
                  onMouseLeave={() => setHover(null)}
                  className={cn("cursor-pointer stroke-border transition-colors", fillFor(s.code), sel === s.code ? "stroke-foreground [stroke-width:2.2]" : "[stroke-width:0.8]", hover === s.code && sel !== s.code && "fill-primary/50")}
                />
              ))}
            </g>
          </svg>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground" aria-label={hi ? "रंगों का अर्थ" : "Colour key"}>
            <li className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-sm bg-primary/70" /> {hi ? COVERAGE_TEXT.researched.hi : COVERAGE_TEXT.researched.en}</li>
            <li className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-sm bg-primary/35" /> {hi ? "रिकॉर्ड प्रारूप तैयार" : "Record formats set up"}</li>
            <li className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-sm border border-border bg-secondary" /> {hi ? "सामान्य प्रारूप" : "Generic format"}</li>
          </ul>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {hi ? "सीमाएँ केवल चित्रण के लिए हैं, सर्वेक्षण या कानूनी सीमा नहीं। " : "Boundaries are illustrative, not a survey or a legal border. "}
            © <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer noopener">OpenStreetMap contributors</a>
          </p>
        </div>
        <div>
          <label htmlFor={selectId} className="text-sm font-medium">{hi ? "राज्य चुनें" : "Choose a state"}</label>
          <select id={selectId} value={sel} onChange={(e) => setSel(e.target.value)} data-testid="map-state-select" className="mt-1 block h-11 w-full rounded-xl border border-input bg-background px-3">
            {[...MAP_STATES].sort((a, b) => a.name.localeCompare(b.name)).map((s) => {
              const st = (STATES as Record<string, (typeof STATES)[keyof typeof STATES]>)[s.code];
              return <option key={s.code} value={s.code}>{hi && st ? st.nameHi : (st?.name ?? s.name)}</option>;
            })}
          </select>
          {info && byCode.has(sel) && (
            <div className="mt-5 rounded-2xl border border-border p-5" aria-live="polite" data-testid="map-details">
              <h3 className="font-display text-2xl font-semibold">{hi ? info.nameHi : info.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{hi ? info.name : info.nameHi}</p>
              <p className={cn("mt-3 inline-block rounded-full px-3 py-1 text-xs font-semibold", cov === "researched" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground")} data-testid="map-coverage">{hi ? COVERAGE_TEXT[cov].hi : COVERAGE_TEXT[cov].en}</p>
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted-foreground">{hi ? "रिकॉर्ड" : "Land record"}</dt><dd>{info.recordName}</dd>
                <dt className="text-muted-foreground">{hi ? "म्यूटेशन" : "Mutation"}</dt><dd>{info.mutationTerm}</dd>
                <dt className="text-muted-foreground">{hi ? "स्थानीय अधिकारी" : "Local official"}</dt><dd>{info.fieldOfficer}</dd>
              </dl>
              <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <a href={info.portal.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-primary underline">{info.portal.name} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /><span className="sr-only"> (opens the official portal in a new tab)</span></a>
                <AppLink dest={{ to: "/login", guest: true }} className="inline-flex items-center gap-1 font-semibold text-primary">{hi ? "नमूना केस देखें" : "Try the sample case"} <ArrowRight className="h-4 w-4" aria-hidden="true" /></AppLink>
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
