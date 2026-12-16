/**
 * Markdown reports for one evaluation run.
 * - summary.md: aggregates only (no document values). Safe to copy into docs/ once the run is real and reviewed.
 * - report.md: adds the failure list with the values read and expected. Private: it can contain names and record numbers.
 */
import type { FieldSummary, Rate, RunSummary, failureList } from './score.ts';

export interface RunMeta {
  run_id: string; mode: 'mock' | 'real'; synthetic: boolean; dataset_id: string; manifest_sha256: string; split: string;
  provider: string; model: string; prompt_version: string; state: string;
  git_commit: string; git_dirty: boolean; started_at: string; finished_at: string; node: string;
  limit: number | null; documents: string[]; skipped: { doc_id: string; reason: string }[];
  require_second_review: boolean; prices: { inPer1M: number; outPer1M: number; source: string } | null; heldout_reason?: string;
}

const p = (r: Rate) => (r.rate === null ? `— (0 of 0)` : `${(r.rate * 100).toFixed(1)}% (${r.n} of ${r.of}; 95% CI ${(r.low! * 100).toFixed(0)}–${(r.high! * 100).toFixed(0)}%; ${r.label})`);
const f2 = (x: number | null) => (x === null ? '—' : x.toFixed(2));

function banner(m: RunMeta): string {
  if (m.synthetic) return '> **SYNTHETIC DEMONSTRATION.** Invented documents and, in mock mode, hand-written model responses. These numbers say nothing about accuracy on real documents.';
  if (m.mode === 'mock') return '> **MOCK RUN.** Recorded or hand-written model responses, not a live provider call. Not evidence of current accuracy.';
  return '> **Real documents, live provider.** Results apply only to these documents, this model and this prompt version. Check the sample sizes before quoting any number.';
}

function fieldTable(fs: FieldSummary[]): string {
  const rows = fs.filter(f => f.visible + f.absent + f.unreadableOrAmbiguous > 0).map(f =>
    `| ${f.key} | ${p(f.exact)} | ${p(f.normalised)} | ${f.missed} | ${f.misread} | ${f.invented} of ${f.absent} | ${f.abstained} / ${f.guessed} / ${f.pickedCandidate} / ${f.unsupported} | ${f.confidentErrors} | ${f2(f.meanConfExact)} / ${f2(f.meanConfWrong)} |`);
  return ['| Field | Exact match (visible values) | Normalised match (case/space/Unicode form only) | Missed readable | Misread | Invented (of absent) | Unreadable/ambiguous: abstained / guessed / picked one / unsupported | Errors at confidence ≥ 0.9 | Mean confidence exact / wrong |',
    '|---|---|---|---|---|---|---|---|---|', ...rows].join('\n');
}

function idTable(fs: FieldSummary[]): string {
  const rows = fs.filter(f => f.identifier).map(f => {
    const i = f.identifier!;
    return `| ${f.key} | ${p(f.exact)} | ${i.meanCer === null ? '—' : i.meanCer.toFixed(3)} | ${i.edits.sub} / ${i.edits.ins} / ${i.edits.del} | ${i.slashCollapses} | ${i.wrongShownWithoutWarning} | ${i.pendingSecondReview} |`;
  });
  return ['| Record number | Exact match | Mean character error rate (when read) | Substitutions / extra / missing characters | "//" read as "/" | Wrong and shown without ⚠️ | Not scored: awaiting second review |', '|---|---|---|---|---|---|---|', ...rows].join('\n');
}

