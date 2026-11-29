import { INPUT_MODULES, calculationReport, caseFromRows, type CalcReport, type CalcTopic, type CaseState, type CaseRow, type FamRow, type InputModule, type InputRow, type LandRow } from '@gram-saathi/domain';

type Query = (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>;

/**
 * Sahayak never does arithmetic. Questions about shares, funding, land value or PMAY eligibility are answered from the
 * same domain functions the web screens use, run on the case as stored. Which functions run is decided here, by plain rules the tests can pin.
 */
const TOPIC_RULES: [CalcTopic, RegExp][] = [
  ['shares', /\b(shares?|heirs?|inherit\w*|succession|divid\w*|partition|bantwara|vaaris|waris)\b|हिस्सा|हिस्से|वारिस|उत्तराधिकार|बंटवारा|विरासत/i],
  ['money', /\b(costs?|fund\w*|gap|loan|shortfall|afford\w*|budget|instal?lments?|bridge|interest|savings|mgnrega|nrega)\b|खर्च|लागत|कर्ज|बजट|किस्त|मनरेगा/i],
  ['value', /\b(value|valuation|worth|prices?|circle\s?rate|market\s?(rate|value)|sell\w*)\b|कीमत|मूल्य|दाम|सर्किल\s?रेट|बेच/i],
  ['pmay', /\b(pmay|awaa?s|eligib\w*|qualif\w*|exclu\w*)\b|पात्र|आवास|अपात्र/i],
];

export function detectTopics(message: string, recentUserText = ''): CalcTopic[] {
  const hit = (t: string) => TOPIC_RULES.filter(([, re]) => re.test(t)).map(([k]) => k);
  const direct = hit(message);
  if (direct.length) return direct;
  // A short follow-up ("and for my brother?") inherits the topic of the user's recent turns.
  return message.trim().split(/\s+/).length <= 8 ? hit(recentUserText) : [];
}

/** Loads the stored case through the caller's own RLS-scoped connection and builds the same CaseState the web app builds. */
export async function loadCaseState(q: Query, caseId: string): Promise<CaseState | null> {
  const c = (await q('select jurisdiction_state, applicant_name, applicant_id_name, applicant_relation, applicant_phone, owner_deceased, deceased_name, death_date from public.cases where id=$1', [caseId])).rows[0] as CaseRow | undefined;
  if (!c) return null;
  const land = (await q('select f.key, f.value, f.source, f.confidence from public.land_record_fields f join public.land_records r on r.id = f.land_record_id where r.case_id = $1', [caseId])).rows as LandRow[];
  const fam = (await q('select id, parent_id, name, relation, alive, away, doc_status, claimant, phone from public.family_members where case_id = $1 order by created_at', [caseId])).rows as FamRow[];
  const inputRows = (await q('select module, data, version from public.case_inputs where case_id = $1', [caseId])).rows as (InputRow & { module: string })[];
  const inputs: Partial<Record<InputModule, InputRow>> = {};
  for (const m of INPUT_MODULES) { const r = inputRows.find(x => x.module === m); if (r) inputs[m] = { data: r.data, version: Number(r.version) }; }
  return caseFromRows(c, land, fam, inputs);
}

export type Verified = { topics: CalcTopic[]; report: Omit<CalcReport, 'figures'>; figures: string[] };
export function verifiedFor(c: CaseState, topics: CalcTopic[]): Verified {
  const { figures, ...report } = calculationReport(c, topics);
  return { topics, report, figures };
}
