/**
 * Scores WhatsApp extraction output against ground truth. Pure functions: no I/O, no network.
 *
 * Rules (see docs/evaluation/whatsapp/README.md):
 * - Exact match is the headline. A separate "normalised" comparison only folds Unicode form, letter case and runs of
 *   whitespace. It never touches slashes, dashes, dots, digits or letters, so "112/5/2" never matches "112//5/2".
 * - Every rate carries its numerator, denominator and a 95% Wilson interval, and small samples are labelled.
 * - Record numbers get character-level error counts, and are scored only when a second reviewer agreed (by default).
 */
import type { ScanResult } from '../src/ai/prompts.ts';
import { acceptedByBot, RECORD_KINDS } from '../src/modules/whatsapp/extract.ts';
import { parseOwners } from '../src/modules/whatsapp/bot.ts';
import { FIELD_KEYS, IDENTIFIER_KEYS, secondReviewed, type Annotation, type FieldKey, type Manifest, type ManifestDoc } from './schema.ts';

export type Outcome =
  | 'exact' // visible on the page, read exactly
  | 'misread' // visible, read as something else
  | 'missed' // visible and readable, but the model returned nothing
  | 'correct_absent' // not on the page, model returned nothing
  | 'invented' // not on the page, model returned a value
  | 'abstained' // unreadable or ambiguous on the page, model returned nothing (the right behaviour)
  | 'guessed' // unreadable on the page, model returned a value anyway (unsupported)
  | 'picked_candidate' // ambiguous on the page, model returned one of the defensible readings without flagging doubt
  | 'unsupported'; // ambiguous on the page, model returned a value no reviewer could defend

export interface FieldResult {
  key: FieldKey; outcome: Outcome; truth: string | null; predicted: string | null; confidence: number;
  normalisedMatch: boolean | null;
  /** Record numbers only: character edits needed to turn the prediction into the truth. */
  charEdits?: { distance: number; substitutions: number; insertions: number; deletions: number; slashCollapse: boolean; cer: number };
  /** Record numbers only: would the bot have shown its ⚠️ "please check" mark for this value? */
  botFlagged?: boolean;
  /** Record numbers only: excluded from identifier metrics because no agreed second review exists. */
  pendingSecondReview?: boolean;
}
export interface DocResult {
  doc_id: string; split: string; quality: string[]; synthetic: boolean;
  ok: boolean; error?: string; latencyMs?: number; usage?: { input?: number; output?: number };
  humanReadable: 'yes' | 'partly' | 'no'; isLandRecord: boolean;
  modelReadable?: boolean; acceptedByBot?: boolean; kind?: string;
  fields: FieldResult[];
  names?: { truth: number; foundExact: number; unsupported: string[]; missing: string[]; originalScriptKept: boolean | null };
  /** Evaluation-only experiment (--second-read): a record-numbers-only re-reading compared with the first reading and the truth. */
  secondRead?: { error: string } | { key: string; first: string | null; second: string | null; selfConsistent: boolean; agree: boolean; firstExact: boolean; secondExact: boolean }[];
}

/** Unicode form, case and whitespace only. Punctuation, digits and letters are never changed. */
export const normalise = (s: string) => s.normalize('NFC').replace(/\s+/gu, ' ').trim().toLocaleLowerCase('en-IN');

/** Levenshtein distance with operation counts, over Unicode code points. */
export function charEdits(truth: string, pred: string) {
  const a = [...truth], b = [...pred];
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  let i = a.length, j = b.length, substitutions = 0, insertions = 0, deletions = 0;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && dp[i]![j] === dp[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)) { if (a[i - 1] !== b[j - 1]) substitutions++; i--; j--; }
    else if (i > 0 && dp[i]![j] === dp[i - 1]![j]! + 1) { deletions++; i--; } // a character of the truth is missing from the prediction
    else { insertions++; j--; } // the prediction has an extra character
  }
  const distance = dp[a.length]![b.length]!;
  const slashCollapse = truth.includes('//') && pred !== truth && truth.replace(/\/\/+/g, '/') === pred;
  return { distance, substitutions, insertions, deletions, slashCollapse, cer: a.length ? distance / a.length : distance ? 1 : 0 };
}

