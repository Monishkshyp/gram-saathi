/**
 * Official-source knowledge pack for Sahayak (Ask Saathi) + grounding helpers.
 * Entries are short paraphrases of OFFICIAL pages, each with url/date/status, kept in step with packages/domain/src/pmay-facts.ts
 * (a test fails if the amounts drift). The model may state scheme rules ONLY from these entries and must cite them as [S1]...
 * Nothing here is invented; `status: 'draft'` marks guidance that is not the current official summary.
 */
import { assistanceFor, type StateCode } from '@gram-saathi/domain';
export interface KnowledgeEntry { id: string; topic: string; text: string; title: string; url: string; date: string; status: 'official' | 'draft'; keywords: RegExp }

const PIB_NOV24 = { title: 'PIB (Ministry of Rural Development): PMAY-G, 19 Nov 2024', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713', date: '2024-11-19' };
const PIB_AUG24 = { title: 'PIB: Cabinet approval of PMAY-G 2024-25 to 2028-29, 9 Aug 2024', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2043921', date: '2024-08-09' };
const DRAFT = { title: 'PMAY-G 2nd Draft Guideline (Ministry of Rural Development; undated draft)', url: 'https://rural.assam.gov.in/sites/default/files/Draft%20Guideline%20PMAY-G_0.pdf', date: 'undated' };

export const KNOWLEDGE_PACK: KnowledgeEntry[] = [
  { id: 'S1', topic: 'PMAY-G unit assistance per house', status: 'official', ...PIB_AUG24,
    text: 'Unit assistance is Rs 1.20 lakh per house in plain areas and Rs 1.30 lakh in the North-Eastern States, Himachal Pradesh, Uttarakhand, the UT of Jammu and Kashmir and the UT of Ladakh.',
    keywords: /pmay|awaas|awas|आवास|amount|how much|kitna|कितन|assistance|सहायता|lakh|लाख|unit|hill|hilly|पहाड़|plain|₹/i },
  { id: 'S2', topic: 'PMAY-G households that are excluded', status: 'official', ...PIB_NOV24,
    text: 'Exclusion criteria were reduced from 13 to 10; the fishing-boat and motorised two-wheeler conditions were removed and the income limit raised to Rs 15,000 per month. Listed exclusions: Kisan Credit Card with credit limit of Rs 50,000 or above; government employees or households with non-agricultural enterprises; monthly income over Rs 15,000 or income-tax payers; households owning assets such as refrigerators, landline phones or irrigated land of more than 2.5 acres. The page does not list all ten criteria one by one.',
    keywords: /exclu|eligib|पात्र|kcc|kisan credit|income|आय|tax|कर|fridge|refrigerator|landline|irrigat|सिंचित|acre|एकड़|govt|government employee|सरकारी|motor|vehicle|वाहन|who can|कौन/i },
  { id: 'S3', topic: 'PMAY-G eligible houses and the Awaas+ list', status: 'official', ...PIB_NOV24,
    text: 'Eligibility is based on houses with zero, one or two rooms with kutcha walls and roof as per SECC 2011, and the Awaas+ list. Where a household has more than one room, priority goes to those with fewer rooms.',
    keywords: /awaas\+|awaas plus|awas\+|list|सूची|secc|kutcha|kuccha|कच्चा|room|कमरे|houseless|eligib|पात्र|survey|सर्वे/i },
  { id: 'S4', topic: 'PMAY-G convergence: toilet, MGNREGA, loan', status: 'official', ...PIB_NOV24,
    text: 'Convergence support listed by PIB: up to Rs 12,000 for a toilet under SBM-G; up to 95 days of MGNREGA unskilled employment at Rs 90.95 per day (PIB figure; State wage rates differ); a free LPG connection under PMUY; an institutional loan of up to Rs 70,000 at 3% reduced interest.',
    keywords: /toilet|शौचालय|sbm|mgnrega|nrega|मनरेगा|wage|मजदूरी|loan|ऋण|लोन|lpg|pmuy|convergence/i },
  { id: 'S5', topic: 'PMAY-G instalments (split not fixed in official pages found)', status: 'draft', ...DRAFT,
    text: 'Assistance is paid in stages by electronic transfer. The official pages read do not state the percentage or amount of each instalment. The undated 2nd Draft Guideline says each State decides the number and amounts of instalments, the last must be paid after completion, the first within 7 working days of sanction, and the house should be completed within 18 months of the first instalment. Treat any specific split as unverified.',
    keywords: /install?ment|kist|किस्त|stage|चरण|when.*paid|payment|भुगतान|first payment|last payment|plinth|lintel/i },
];

const SCHEME_Q = /pmay|awaas|awas|आवास|yojana|योजना|scheme|subsid|सब्सिडी|eligib|पात्र|exclu|install?ment|kist|किस्त|kcc|mgnrega|मनरेगा|toilet|शौचालय|benefit|लाभ|\bgrant\b|assistance|सहायता/i;

export const isSchemeRuleQuestion = (message: string): boolean => SCHEME_Q.test(message);
/** The pack only covers PMAY-G. An entry is offered only when the conversation is about PMAY-G, so another scheme's question can never be answered with PMAY-G rules. */
const PMAY_TOPIC = /pmay|awaas|awas\b|आवास|pradhan mantri awa|indira awa|\biay\b|awaas\+/i;
const OWN_TOPIC = /toilet|शौचालय|mgnrega|nrega|मनरेगा/i; // convergence entry S4 is also useful on its own
export const retrieve = (message: string, recentUserText = ''): KnowledgeEntry[] => {
  const onTopic = PMAY_TOPIC.test(message) || PMAY_TOPIC.test(recentUserText);
  return KNOWLEDGE_PACK.filter(e => e.keywords.test(message) && (onTopic || (e.id === 'S4' && OWN_TOPIC.test(message))));
};
const toCitation = (e: KnowledgeEntry) => ({ id: e.id, title: e.title, url: e.url, date: e.date, status: e.status });
export type Citation = ReturnType<typeof toCitation>;

/** Entries sent to the model as data. Only the retrieved ones, so an unrelated question cannot cite an unrelated rule. */
export const sourcesForModel = (entries: KnowledgeEntry[]) => entries.map(e => ({ id: e.id, topic: e.topic, officialText: e.text, status: e.status, url: e.url, date: e.date }));

/**
 * Deterministic figures the model may quote. It must not compute money or share figures itself.
 * Comes from the shared domain package (the same table the web screens use).
 */
export const pmayUnitAssistanceInr = (state: string): number => assistanceFor(state as StateCode);
export const verifiedCalculations = (state: string) => ({ pmayUnitAssistanceInr: pmayUnitAssistanceInr(state), basis: `Rate for the case's state (${state}) from sources S1`, instalmentSplit: 'not fixed by official pages; do not state a split' });

export function refusalText(lang: string): string {
  const hi = lang === 'hi';
  const covered = hi ? 'मेरे पास अभी केवल PMAY-G (प्रधानमंत्री आवास योजना – ग्रामीण) के सत्यापित सरकारी स्रोत हैं।' : 'I currently hold verified official sources for PMAY-G (Pradhan Mantri Awaas Yojana – Gramin) only.';
  const advice = hi ? 'इस सवाल का भरोसेमंद सरकारी स्रोत मेरे पास नहीं है, इसलिए मैं अनुमान से जवाब नहीं दूँगा। कृपया अपनी ग्राम पंचायत, ब्लॉक कार्यालय या संबंधित सरकारी पोर्टल से पुष्टि करें, या "योजनाएँ" स्क्रीन पर PMAY-G की प्रारंभिक जाँच करें।' : "I don't have a reliable official source for that, so I won't guess. Please confirm with your gram panchayat, block office or the scheme's official portal, or use the Schemes screen for the PMAY-G first look.";
  return `${advice} ${covered}`;
}

export interface Grounding { status: 'grounded' | 'not_applicable' | 'unverified_figures' | 'uncited'; unverifiedFigures: string[] }
const FIG = /(?:₹|rs\.?\s?|inr\s?)\s?([\d,]+(?:\.\d+)?)(?:\s?(lakh|लाख))?|(\d+(?:\.\d+)?)\s?(lakh|लाख|acres?|एकड़|%|percent|days|दिन)/giu;
const FRAC = /(?<![\d/.])(\d{1,3})\s?\/\s?(\d{1,3})(?![\d/])/g;
const norm = (n: string, unit?: string) => { const v = parseFloat(n.replace(/,/g, '')); if (!Number.isFinite(v)) return null; return /lakh|लाख/i.test(unit ?? '') ? Math.round(v * 100000) : v; };
function figuresIn(text: string): Map<string, number> {
  const out = new Map<string, number>(); for (const m of text.matchAll(FIG)) { const v = m[1] ? norm(m[1], m[2]) : norm(m[3]!, m[4]); if (v !== null) out.set(m[0].trim(), v); } return out;
}
/** Check an answer against what the model was given. Figures that appear in neither the sources, the verified calculations nor the user's own message are flagged. */
export function checkGrounding(answer: string, message: string, provided: KnowledgeEntry[], state: string, verifiedFigures: string[] = []): { grounding: Grounding; citations: Citation[] } {
  const cited = new Set([...answer.matchAll(/\[(S\d+)\]/g)].map(m => m[1]!));
  const citations = provided.filter(e => cited.has(e.id)).map(toCitation);
  const allowedText = provided.map(e => e.text).join(' ') + ` Rs ${pmayUnitAssistanceInr(state)} ` + message + ' ' + verifiedFigures.join(' ');
  const allowed = new Set([...figuresIn(allowedText).values(), 120000, 130000, 12000, 70000, 15000, 50000, 95, 2.5, 13, 10, 3, 7, 18]);
  const unverified = [...figuresIn(answer)].filter(([, v]) => !allowed.has(v)).map(([k]) => k);
  // Fractions (ownership shares) must come from the verified calculation, the sources or the user's own words.
  const okFr = new Set([...allowedText.matchAll(FRAC)].map(m => `${m[1]}/${m[2]}`));
  for (const m of answer.matchAll(FRAC)) if (!okFr.has(`${m[1]}/${m[2]}`)) unverified.push(m[0]);
  if (!isSchemeRuleQuestion(message) && provided.length === 0) return { grounding: { status: 'not_applicable', unverifiedFigures: unverified }, citations };
  if (unverified.length) return { grounding: { status: 'unverified_figures', unverifiedFigures: unverified.slice(0, 5) }, citations };
  if (provided.length && citations.length === 0) return { grounding: { status: 'uncited', unverifiedFigures: [] }, citations };
  return { grounding: { status: provided.length ? 'grounded' : 'not_applicable', unverifiedFigures: [] }, citations };
}
