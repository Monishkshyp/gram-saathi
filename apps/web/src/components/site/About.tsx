import "./about.css";
import { CONTACT_EMAIL, FEATURES, LIMITS, PRIVACY, RELEASE, REPO_URL, SOURCES, STATUS_LABEL, type Status } from "./about-data";

/**
 * About Gram Saathi (/about). Static content only: no sign-in, uploads, WhatsApp or AI calls.
 * Reviewed first as a standalone preview; evidence for each status is in docs/evidence/ABOUT_PAGE.md.
 */

const BADGE: Record<Status, string> = { live: "b-live", team: "b-team", test: "b-test", plan: "b-plan", pend: "b-pend" };
const Badge = ({ s, children }: { s: Status; children?: React.ReactNode }) => <span className={`badge ${BADGE[s]}`}>{children ?? STATUS_LABEL[s]}</span>;

const Tick = ({ stroke = "#cbe86b" }: { stroke?: string }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="3" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
);
const Warn = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 3 2 20h20z" /><path d="M12 10v4M12 17v.5" /></svg>
);
const Doc = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 3h9l4 4v14H6z" /><path d="M9 11h7M9 15h5" /></svg>
);

function Head({ num, title, children }: { num: string; title: string; children: React.ReactNode }) {
  return (
    <div className="head">
      <div><p className="num">{num}</p><h2>{title}</h2></div>
      <p>{children}</p>
    </div>
  );
}

const JOURNEY: [string, string][] = [
  ["Upload", "Send a photo or PDF of the land record. Pages that can’t be read are refused, not guessed."],
  ["Review and correct", "See what the AI read, field by field. Fix anything wrong; your corrections are kept."],
  ["Add relevant information", "Answer short questions, such as whether each owner is alive and who is in the family."],
  ["Prepare the next step", "Get the problems found, the office to visit, what to carry and what to ask."],
];

const TERMS: [string, string?][] = [["Jamabandi", "जमाबंदी"], ["Khewat", "खेवट"], ["Khatauni", "खतौनी"], ["Khasra", "खसरा"], ["Intkal / mutation", "इंतक़ाल"], ["Patwari", "पटवारी"], ["Kanal · marla · sarsai"]];