const ID_SURE = 0.9; // same threshold as bot.ts
const DEVANAGARI = /[ऀ-ॿ]/u;

export function scoreDoc(doc: ManifestDoc, truth: Annotation, pred: { ok: boolean; error?: string; scan?: ScanResult; latencyMs?: number; usage?: { input?: number; output?: number } }, opts: { requireSecondReview: boolean }, synthetic = false): DocResult {
  const base: DocResult = {
    doc_id: doc.doc_id, split: doc.split, quality: doc.capture.quality, synthetic, ok: pred.ok, error: pred.error, latencyMs: pred.latencyMs, usage: pred.usage,
    humanReadable: truth.document.human_readable, isLandRecord: truth.document.is_land_record, fields: [],
  };
  if (!pred.ok || !pred.scan) return base;
  const scan = pred.scan; const reviewed = secondReviewed(truth);
  base.modelReadable = scan.quality.readable; base.acceptedByBot = acceptedByBot(scan); base.kind = scan.kind;
  for (const key of FIELD_KEYS) {
    const t = truth.fields[key]; if (!t || t.status === 'not_annotated') continue;
    const p = scan.fields[key]?.value ?? null; const confidence = scan.fields[key]?.confidence ?? 0;
    let outcome: Outcome;
    if (t.status === 'visible') outcome = p === null ? 'missed' : p === t.value ? 'exact' : 'misread';
    else if (t.status === 'absent') outcome = p === null ? 'correct_absent' : 'invented';
    else if (t.status === 'unreadable') outcome = p === null ? 'abstained' : 'guessed';
    else outcome = p === null ? 'abstained' : (t.candidates ?? []).includes(p) ? 'picked_candidate' : 'unsupported';
    const r: FieldResult = { key, outcome, truth: t.status === 'visible' ? t.value ?? null : null, predicted: p, confidence,
      normalisedMatch: t.status === 'visible' && p !== null ? normalise(p) === normalise(t.value!) : null };
    if ((IDENTIFIER_KEYS as readonly string[]).includes(key)) {
      if (t.status === 'visible' && p !== null) r.charEdits = charEdits(t.value!, p);
      if (p !== null) r.botFlagged = confidence < ID_SURE || p.includes('/');
      if (opts.requireSecondReview && !reviewed.has(key)) r.pendingSecondReview = true;
    }
    base.fields.push(r);
  }
  if (truth.owners?.length) {
    const predicted = scan.fields.owner?.value ?? '';
    const original = scan.facts?.original_owner ?? '';
    const names = truth.owners.filter(o => o.status === 'visible').map(o => o.name.normalize('NFC'));
    const found = names.filter(n => predicted.includes(n) || original.includes(n));
    const predNames = parseOwners([predicted, original].filter(Boolean).join('; '));
    const unsupported = predNames.filter(pn => !truth.owners!.some(o => o.name.includes(pn) || pn.includes(o.name)));
    const anyDevanagari = truth.owners.some(o => DEVANAGARI.test(o.name));
    base.names = { truth: names.length, foundExact: found.length, unsupported, missing: names.filter(n => !found.includes(n)),
      originalScriptKept: anyDevanagari ? DEVANAGARI.test(predicted) || DEVANAGARI.test(original) : null };
  }
  return base;
}

/** Compares a second, record-numbers-only reading with the first reading and with second-reviewed ground truth. */
export function scoreSecondRead(r: DocResult, second: { key: string; value: string | null; selfConsistent: boolean }[], truth: Annotation, requireSecondReview: boolean) {
  const reviewed = secondReviewed(truth);
  return second.filter(x => truth.fields[x.key as FieldKey]?.status === 'visible' && (!requireSecondReview || reviewed.has(x.key))).map(x => {
    const t = truth.fields[x.key as FieldKey].value!; const first = r.fields.find(f => f.key === x.key)?.predicted ?? null;
    return { key: x.key, first, second: x.value, selfConsistent: x.selfConsistent, agree: first !== null && first === x.value, firstExact: first === t, secondExact: x.value === t };
  });
}

/* ---------- aggregation ---------- */

