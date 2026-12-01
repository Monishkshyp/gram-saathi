import { useMemo } from "react";
import { STATES } from "@/lib/case/states";
import { useCase } from "@/lib/case/store";
import { coverageOf } from "./coverage";
import { MAP_STATES } from "./india-map-data";

// Hero visual: the state outlines in light green, dashed "network" lines from the states the app has researched to the Gस hub.
// Purely decorative (aria-hidden); the clickable, keyboard-reachable map is the IndiaMap section further down.
const VIEW = "40 30 800 600";
const HUB = { x: 745, y: 250 };

export function HeroMap({ dim = false }: { dim?: boolean }) {
  const { lang } = useCase();
  const hi = lang === "hi";
  const researched = useMemo(
    () => MAP_STATES.filter((s) => coverageOf(s.code) === "researched" && (STATES as Record<string, unknown>)[s.code]),
    [],
  );
  const others = useMemo(() => MAP_STATES.filter((s) => !researched.includes(s) && s.code !== "AN" && s.code !== "LD"), [researched]);
  const line = (s: { cx: number; cy: number }) => `M${s.cx} ${s.cy} Q${(s.cx + HUB.x) / 2} ${Math.min(s.cy, HUB.y) - 60} ${HUB.x} ${HUB.y}`;
  return (
    <div className={dim ? "hero-map hero-map-dim" : "hero-map"} data-testid="hero-map">
      <div className="hero-map-badge">
        <span>{hi ? "भारत नेटवर्क" : "INDIA NETWORK"}</span>
        <strong>{hi ? "28 राज्य · 8 केंद्र शासित प्रदेश" : "28 states · 8 UTs"}</strong>
      </div>
      <svg viewBox={VIEW} className="hero-map-svg" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="hm-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e6f4b6" />
            <stop offset="1" stopColor="#a9d36b" />
          </linearGradient>
          <linearGradient id="hm-fill-on" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f3fbc9" />
            <stop offset="1" stopColor="#c5e87d" />
          </linearGradient>
        </defs>
        <g>
          {MAP_STATES.map((s) => (
            <path key={s.code} d={s.d} fillRule="evenodd" className={coverageOf(s.code) === "researched" ? "hm-state on" : "hm-state"} />
          ))}
        </g>
        <g>
          {others.map((s, i) => (
            <path key={s.code} className="hm-line" style={{ animationDelay: `${i * -0.7}s` }} d={line(s)} />
          ))}
          {researched.map((s, i) => (
            <path key={s.code} className="hm-line on" style={{ animationDelay: `${i * -1.3}s` }} d={line(s)} />
          ))}
          {others.map((s) => (
            <circle key={s.code} cx={s.cx} cy={s.cy} r="3" className="hm-dot off" />
          ))}
          {researched.map((s) => (
            <circle key={s.code} cx={s.cx} cy={s.cy} r="4.5" className="hm-dot" />
          ))}
        </g>
        <g transform={`translate(${HUB.x} ${HUB.y})`}>
          <circle r="62" className="hm-hub-ring" />
          <circle r="46" className="hm-hub" />
          <text x="-13" y="14" textAnchor="middle" className="hm-hub-g">G</text>
          <text x="20" y="18" textAnchor="middle" className="hm-hub-s">स</text>
        </g>
      </svg>
      <p className="hero-map-foot">
        <i aria-hidden="true" />
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer noopener">OpenStreetMap contributors</a> · {hi ? "केवल चित्रण" : "illustrative use only"}
      </p>
    </div>
  );
}
