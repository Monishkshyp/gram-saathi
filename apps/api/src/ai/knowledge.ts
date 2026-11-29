/**
 * Official-source knowledge pack for Sahayak (Ask Saathi) + grounding helpers.
 * Entries are short paraphrases of OFFICIAL pages, each with url/date/status, kept in step with packages/domain/src/pmay-facts.ts
 * (a test fails if the amounts drift). The model may state scheme rules ONLY from these entries and must cite them as [S1]...
 * Nothing here is invented; `status: 'draft'` marks guidance that is not the current official summary.
 */
import { assistanceFor, type StateCode } from '@gram-saathi/domain';
export interface KnowledgeEntry { id: string; topic: string; text: string; title: string; url: string; date: string; retrievedAt: string; status: 'official' | 'draft'; keywords: RegExp }

const PIB_NOV24 = { title: 'PIB (Ministry of Rural Development): PMAY-G, 19 Nov 2024', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713', retrievedAt: '2026-11-29', date: '2024-11-19' };
const PIB_DEC24 = { title: 'PIB, Ministry of Rural Development, revised exclusions, 3 Dec 2024', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091', retrievedAt: '2026-11-29', date: '2024-12-03' };
const PIB_AUG24 = { title: 'PIB: Cabinet approval of PMAY-G 2024-25 to 2028-29, 9 Aug 2024', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2043921', retrievedAt: '2026-11-29', date: '2024-08-09' };
const PIB_APR25 = { title: 'PIB, Ministry of Rural Development, 1 Apr 2025', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2117394', retrievedAt: '2026-11-29', date: '2025-04-01' };

export const KNOWLEDGE_PACK: KnowledgeEntry[] = [
  { id: 'S1', topic: 'PMAY-G unit assistance per house', status: 'official', ...PIB_AUG24,
    text: 'Unit assistance is Rs 1.20 lakh per house in plain areas and Rs 1.30 lakh in the North-Eastern States, Himachal Pradesh, Uttarakhand, the UT of Jammu and Kashmir and the UT of Ladakh.',
    keywords: /pmay|awaas|awas|आवास|amount|how much|kitna|कितन|assistance|सहायता|lakh|लाख|unit|hill|hilly|पहाड़|plain|himachal|uttarakhand|ladakh|haryana|हरियाणा|हिमाचल|₹/i },
  { id: 'S2', topic: 'PMAY-G households that are excluded', status: 'official', ...PIB_DEC24,
    text: 'Revised FY2024-29 exclusions: motorised three/four-wheeler; mechanised three/four-wheeler agricultural equipment; KCC limit Rs 50,000 or above; any government-employed member; government-registered non-agricultural enterprise; any family member earning over Rs 15,000 monthly; income tax; professional tax; 2.5 acres or more of irrigated land; 5 acres or more of unirrigated land. Refrigerator, landline, motorised two-wheeler and fishing-boat criteria were removed. Pucca roof and/or wall or more than two rooms are filtered out first.',
    keywords: /exclu|eligib|पात्र|kcc|kisan credit|income|आय|tax|कर|fridge|refrigerator|landline|irrigat|सिंचित|acre|एकड़|govt|government employee|सरकारी|motor|vehicle|वाहन|who can|qualif|farm|agricultural|enterprise|business|boat|pucca|roof|wall|rooms?|कौन|फ्रिज|रेफ्रिजरेटर/i },
  { id: 'S3', topic: 'PMAY-G eligible houses and the Awaas+ list', status: 'official', ...PIB_NOV24,
    text: 'Eligibility is based on houses with zero, one or two rooms with kutcha walls and roof as per SECC 2011, and the Awaas+ list. Where a household has more than one room, priority goes to those with fewer rooms.',
    keywords: /awaas\+|awaas plus|awas\+|list|सूची|secc|kutcha|kuccha|कच्चा|room|कमरे|houseless|eligib|पात्र|survey|सर्वे/i },
  { id: 'S4', topic: 'PMAY-G convergence: toilet, MGNREGA, loan', status: 'official', ...PIB_NOV24,
    text: 'Convergence support listed by PIB: up to Rs 12,000 for a toilet under SBM-G; up to 95 days of MGNREGA unskilled employment at Rs 90.95 per day (PIB figure; State wage rates differ); a free LPG connection under PMUY; an institutional loan of up to Rs 70,000 at 3% reduced interest.',
    keywords: /toilet|शौचालय|sbm|mgnrega|nrega|मनरेगा|wage|मजदूरी|loan|ऋण|लोन|lpg|pmuy|convergence/i },
  { id: 'S5', topic: 'PMAY-G instalments (split not fixed in official pages found)', status: 'official', ...PIB_APR25,
    text: 'The April 2025 official reply confirms unit assistance and convergence support, but does not specify the percentage or amount of the first instalment. No fixed percentage split has been verified in this source pack. Do not infer a split or payment deadline; ask the State/UT or block office to confirm the applicable stages and amounts.',
    keywords: /install?ment|kist|किस्त|stage|चरण|when.*paid|payment|भुगतान|first payment|last payment|plinth|lintel/i },
];

const SCHEME_Q = /pmay|awaas|awas|आवास|yojana|योजना|scheme|subsid|सब्सिडी|eligib|पात्र|exclu|install?ment|kist|किस्त|kcc|mgnrega|मनरेगा|toilet|शौचालय|benefit|लाभ|\bgrant\b|assistance|सहायता/i;

export const isSchemeRuleQuestion = (message: string, recentUserText = ''): boolean => SCHEME_Q.test(message) || (PMAY_TOPIC.test(recentUserText) && KNOWLEDGE_PACK.some(e => e.keywords.test(message)));
/** The pack only covers PMAY-G. An entry is offered only when the conversation is about PMAY-G, so another scheme's question can never be answered with PMAY-G rules. */
const PMAY_TOPIC = /pmay|awaas|awas\b|आवास|pradhan mantri awa|indira awa|\biay\b|awaas\+/i;
const OTHER_TOPIC = /pmay[- ]?u\b|pmay.*urban|urban.*pmay|शहरी|pm[- ]?kisan|ladli behna/i;
const OWN_TOPIC = /toilet|शौचालय|mgnrega|nrega|मनरेगा/i; // convergence entry S4 is also useful on its own
export const retrieve = (message: string, recentUserText = ''): KnowledgeEntry[] => {
  if (OTHER_TOPIC.test(message)) return [];
  if (OTHER_TOPIC.test(recentUserText) && !/pmay[- ]?g\b|gramin|ग्रामीण/i.test(message)) return [];
  const onTopic = PMAY_TOPIC.test(message) || PMAY_TOPIC.test(recentUserText);
  return KNOWLEDGE_PACK.filter(e => e.keywords.test(message) && (onTopic || (e.id === 'S4' && OWN_TOPIC.test(message))));
};
const toCitation = (e: KnowledgeEntry) => ({ id: e.id, title: e.title, url: e.url, date: e.date, retrievedAt: e.retrievedAt, status: e.status });
export type Citation = ReturnType<typeof toCitation>;

/** Entries sent to the model as data. Only the retrieved ones, so an unrelated question cannot cite an unrelated rule. */
export const sourcesForModel = (entries: KnowledgeEntry[]) => entries.map(e => ({ id: e.id, topic: e.topic, officialText: e.text, status: e.status, url: e.url, date: e.date, retrievedAt: e.retrievedAt }));

/**
 * Deterministic figures the model may quote. It must not compute money or share figures itself.
 * Comes from the shared domain package (the same table the web screens use).
 */
export const pmayUnitAssistanceInr = (state: string): number => assistanceFor(state as StateCode);
export const verifiedCalculations = (state: string) => ({ pmayUnitAssistanceInr: pmayUnitAssistanceInr(state), basis: `Rate for the case's state (${state}) from sources S1`, instalmentSplit: 'not verified in the provided source pack; confirm stages locally and do not state a fixed split' });

export function refusalText(lang: string): string {
  const hi = lang === 'hi';
  const covered = hi ? 'मेरे पास अभी केवल PMAY-G (प्रधानमंत्री आवास योजना – ग्रामीण) के सत्यापित सरकारी स्रोत हैं।' : 'I currently hold verified official sources for PMAY-G (Pradhan Mantri Awaas Yojana – Gramin) only.';
  const advice = hi ? 'इस सवाल का भरोसेमंद सरकारी स्रोत मेरे पास नहीं है, इसलिए मैं अनुमान से जवाब नहीं दूँगा। कृपया अपनी ग्राम पंचायत, ब्लॉक कार्यालय या संबंधित सरकारी पोर्टल से पुष्टि करें, या "योजनाएँ" स्क्रीन पर PMAY-G की प्रारंभिक जाँच करें।' : "I don't have a reliable official source for that, so I won't guess. Please confirm with your gram panchayat, block office or the scheme's official portal, or use the Schemes screen for the PMAY-G first look.";
  return `${advice} ${covered}`;
}

/** These checks detect unsupported figures/citations and known contradictions; they are not a general semantic proof. */
export interface Grounding { status: 'grounded' | 'not_applicable' | 'unverified_figures' | 'uncited' | 'unverified_claims'; unverifiedFigures: string[] }
const FIG = /(?:₹|rs\.?\s?|inr\s?)\s?([\d,]+(?:\.\d+)?)(?:\s?(lakh|लाख))?|(\d+(?:\.\d+)?)\s?(lakh|लाख|acres?|एकड़|%|percent|days|दिन)/giu;
const FRAC = /(?<![\d/.])(\d{1,3})\s?\/\s?(\d{1,3})(?![\d/])/g;
const clean = (s: string) => s.replace(/[*_`]/g, '').replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x966));
function figuresIn(text: string) {
  const t = clean(text); return [...t.matchAll(FIG)].map(m => {
    const unit = m[2] ?? m[4] ?? '', value = Number((m[1] ?? m[3]!).replace(/,/g, '')) * (/lakh|लाख/i.test(unit) ? 100000 : 1);
    const kind = m[1] || /lakh|लाख/i.test(unit) ? 'money' : /acres?|एकड़/i.test(unit) ? 'area' : /%|percent/i.test(unit) ? 'percent' : 'days';
    return { raw: m[0].trim(), key: `${kind}:${value}`, value, kind, index: m.index! };
  });
}
const denied = (t: string, index: number) => /(?:not|isn't|incorrect|wrong|नहीं)[^.;!?]{0,35}$/i.test(t.slice(Math.max(0, index - 45), index));
export function checkGrounding(answer: string, message: string, provided: KnowledgeEntry[], state: string, verifiedFigures: string[] = []): { grounding: Grounding; citations: Citation[] } {
  const text = clean(answer);
  const cited = new Set([...text.matchAll(/\[(S\d+)\]/g)].map(m => m[1]!));
  const citations = provided.filter(e => cited.has(e.id)).map(toCitation);
  const citedSources = provided.filter(e => cited.has(e.id));
  const allowedText = citedSources.map(e => e.text).join(' ') + ' ' + verifiedFigures.join(' ');
  const allowed = new Set(figuresIn(allowedText).map(f => f.key));
  const fromUser = new Set(figuresIn(message).map(f => f.key));
  const unverified: string[] = [];
  for (const f of figuresIn(text)) {
    // A user's false premise can be quoted to reject it, never promoted to a verified fact.
    const asBenefit = /\b(?:gives?|pays?|provides?|receives?)\b[^.;\n]{0,24}$/i.test(text.slice(Math.max(0, f.index - 45), f.index));
    const householdInput = !asBenefit && fromUser.has(f.key) && /kcc|credit|income|earn|land|acres/i.test(message) && /you told me|you reported|a limit of|member earning|land is|land.*is|assuming|that area/i.test(text);
    const grantClaim = asBenefit && /pmay/i.test(text.slice(Math.max(0, f.index - 70), f.index));
    const convergence = /toilet|loan|शौचालय|ऋण/i.test(text.slice(Math.max(0,f.index-50),f.index+70)) && citedSources.some(e=>e.id==='S4');
    if (grantClaim && f.kind==='money' && ![120000,130000].includes(f.value) && !convergence && !denied(text,f.index)) unverified.push(f.raw);
    if (!allowed.has(f.key) && !(fromUser.has(f.key) && denied(text, f.index)) && !householdInput) unverified.push(f.raw);
  }
  const okFr = new Set([...(allowedText + (provided.length ? '' : message)).matchAll(FRAC)].map(m => `${m[1]}/${m[2]}`));
  for (const m of text.matchAll(FRAC)) if (!/^[ -]*(?:wheeler|पहिया)/i.test(text.slice(m.index! + m[0].length, m.index! + m[0].length + 18)) && !okFr.has(`${m[1]}/${m[2]}`)) unverified.push(m[0]);
  // Recognise the reproduced state-rate contradiction conservatively: a rate for another region must name that region.
  const higherRegion = /north.?east|hilly|hill states?|himachal|uttarakhand|ladakh|jammu|पूर्वोत्तर|पहाड़ी|हिमाचल|उत्तराखंड/i;
  for (const line of text.split(/\n|(?<=[.!?])\s+(?=[A-Z])/)) {
    if (provided.some(e=>e.id==='S1') && pmayUnitAssistanceInr(state) === 120000 && !higherRegion.test(line) && !/funding gap|land value|budget|cost|estimate/i.test(line)) {
      for (const f of figuresIn(line)) if (f.kind === 'money' && f.value === 130000 && !denied(line, f.index)) unverified.push(f.raw);
    }
  }
  if (!isSchemeRuleQuestion(message) && provided.length === 0) return { grounding: { status: 'not_applicable', unverifiedFigures: [...new Set(unverified)].slice(0, 5) }, citations };
  if (unverified.length) return { grounding: { status: 'unverified_figures', unverifiedFigures: [...new Set(unverified)].slice(0, 5) }, citations };
  if (provided.length && citations.length === 0) return { grounding: { status: 'uncited', unverifiedFigures: [] }, citations };
  for (const line of text.split(/\n+/)) {
    const rule = /exclud|eligib|qualif|assistance|instal?lment|किस्त|पात्र|बहिष्करण|सहायता|\b(?:Rs|₹|INR)\s*\d/i.test(line);
    const caveat = /^(?:please|not verified|estimate|this is .*not .*final|other .*may still|आपने|कृपया)/i.test(line.trim()) || /(?:provided|verified) calculation/i.test(line) || /(?:पुष्टि|सत्यापित).{0,20}नहीं/.test(line);
    if (provided.length && rule && !caveat && ![...line.matchAll(/\[(S\d+)\]/g)].some(m=>provided.some(e=>e.id===m[1])) && !line.trim().endsWith('?')) return { grounding: { status: 'uncited', unverifiedFigures: [] }, citations };
    if (/(?:refrigerator|landline)/i.test(line) && /exclu|disqualif/i.test(line) && !/not|removed|no longer/i.test(line)) return { grounding: { status: 'unverified_claims', unverifiedFigures: [] }, citations };
    // Removed criteria must not come back as exclusions (English or Hindi); a negation or 'removed' in the same sentence is accepted.
    if (/(?:two[- ]?wheeler|scooter|motorcycle|bike|fishing boat|motorised boat|दोपहिया|मोटरसाइकिल|स्कूटर|मछली पकड़ने की नाव)/i.test(line) && /exclu|disqualif|ineligible|बाहर|बहिष्कृत|अपात्र/i.test(line) && !/\bnot\b|n't|removed|no longer|नहीं|हटा/i.test(line)) return { grounding: { status: 'unverified_claims', unverifiedFigures: [] }, citations };
    if (/(?:फ्रिज|रेफ्रिजरेटर|लैंडलाइन)/.test(line) && /बाहर|बहिष्कृत|अपात्र/.test(line) && !/नहीं|हटा|अब/.test(line)) return { grounding: { status: 'unverified_claims', unverifiedFigures: [] }, citations };
    if (/(?:more than|over) 2\.5 acres/i.test(line) && /exclu/i.test(line) && !/not|or more|at least/i.test(line)) return { grounding: { status: 'unverified_claims', unverifiedFigures: [] }, citations };
  }
  return { grounding: { status: provided.length ? 'grounded' : 'not_applicable', unverifiedFigures: [] }, citations };
}