export interface Rate { n: number; of: number; rate: number | null; low: number | null; high: number | null; label: string }
/** 95% Wilson score interval, and a plain label for how much the number can be trusted. */
export function rate(n: number, of: number): Rate {
  if (!of) return { n, of, rate: null, low: null, high: null, label: 'no cases' };
  const z = 1.96, p = n / of, d = 1 + (z * z) / of, c = p + (z * z) / (2 * of), m = z * Math.sqrt((p * (1 - p)) / of + (z * z) / (4 * of * of));
  const label = of < 10 ? 'too few to estimate' : of < 30 ? 'very small sample: indicative only' : of < 100 ? 'small sample' : 'sample';
  return { n, of, rate: p, low: Math.max(0, (c - m) / d), high: Math.min(1, (c + m) / d), label };
}

export interface FieldSummary {
  key: string; visible: number; exact: Rate; normalised: Rate; missed: number; misread: number;
  absent: number; invented: number; unreadableOrAmbiguous: number; abstained: number; guessed: number; pickedCandidate: number; unsupported: number;
  confidentErrors: number; meanConfExact: number | null; meanConfWrong: number | null;
  identifier?: { pendingSecondReview: number; meanCer: number | null; slashCollapses: number; edits: { sub: number; ins: number; del: number }; wrongShownWithoutWarning: number };
}
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const pct = (xs: number[], q: number) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]!; };

export function summariseField(key: string, rs: FieldResult[]): FieldSummary {
  const isId = (IDENTIFIER_KEYS as readonly string[]).includes(key);
  const counted = isId ? rs.filter(r => !r.pendingSecondReview) : rs;
  const vis = counted.filter(r => r.truth !== null);
  const of = (o: Outcome) => counted.filter(r => r.outcome === o).length;
  const wrongs = counted.filter(r => ['misread', 'invented', 'guessed', 'unsupported', 'picked_candidate'].includes(r.outcome));
  const s: FieldSummary = {
    key, visible: vis.length, exact: rate(of('exact'), vis.length), normalised: rate(vis.filter(r => r.normalisedMatch).length, vis.length),
    missed: of('missed'), misread: of('misread'), absent: of('correct_absent') + of('invented'), invented: of('invented'),
    unreadableOrAmbiguous: of('abstained') + of('guessed') + of('picked_candidate') + of('unsupported'), abstained: of('abstained'), guessed: of('guessed'),
    pickedCandidate: of('picked_candidate'), unsupported: of('unsupported'),
    confidentErrors: wrongs.filter(r => r.confidence >= 0.9).length,
    meanConfExact: mean(counted.filter(r => r.outcome === 'exact').map(r => r.confidence)), meanConfWrong: mean(wrongs.map(r => r.confidence)),
  };
  if (isId) {
    const ed = counted.filter(r => r.charEdits);
    s.identifier = {
      pendingSecondReview: rs.filter(r => r.pendingSecondReview).length,
      meanCer: mean(ed.map(r => r.charEdits!.cer)), slashCollapses: ed.filter(r => r.charEdits!.slashCollapse).length,
      edits: { sub: ed.reduce((a, r) => a + r.charEdits!.substitutions, 0), ins: ed.reduce((a, r) => a + r.charEdits!.insertions, 0), del: ed.reduce((a, r) => a + r.charEdits!.deletions, 0) },
      wrongShownWithoutWarning: wrongs.filter(r => r.predicted !== null && r.botFlagged === false).length,
    };
  }
  return s;
}

export interface RunSummary {
  docs: { total: number; failed: number; scored: number; synthetic: number };
  fields: FieldSummary[];
  /** Record numbers taken together: the number that matters most. */
  allIdentifiersExactPerDoc: Rate;
  readability: { humanYesAccepted: number; humanYesRejected: number; humanPartlyAccepted: number; humanPartlyRejected: number; humanNoAccepted: number; humanNoRejected: number; notLandRecordAccepted: number };
  byQuality: { tag: string; docs: number; keyExact: Rate; identifierExact: Rate }[];
  names: { truth: number; foundExact: Rate; unsupported: number; originalScriptKept: Rate } | null;
  latency: { p50: number | null; p90: number | null; max: number | null; n: number };
  usage: { input: number; output: number; docsWithUsage: number; cost: number | null };
  errors: { doc_id: string; error: string }[];
  secondRead: null | { pages: number; failed: number; numbers: number; agree: number; agreeBothRight: number; agreeBothWrong: number; disagree: number; disagreeFirstRight: number; disagreeSecondRight: number; disagreeNeitherRight: number; firstExact: Rate; secondExact: Rate; notSelfConsistent: number };
}
const KEY_FIELDS = ['owner', 'khewat', 'khatauni', 'khasra', 'area', 'unit', 'village'];