export function renderSummary(m: RunMeta, s: RunSummary): string {
  const r = s.readability;
  return `# WhatsApp extraction evaluation — ${m.run_id}

${banner(m)}

| | |
|---|---|
| Dataset | ${m.dataset_id} (${m.synthetic ? 'synthetic' : 'real, private'}), split **${m.split}**, manifest sha256 \`${m.manifest_sha256.slice(0, 12)}\` |
| Mode | ${m.mode} |
| Provider / model | ${m.provider} / ${m.model} |
| Prompt version | ${m.prompt_version} (state ${m.state}; same prompt as the WhatsApp bot) |
| Code | commit \`${m.git_commit.slice(0, 10)}\`${m.git_dirty ? ' **with uncommitted changes**' : ''} |
| Run | ${m.started_at} → ${m.finished_at}, Node ${m.node} |
| Documents | ${s.docs.total} attempted${m.limit ? ` (limit ${m.limit})` : ''}, ${s.docs.scored} read, ${s.docs.failed} failed; ${m.skipped.length} skipped |
| Record numbers scored | ${m.require_second_review ? 'only those with an agreed second review' : 'all, including single-review (labelled)'} |

## Record numbers (khewat, khatauni, khasra)

All record numbers on a page read exactly: **${p(s.allIdentifiersExactPerDoc)}** of pages with at least one second-reviewed number.

${idTable(s.fields)}

## Every field

Exact match is the headline. The normalised column only ignores letter case, extra spaces and Unicode form; it never ignores slashes, dashes, dots or digits.

${fieldTable(s.fields)}

## Owner names

${s.names ? `- Names found exactly as written (original script or exact copy): ${p(s.names.foundExact)}\n- Names in the output that are not on the page: ${s.names.unsupported}\n- Original script kept where the page is in Devanagari: ${p(s.names.originalScriptKept)}` : '_No per-name annotations in this split._'}

## Readability and refusals

| Reviewers say the page is… | Bot accepted and read it back | Bot asked for a new photo |
|---|---|---|
| readable | ${r.humanYesAccepted} | ${r.humanYesRejected} |
| partly readable | ${r.humanPartlyAccepted} | ${r.humanPartlyRejected} |
| not readable | ${r.humanNoAccepted} | ${r.humanNoRejected} |

Pages that are not land records but were accepted as one: ${r.notLandRecordAccepted}.

## By image quality

| Quality tag | Pages | Key fields exact | Record numbers exact |
|---|---|---|---|
${s.byQuality.map(q => `| ${q.tag} | ${q.docs} | ${p(q.keyExact)} | ${p(q.identifierExact)} |`).join('\n')}

## Speed and cost

- Latency per page: median ${s.latency.p50 ?? '—'} ms, 90th percentile ${s.latency.p90 ?? '—'} ms, slowest ${s.latency.max ?? '—'} ms (${s.latency.n} pages)${m.mode === 'mock' ? ' — mock mode: not real provider latency' : ''}.
- Tokens: ${s.usage.docsWithUsage ? `${s.usage.input} in, ${s.usage.output} out (${s.usage.docsWithUsage} pages reported usage)` : 'not reported'}.
- Cost: ${s.usage.cost === null ? 'not calculated (no prices given; pass --price-in-per-1m and --price-out-per-1m from the provider\'s current price page)' : `about ${s.usage.cost.toFixed(4)} USD at ${m.prices!.inPer1M}/${m.prices!.outPer1M} per 1M tokens (prices from: ${m.prices!.source})`}.

${s.secondRead ? `## Experiment: second, record-numbers-only reading (--second-read)

Evaluation only; the bot does not use it. Second-reviewed record numbers on ${s.secondRead.pages} page(s)${s.secondRead.failed ? `, ${s.secondRead.failed} second reading(s) failed` : ''}.

| | Count |
|---|---|
| Record numbers compared | ${s.secondRead.numbers} |
| Both readings agree | ${s.secondRead.agree} (both right ${s.secondRead.agreeBothRight}, both wrong ${s.secondRead.agreeBothWrong}) |
| Readings disagree (would go to the person to check) | ${s.secondRead.disagree} (first right ${s.secondRead.disagreeFirstRight}, second right ${s.secondRead.disagreeSecondRight}, neither ${s.secondRead.disagreeNeitherRight}) |
| First reading exact | ${p(s.secondRead.firstExact)} |
| Second reading exact | ${p(s.secondRead.secondExact)} |
| Second reading's spelling does not match its own value | ${s.secondRead.notSelfConsistent} |

"Both wrong" is the case a second reading cannot catch. Do not adopt this in the bot without a real-document run showing it helps.

` : ''}## Failed and skipped pages

${s.errors.length ? s.errors.map(e => `- ${e.doc_id}: ${e.error}`).join('\n') : '- none failed'}
${m.skipped.length ? m.skipped.map(x => `- skipped ${x.doc_id}: ${x.reason}`).join('\n') : ''}
`;
}

export function renderPrivateReport(m: RunMeta, s: RunSummary, failures: ReturnType<typeof failureList>): string {
  const sev = { 1: 'Severity 1 (could mislead the family)', 2: 'Severity 2 (wrong value, usually caught at the read-back)', 3: 'Severity 3 (missing or refused)' } as const;
  const groups = ([1, 2, 3] as const).map(k => {
    const fs = failures.filter(f => f.severity === k);
    return `### ${sev[k]} — ${fs.length}\n\n${fs.length ? `| Document | Field | What happened | Expected | Read |\n|---|---|---|---|---|\n${fs.map(f => `| ${f.doc_id} | ${f.key} | ${f.what} | ${f.truth === null ? '—' : `\`${f.truth}\``} | ${f.predicted === null ? '—' : `\`${f.predicted}\``} |`).join('\n')}` : '_none_'}`;
  }).join('\n\n');
  return `${renderSummary(m, s)}
## Failures for review (PRIVATE: contains values from the documents)

${m.synthetic ? '_Synthetic values._' : '**Do not copy this section into Git, CI logs, chat or slides.**'}

${groups}
`;
}