export function About() {
  return (
    <div className="gs-about" data-testid="about-page">
      <a className="skip" href="#about-main">Skip to content</a>

      <header className="top">
        <div className="wrap">
          <a className="brand" href="/" aria-label="Gram Saathi home"><span className="mark" aria-hidden="true">स</span>Gram Saathi <small lang="hi">ग्राम साथी</small></a>
          <nav className="topnav" aria-label="On this page">
            <a className="btn ghost" href="#how">How it works</a>
            <a className="btn ghost" href="#tested">What we’ve tested</a>
            <a className="btn leaf hide-s" href="/">Open Gram Saathi</a>
          </nav>
        </div>
      </header>

      <main id="about-main">
        <div className="hero" id="about-top">
          <div className="wrap">
            <div>
              <p className="eyebrow">About Gram Saathi</p>
              <h1>Understand your land papers. Know what to check next.</h1>
              <p className="hi" lang="hi">अपने ज़मीन के काग़ज़ समझें। जानें आगे क्या जाँचना है।</p>
              <p className="lede">Many families hold a <strong>Jamabandi</strong> but find it hard to read, hard to check, and unclear what to ask after an owner dies. Gram Saathi reads the paper with you, helps you spot and correct mistakes, keeps your corrections, and prepares a clearer next step, on <strong>WhatsApp</strong> or the <strong>website</strong>.</p>
              <div className="actions">
                <a className="btn leaf" href="#how">How it works</a>
                <a className="btn ghost" href="#tested">What we’ve tested</a>
              </div>
              <ul className="truths">
                <li><Tick />An AI reading is a draft. You review it.</li>
                <li><Tick />Your confirmation is not a legal certificate.</li>
                <li><Tick />Guidance only. Revenue officers decide mutations.</li>
              </ul>
            </div>

            <figure className="readback" aria-label="Illustration: a land record being read back for review" style={{ margin: 0 }}>
              <header><b>Jamabandi, read back</b><span>Invented example</span></header>
              <div className="field"><span className="k">Owner</span><span className="v">Ramesh Kumar</span><span className="chip ask">Alive?</span></div>
              <div className="field"><span className="k">Khewat</span><span className="v mono">112</span><span className="chip ok">You confirmed</span></div>
              <div className="field"><span className="k">Khasra</span><span className="v mono">45//12</span><span className="chip check">Please check</span></div>
              <div className="field"><span className="k">Area</span><span className="v">8 kanal</span><span className="chip ok">You confirmed</span></div>
              <p className="note">Record numbers with “/” are always shown for you to compare character by character.</p>
              <div className="next"><b>Next step to prepare:</b> questions and papers for the patwari about recording inheritance (mutation).</div>
            </figure>
          </div>
        </div>

        {/* 1. Problem */}
        <section id="problem">
          <div className="wrap">
            <Head num="1 · The problem" title="The paper exists. Understanding it is the hard part.">A Jamabandi records who holds which land and in what share. It is written in revenue terms many families never use, and small errors are easy to miss until they block something important.</Head>
            <div className="grid g3">
              <article className="card">
                <div className="ico" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h12l4 4v12H4z" /><path d="M8 10h8M8 14h8M8 18h5" /></svg></div>
                <h3>Hard to read</h3>
                <p>Terms like khewat, khatauni and khasra, record numbers such as <span className="mono">45//12</span>, and shares written as fractions.</p>
              </article>
              <article className="card">
                <div className="ico" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5" /></svg></div>
                <h3>Hard to check</h3>
                <p>A misspelt name, a wrong number or shares that don’t add up can go unnoticed until a sale, loan or scheme application.</p>
              </article>
              <article className="card">
                <div className="ico" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v4M5 21v-6a7 7 0 0 1 14 0v6" /><path d="M3 21h18" /></svg></div>
                <h3>Unclear after a death</h3>
                <p>When an owner dies, families often don’t know what to ask, which office to visit, or which papers to carry.</p>
              </article>
            </div>
          </div>
        </section>

        {/* 2. Journey */}
        <section id="how" className="alt">
          <div className="wrap">
            <Head num="2 · How it works" title="Four steps, at your pace.">The same journey on the website and, in a shorter form, on WhatsApp. Nothing reaches your record until you confirm it.</Head>
            <ol className="journey">
              {JOURNEY.map(([h, p]) => (
                <li key={h}><h3>{h}</h3><p>{p}</p><div className="who"><span>Website</span><span>WhatsApp</span></div></li>
              ))}
            </ol>
            <div className="callout" role="note">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.5" /></svg>
              <p><b>AI proposes, you confirm.</b> Confirming records what you checked. It does not make the record legally correct, and Gram Saathi does not certify ownership.</p>
            </div>
          </div>
        </section>

        {/* 3. Haryana */}
        <section id="haryana">
          <div className="wrap">
            <Head num="3 · Why Haryana first" title="One region, understood properly.">Land records differ by state: the documents, the offices and even the units have different names. Starting with Haryana lets us work with one set of records, its terminology and its official guidance, instead of thin advice for everywhere.</Head>
            <div className="grid g2">
              <div className="card">
                <h3>The records and words we work with</h3>
                <div className="terms">
                  {TERMS.map(([en, hi]) => <span key={en}>{en}{hi && <i lang="hi">{hi}</i>}</span>)}
                </div>
              </div>
              <div className="card">
                <h3>What “Haryana first” does not mean</h3>
                <p>It does not mean complete coverage of Haryana law or every local practice. Situations our rules don’t cover are marked for expert review rather than answered.</p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Vision */}
        <section id="vision" className="deep">
          <div className="wrap">
            <p className="num vision-num">4 · Our vision</p>
            <p className="vision">Help families approach land processes with <em>understandable information</em>, <em>organised papers</em> and <em>clearer questions</em>.</p>
            <div className="grid g3 pillars">
              <div className="card"><h3>Understandable information</h3><p>Plain Hindi and English explanations of what the paper says.</p></div>
              <div className="card"><h3>Organised papers</h3><p>The reading, your corrections and family details kept together in one case.</p></div>
              <div className="card"><h3>Clearer questions</h3><p>Arrive at the office knowing what to ask and what to carry. Revenue officers decide whether to record a mutation.</p></div>
            </div>
          </div>
        </section>

        {/* 5 + 6. Evidence */}
        <section id="tested">
          <div className="wrap">
            <Head num="5 · What is available today" title="What you can use, and how we know.">We separate three things: what is in the deployed release, what has been tested (and where), and what is still being built. Code on a branch is not counted as available.</Head>

            <dl className="status-bar" aria-label="Release and evidence summary">
              <div><dt>Release checked</dt><dd><span className="mono">staging @ {RELEASE.commit}</span><small>Staging service, working prototype, not production. Live from {RELEASE.liveSince}.</small></dd></div>
              <div><dt>Web app and server</dt><dd>Both confirmed<small>The hosting deploy record listed {RELEASE.commit} as live for the one service that builds both, and the served web files matched a rebuild of it.</small></dd></div>
              <div><dt>WhatsApp connection</dt><dd><Badge s="team" /><small>The bot code is in this release. The team ran the full photo-to-checklist journey on a real phone after it went live: on 16 Dec 2026 with an invented record, and on 20 Dec 2026 with one real record from a team member’s family, used with their agreement. Not independently checked.</small></dd></div>
              <div><dt>Evidence last checked</dt><dd>{RELEASE.checked} · <Badge s="pend">Partial</Badge><small>Release identity, links, local tests, and the website share example checked live. WhatsApp and one real record checked by the team.</small></dd></div>
            </dl>

            <p className="callout warn" role="note" style={{ margin: "0 0 18px" }}><span><b>Statuses describe release {RELEASE.commit}.</b> It went live on {RELEASE.liveSince} and includes the WhatsApp corrections, the Haryana inheritance checklist, WhatsApp chats that survive a server restart, and the guarded website share example. All passed automated tests before release. The website share example has since been checked live, and the team has run the WhatsApp journey on a real phone and tried one real land record on the website and on WhatsApp. This About page adds no features.</span></p>
            <ul className="legend" aria-label="Status labels">
              <li><Badge s="live" /> in release {RELEASE.commit}</li>
              <li><Badge s="test" /> with environment and date</li>
              <li><Badge s="team" /> reported by the team, not independently checked</li>
              <li><Badge s="plan" /> planned or being built</li>
              <li><Badge s="pend" /> not yet confirmed</li>
            </ul>

            <ul className="features">
              {FEATURES.map(f => (
                <li key={f.t}>
                  <div className="row"><h3>{f.t}</h3><span className="badges">{f.s.map(s => <Badge key={s} s={s} />)}</span></div>
                  <p>{f.d}</p>
                </li>
              ))}
            </ul>

            <div id="checked">
              <div className="head checked-head">
                <div><p className="num">6 · What we have checked</p><h2>Three kinds of evidence. Not interchangeable.</h2></div>
                <p>Passing software tests shows the app follows its rules. It does not tell you how accurately it reads real, messy papers; only a real-document evaluation can, and we haven’t done one yet. So far the team has tried one real record.</p>
              </div>
              <div className="tiers">
                <article className="tier t1">
                  <header><Badge s="test" /><h3>Software tests</h3><p className="what">Show the application behaves as specified.</p></header>
                  <ul>
                    <li><span className="big">482<small>passed, 0 failed</small></span><span className="meta">Local run, 16 Dec 2026, commit <span className="mono">98fc3ed</span>: 164 rules (shares, area units, succession checks, housing), 268 server, 50 web. 6 server tests skipped locally because they need a database; CI runs them.</span></li>
                    <li>GitHub Actions CI passed<span className="meta">CI, with real Postgres and browser checks: <span className="mono">98fc3ed</span> (staging, 16 Dec).</span></li>
                  </ul>
                  <p className="not"><b>Does not show:</b> how accurately the AI reads real documents.</p>
                </article>
                <article className="tier t2">
                  <header><Badge s="test" /><h3>Synthetic document tests</h3><p className="what">Show behaviour on invented example documents.</p></header>
                  <ul>
                    <li>Three end-to-end journeys on the live staging service<span className="meta">29 Nov 2026, real sign-in, storage and AI, invented papers. Included a photo-style image, an unreadable page (refused) and a planted instruction (ignored). Earlier release; commit not recorded in the evidence file.</span></li>
                    <li>WhatsApp bot on a real phone<span className="meta">12 Dec 2026, staging with a Meta test number, invented record. Team-reported; Hindi flow and delete reported checked after fixes; no recording.</span></li>
                    <li>Website share example on the live staging service<span className="meta">16 Dec 2026, release <span className="mono">{RELEASE.commit}</span>, the sample family in guest mode (nothing saved). Ten scenarios, plus a death before 9 Sep 2005: numbers only when every condition was answered; each exception removed them with its reason.</span></li>
                    <li>Corrections and checklist on invented readings<span className="meta">Before release, automated: 39 of 39 checks pass when 5 invented readings are corrected by typing; 11 invented checklist scenarios pass; 12 invented family cases for the website share example. The WhatsApp ones have not yet been repeated live.</span></li>
                    <li>A known misreading<span className="meta">12 Dec 2026: the AI read <span className="mono">112//5/2</span> as <span className="mono">112/5/2</span> in 4 of 4 tries. That is why every record number with “/” is always shown for you to check.</span></li>
                  </ul>
                  <p className="not"><b>Does not show:</b> results on real records, which vary in handwriting, print and photo quality.</p>
                </article>
                <article className="tier t3">
                  <header><Badge s="team" /><h3>Real documents</h3><p className="what">One real record tried by the team. A formal evaluation, which would measure reading against many reviewed real records, is not yet done.</p></header>
                  <ul>
                    <li><span className="big">1<small>real record, every field matched</small></span><span className="meta">19–20 Dec 2026, team check on the staging service: one Haryana Jamabandi from a team member’s family, used with their agreement, on the website (reading and confirming, family, issues, checklist, record check) and on WhatsApp. The team compared every field the AI read with the paper; none needed correcting. The record is not published anywhere.</span></li>
                    <li>No accuracy figure<span className="meta">No accuracy figure exists, and none is claimed: one record cannot give one.</span></li>
                    <li>Evaluation method in the release<span className="meta">Tools to measure reading, correction and checklist quality. So far run on invented examples only.</span></li>
                    <li>What it needs<span className="meta">Permitted real Jamabandi photos, clear permission for AI processing, and two independent reviewers.</span></li>
                  </ul>
                  <p className="not"><b>Until then:</b> treat every reading as a draft to review.</p>
                </article>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Sources */}
        <section id="sources" className="alt">
          <div className="wrap">
            <Head num="7 · Sources behind the guidance" title="Rules come from law and official guidance.">A cited source supports a rule or an instruction. <b>It does not verify your case.</b> Whether a rule applies to your family depends on facts only you and the office can confirm.</Head>
            <div className="law">
              <div className="card"><h3>Hindu Succession Act, 1956</h3><p>Where applicable. The record check models Class I heirs (sections 8–10). Anything outside that is sent to expert review.</p></div>
              <div className="card"><h3>Land-revenue law applicable to Haryana</h3><p>The Punjab Land Revenue Act, 1887, as applied in Haryana; used for partition checks (Chapter IX) and Haryana area units.</p></div>
              <div className="card"><h3>Official Haryana procedural guidance</h3><p>Government guides and services for mutation, record copies and status checks, cited below.</p></div>
            </div>
            <div className="grid g3">
              {SOURCES.map(s => (
                <article className="card src" key={s.t}>
                  <div className="row"><h3>{s.t}</h3><Badge s={s.st[0]}>{s.st[1]}</Badge></div>
                  <p className="lbl">{s.lbl}</p>
                  <a href={s.url} rel="noopener noreferrer" target="_blank">Open the source<span className="sr-only"> ({s.t}, opens in a new tab)</span></a>
                  <span className="url">{s.url.replace("https://", "")}</span>
                  <details><summary>What this source covers</summary><div className="body">{s.more.map(m => <p key={m}>{m}</p>)}</div></details>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 8. Limits */}
        <section id="limits">
          <div className="wrap">
            <Head num="8 · Remaining work and limitations" title="What Gram Saathi can’t do, yet or ever.">We would rather you know these before you rely on anything the app says.</Head>
            <div className="grid g2 limits">
              {LIMITS.map(([h, p]) => <div className="card" key={h}><h3><Warn />{h}</h3><p>{p}</p></div>)}
            </div>
          </div>
        </section>

        {/* 9. Privacy */}
        <section id="privacy" className="alt">
          <div className="wrap">
            <Head num="9 · Privacy" title="Land and family records are sensitive.">These are statements from our privacy page, not independent proof. Each one is marked with what has actually checked it so far. Gram Saathi has not had a formal legal or privacy review.</Head>
            <div className="grid g2">
              <div className="card">
                <h3>What our privacy page says</h3>
                <ul className="pv">
                  {PRIVACY.map(([p, e]) => <li key={p}><Doc /><span>{p}<span className="ev">{e}</span></span></li>)}
                </ul>
              </div>
              <div className="card">
                <h3>What we can’t control</h3>
                <p>WhatsApp (Meta) and the AI provider keep their own copies under their own terms; deleting your data with us does not delete theirs. Our database host may keep backups until they expire.</p>
                <p className="privacy-link"><a className="btn line" href="/privacy">Read the full privacy page</a></p>
              </div>
            </div>
          </div>
        </section>

        {/* 10. Team */}
        <section id="team">
          <div className="wrap">
            <Head num="10 · Team and contact" title="Who builds Gram Saathi.">A student hackathon project by Team All Is Well, built in the open.</Head>
            <div className="grid g2">
              <div className="card">
                <h3>Team All Is Well</h3>
                <p>We design, build and test Gram Saathi, and we are responsible for what this page claims.</p>
              </div>
              <div className="card">
                <h3>Contact</h3>
                <p>Source code and issues: <a href={REPO_URL} rel="noopener noreferrer" target="_blank">github.com/Monishkshyp/gram-saathi</a></p>
                <p>Security problems: please use GitHub’s private “Report a vulnerability” on the repository, not a public issue.</p>
                <p>Email: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <span><b>Gram Saathi</b> · Statuses checked against release {RELEASE.commit} · Evidence last checked {RELEASE.checked} (partial)</span>
          <span><a href="#about-top">Back to top</a></span>
        </div>
      </footer>
    </div>
  );
}