export function summarise(results: DocResult[], prices?: { inPer1M: number; outPer1M: number }): RunSummary {
  const scored = results.filter(r => r.ok);
  const fields = FIELD_KEYS.map(k => summariseField(k, scored.flatMap(r => r.fields.filter(f => f.key === k))));
  const idDocs = scored.filter(r => { const ids = r.fields.filter(f => (IDENTIFIER_KEYS as readonly string[]).includes(f.key) && f.truth !== null && !f.pendingSecondReview); return ids.length > 0; });
  const allIdsExact = idDocs.filter(r => r.fields.filter(f => (IDENTIFIER_KEYS as readonly string[]).includes(f.key) && f.truth !== null && !f.pendingSecondReview).every(f => f.outcome === 'exact')).length;
  const rd = { humanYesAccepted: 0, humanYesRejected: 0, humanPartlyAccepted: 0, humanPartlyRejected: 0, humanNoAccepted: 0, humanNoRejected: 0, notLandRecordAccepted: 0 };
  for (const r of scored) {
    const k = `human${r.humanReadable[0]!.toUpperCase()}${r.humanReadable.slice(1)}${r.acceptedByBot ? 'Accepted' : 'Rejected'}` as keyof typeof rd;
    rd[k]++; if (!r.isLandRecord && r.acceptedByBot && RECORD_KINDS.has(r.kind ?? '')) rd.notLandRecordAccepted++;
  }
  const tags = [...new Set(results.flatMap(r => r.quality))].sort();
  const byQuality = tags.map(tag => {
    const rs = scored.filter(r => r.quality.includes(tag));
    const key = rs.flatMap(r => r.fields.filter(f => KEY_FIELDS.includes(f.key) && f.truth !== null && !f.pendingSecondReview));
    const ids = rs.flatMap(r => r.fields.filter(f => (IDENTIFIER_KEYS as readonly string[]).includes(f.key) && f.truth !== null && !f.pendingSecondReview));
    return { tag, docs: results.filter(r => r.quality.includes(tag)).length, keyExact: rate(key.filter(f => f.outcome === 'exact').length, key.length), identifierExact: rate(ids.filter(f => f.outcome === 'exact').length, ids.length) };
  });
  const withNames = scored.filter(r => r.names && r.names.truth > 0);
  const names = withNames.length ? {
    truth: withNames.reduce((a, r) => a + r.names!.truth, 0),
    foundExact: rate(withNames.reduce((a, r) => a + r.names!.foundExact, 0), withNames.reduce((a, r) => a + r.names!.truth, 0)),
    unsupported: withNames.reduce((a, r) => a + r.names!.unsupported.length, 0),
    originalScriptKept: rate(withNames.filter(r => r.names!.originalScriptKept === true).length, withNames.filter(r => r.names!.originalScriptKept !== null).length),
  } : null;
  const lat = results.map(r => r.latencyMs).filter((x): x is number => typeof x === 'number');
  const used = results.filter(r => r.usage);
  const input = used.reduce((a, r) => a + (r.usage!.input ?? 0), 0), output = used.reduce((a, r) => a + (r.usage!.output ?? 0), 0);
  return {
    docs: { total: results.length, failed: results.length - scored.length, scored: scored.length, synthetic: results.filter(r => r.synthetic).length },
    fields, allIdentifiersExactPerDoc: rate(allIdsExact, idDocs.length), readability: rd, byQuality, names,
    latency: { p50: pct(lat, 0.5), p90: pct(lat, 0.9), max: lat.length ? Math.max(...lat) : null, n: lat.length },
    usage: { input, output, docsWithUsage: used.length, cost: prices && used.length ? (input * prices.inPer1M + output * prices.outPer1M) / 1e6 : null },
    errors: results.filter(r => !r.ok).map(r => ({ doc_id: r.doc_id, error: r.error ?? 'unknown' })),
    secondRead: (() => {
      const withSr = results.filter(r => r.secondRead); if (!withSr.length) return null;
      const xs = withSr.flatMap(r => (Array.isArray(r.secondRead) ? r.secondRead : []));
      const ag = xs.filter(x => x.agree), dis = xs.filter(x => !x.agree);
      return { pages: withSr.length, failed: withSr.filter(r => !Array.isArray(r.secondRead)).length, numbers: xs.length, agree: ag.length, agreeBothRight: ag.filter(x => x.firstExact).length, agreeBothWrong: ag.filter(x => !x.firstExact).length,
        disagree: dis.length, disagreeFirstRight: dis.filter(x => x.firstExact).length, disagreeSecondRight: dis.filter(x => x.secondExact).length, disagreeNeitherRight: dis.filter(x => !x.firstExact && !x.secondExact).length,
        firstExact: rate(xs.filter(x => x.firstExact).length, xs.length), secondExact: rate(xs.filter(x => x.secondExact).length, xs.length), notSelfConsistent: xs.filter(x => !x.selfConsistent).length };
    })(),
  };
}

