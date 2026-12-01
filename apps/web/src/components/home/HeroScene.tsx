import { useCase } from "@/lib/case/store";

/**
 * Hero animation (12 s loop, pure SVG + CSS, no video): a farmer is unsure about a land paper, Sahayak arrives, the paper is scanned,
 * its fields appear one by one, the next step is shown and the GramSaathi mark pops in. All names and numbers are made-up sample data.
 * Honours prefers-reduced-motion by showing the finished scene.
 */
export function HeroScene() {
  const { lang } = useCase();
  const hi = lang === "hi";
  const ink = "#1c2b24";
  const L = hi
    ? { next: "अगला कदम", go: "तहसील दफ़्तर जाएँ", carry: "ले जाएँ: पहचान पत्र · पुरानी जमाबंदी", c1: "खसरा 112/5/2", c2: "क्षेत्र 0.80 हे.", c3: "म्यूटेशन: बाकी", sample: "नमूना रिकॉर्ड · चित्रण" }
    : { next: "NEXT STEP", go: "Visit the Tehsil office", carry: "Carry: ID · old Jamabandi copy", c1: "Khasra 112/5/2", c2: "Area 0.80 ha", c3: "Mutation: pending", sample: "Sample record · illustration" };
  return (
    <div className="hero-scene" data-testid="hero-scene" role="img" aria-label={hi ? "एनीमेशन: एक किसान ज़मीन के काग़ज़ को लेकर उलझन में है; सहायक आकर काग़ज़ पढ़ता है, जानकारी दिखाता है और अगला कदम बताता है।" : "Animation: a farmer is unsure about a land paper; Sahayak arrives, reads it, shows its fields and the next step."}>
      <svg viewBox="0 0 640 480" className="sc" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e3f0cf" /><stop offset="1" stopColor="#fbf8ee" /></linearGradient>
          <clipPath id="sc-clip"><rect width="640" height="480" rx="28" /></clipPath>
          <filter id="sc-glow" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="3" /></filter>
        </defs>
        <g clipPath="url(#sc-clip)">
          <rect width="640" height="480" fill="url(#sc-sky)" />
          <circle cx="560" cy="96" r="34" fill="#f8e08a" />
          <g className="sc-cloud"><ellipse cx="120" cy="70" rx="46" ry="14" fill="#fff" opacity=".85" /><ellipse cx="150" cy="60" rx="30" ry="12" fill="#fff" opacity=".85" /></g>
          <g className="sc-cloud sc-cloud2"><ellipse cx="420" cy="40" rx="40" ry="12" fill="#fff" opacity=".8" /><ellipse cx="445" cy="32" rx="24" ry="10" fill="#fff" opacity=".8" /></g>
          <path d="M0 380 C120 340 220 350 330 372 C440 394 540 350 640 360 V480 H0Z" fill="#b9dd8a" />
          <path d="M0 420 C140 392 260 410 380 424 C500 438 580 410 640 414 V480 H0Z" fill="#8fc46a" />

          {/* charpai + farmer */}
          <g>
            <rect x="46" y="372" width="238" height="14" rx="5" fill="#b88a5a" />
            <rect x="58" y="386" width="10" height="34" rx="3" fill="#8a6540" /><rect x="262" y="386" width="10" height="34" rx="3" fill="#8a6540" />
            <path d="M92 372 C92 322 120 292 160 292 C200 292 228 322 228 372 Z" fill="#fff" />
            <path d="M98 366 C94 318 118 292 160 292 C202 292 226 318 222 366 L198 372 L124 372 Z" fill="#5d625d" />
            <path d="M146 292 L160 334 L174 292 Z" fill="#fff" />
            <circle cx="160" cy="262" r="26" fill="#d9a47a" />
            <path d="M131 258 C129 224 150 212 162 212 C182 212 194 228 191 256 C183 246 172 241 160 241 C148 241 138 246 131 258 Z" fill="#fff" stroke="#cdd3cd" strokeWidth="1.5" />
            <circle cx="190" cy="232" r="9" fill="#fff" stroke="#cdd3cd" strokeWidth="1.5" />
            <g className="sc-worry" fill="none" stroke={ink} strokeLinecap="round" strokeWidth="2.2">
              <circle cx="150" cy="263" r="2.4" fill={ink} stroke="none" /><circle cx="170" cy="263" r="2.4" fill={ink} stroke="none" />
              <path d="M143 254 L155 258 M177 254 L165 258" /><path d="M151 281 Q160 274 169 281" />
            </g>
            <g className="sc-happy" fill="none" stroke={ink} strokeLinecap="round" strokeWidth="2.2">
              <circle cx="150" cy="263" r="2.4" fill={ink} stroke="none" /><circle cx="170" cy="263" r="2.4" fill={ink} stroke="none" />
              <path d="M143 257 Q150 253 156 257 M164 257 Q170 253 177 257" /><path d="M150 273 Q160 285 170 273" />
            </g>
            {/* the paper */}
            <g className="sc-paper">
              <rect x="165" y="300" width="70" height="52" rx="3" fill="#fffbe8" stroke="#c9b98a" strokeWidth="1.5" />
              <rect x="171" y="306" width="30" height="5" rx="2" fill="#c9b98a" />
              <path d="M171 318 H229 M171 326 H229 M171 334 H215 M171 342 H225" stroke="#d8cba2" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="219" cy="309" r="5" fill="none" stroke="#c9604a" strokeWidth="1.6" opacity=".8" />
            </g>
            <circle cx="170" cy="354" r="7" fill="#d9a47a" /><circle cx="232" cy="354" r="7" fill="#d9a47a" />
          </g>

          {/* worry marks */}
          <g className="sc-q" fill="#1a3e2d" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="800">
            <text x="96" y="214" fontSize="34">?</text><text x="166" y="190" fontSize="40">?</text><text x="222" y="206" fontSize="30">?</text>
          </g>

          {/* scan beam, over the enlarged paper */}
          <g className="sc-scan"><rect x="280" y="147" width="140" height="5" rx="2.5" fill="#d5ee8e" filter="url(#sc-glow)" /><rect x="280" y="148" width="140" height="3" rx="1.5" fill="#9bd14a" /></g>

          {/* field chips */}
          {[{ y: 140, t: L.c1, c: "sc-chip1" }, { y: 190, t: L.c2, c: "sc-chip2" }, { y: 240, t: L.c3, c: "sc-chip3" }].map((x) => (
            <g key={x.c} className={x.c}>
              <rect x="448" y={x.y} width="170" height="38" rx="19" fill="#fff" stroke="#1a3e2d" strokeOpacity=".14" />
              <circle cx="467" cy={x.y + 19} r="9" fill="#245b40" />
              <path d={`M462.5 ${x.y + 19} l3.3 3.3 l6 -6.5`} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <text x="484" y={x.y + 24} fontSize="13.5" fontWeight="700" fill="#1a3e2d" fontFamily="Hanken Grotesk, Mukta, sans-serif">{x.t}</text>
            </g>
          ))}

          {/* next step card + brand mark */}
          <g className="sc-card">
            <rect x="28" y="40" width="258" height="92" rx="18" fill="#fff" stroke="#1a3e2d" strokeOpacity=".14" />
            <text x="48" y="66" fontSize="10.5" letterSpacing="2" fontWeight="700" fill="#4d7a2a" fontFamily="IBM Plex Mono, monospace">{L.next}</text>
            <text x="48" y="92" fontSize="18" fontWeight="800" fill="#1a3e2d" fontFamily="Bricolage Grotesque, Mukta, sans-serif">{L.go}</text>
            <text x="48" y="114" fontSize="12" fill="#4a5d52" fontFamily="Hanken Grotesk, Mukta, sans-serif">{L.carry}</text>
          </g>
          <g className="sc-logo">
            <rect x="340" y="40" width="190" height="52" rx="26" fill="#e7f5b8" stroke="#1a3e2d" strokeOpacity=".2" />
            <rect x="348" y="48" width="36" height="36" rx="11" fill="#bfe477" />
            <text x="366" y="72" textAnchor="middle" fontSize="17" fontWeight="900" fill="#153c2d" fontFamily="Bricolage Grotesque, Mukta, sans-serif">Gस</text>
            <text x="394" y="73" fontSize="17" fontWeight="800" fill="#153c2d" fontFamily="Bricolage Grotesque, sans-serif">GramSaathi</text>
          </g>

          {/* Sahayak arrives */}
          <g className="sc-helper">
            <g transform="translate(470 318) scale(.98)">
              <path d="M6 124 C6 96 26 84 50 84 C74 84 94 96 94 124 Z" fill="#245b40" />
              <path d="M36 85 L50 104 L64 85 Z" fill="#fffdf3" />
              <circle cx="70" cy="103" r="6" fill="#d5ee8e" />
              <rect x="43" y="72" width="14" height="16" rx="5" fill="#d99c70" />
              <ellipse cx="50" cy="52" rx="21" ry="24" fill="#e8b48a" />
              <path d="M28 50 C26 27 40 20 52 20 C67 20 75 31 72 50 C69 41 60 36 50 36 C41 36 33 41 28 50 Z" fill={ink} />
              <g fill="none" stroke={ink} strokeWidth="1.7"><circle cx="41.5" cy="53" r="7" /><circle cx="58.5" cy="53" r="7" /><path d="M48.5 52.5 H51.5" /></g>
              <circle cx="41.5" cy="53.5" r="2.5" fill={ink} /><circle cx="58.5" cy="53.5" r="2.5" fill={ink} />
              <path d="M43 64 Q50 70 57 64" fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" />
              <path d="M18 104 C6 92 4 80 10 70" fill="none" stroke="#245b40" strokeWidth="11" strokeLinecap="round" />
              <circle cx="10" cy="64" r="7.5" fill="#e3ab80" />
            </g>
          </g>
          <text x="24" y="466" fontSize="11" fill="#2d4a3a" opacity=".75" fontFamily="Hanken Grotesk, Mukta, sans-serif">{L.sample}</text>
        </g>
      </svg>
    </div>
  );
}