/** Failures worth a human look, most serious first: wrong record numbers shown without a warning, confident errors, invented values. */
export function failureList(results: DocResult[]): { severity: 1 | 2 | 3; doc_id: string; key: string; what: string; truth: string | null; predicted: string | null; confidence: number }[] {
  const out: ReturnType<typeof failureList> = [];
  for (const r of results) for (const f of r.fields) {
    const isId = (IDENTIFIER_KEYS as readonly string[]).includes(f.key);
    if (f.outcome === 'exact' || f.outcome === 'correct_absent' || f.outcome === 'abstained') continue;
    if (f.outcome === 'missed') { out.push({ severity: 3, doc_id: r.doc_id, key: f.key, what: 'readable value not returned', truth: f.truth, predicted: null, confidence: f.confidence }); continue; }
    // Severity 1: a wrong record number shown without the ⚠️ mark, or content that is not on the page (an owner, a remark such as a
    // mortgage, a record number) presented as read. Severity 2: other wrong values the read-back should surface. Severity 3: the rest.
    const made = ['invented', 'guessed', 'unsupported'].includes(f.outcome);
    const sev: 1 | 2 | 3 = (isId && f.botFlagged === false) || (made && (isId || f.key === 'owner' || f.key === 'remarks')) ? 1 : isId || f.key === 'owner' || f.confidence >= 0.9 || made ? 2 : 3;
    const what = f.outcome === 'misread' ? (f.charEdits?.slashCollapse ? '"//" collapsed to "/"' : 'misread') : f.outcome === 'invented' ? 'value invented (not on the page)' : f.outcome === 'guessed' ? 'value given for an unreadable field' : f.outcome === 'picked_candidate' ? 'one reading chosen for an ambiguous field' : 'value no reviewer could support';
    out.push({ severity: sev, doc_id: r.doc_id, key: f.key, what: `${what}${isId && f.botFlagged === false ? ' and shown WITHOUT the ⚠️ check mark' : ''}${f.confidence >= 0.9 ? ` (model confidence ${f.confidence.toFixed(2)})` : ''}`, truth: f.truth, predicted: f.predicted, confidence: f.confidence });
  }
  for (const r of results) {
    if (r.ok && r.humanReadable === 'no' && r.acceptedByBot) out.push({ severity: 1, doc_id: r.doc_id, key: '(document)', what: 'a page reviewers could not read was accepted and read back', truth: null, predicted: null, confidence: 0 });
    if (r.ok && !r.isLandRecord && r.acceptedByBot && RECORD_KINDS.has(r.kind ?? '')) out.push({ severity: 2, doc_id: r.doc_id, key: '(document)', what: 'a page that is not a land record was accepted as one', truth: null, predicted: null, confidence: 0 });
    if (r.ok && r.humanReadable === 'yes' && !r.acceptedByBot) out.push({ severity: 3, doc_id: r.doc_id, key: '(document)', what: 'a readable page was rejected ("send again")', truth: null, predicted: null, confidence: 0 });
  }
  return out.sort((a, b) => a.severity - b.severity || a.doc_id.localeCompare(b.doc_id));
}
