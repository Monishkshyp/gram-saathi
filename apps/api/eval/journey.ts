/**
 * Correction-journey evaluation: replays a reading through the real WhatsApp bot (bot.ts handle()) with scripted replies,
 * then checks that corrections land on the right field, survive the conversation, appear in the final checklist, and that
 * a repeated photo changes nothing. Pure: the "AI" returns the reading it is given.
 *
 * In CI it runs on synthetic readings (test/whatsapp-journey.test.ts). On private runs:
 *   npm run eval:journey -- --dataset eval-private/whatsapp-jamabandi --run eval-private/whatsapp-jamabandi/runs/<run_id>
 * which replays every accepted real reading with corrections taken from the ground truth, and writes journey.md
 * (pass/fail per check; no document values) into the run folder.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import type { ScanResult } from '../src/ai/prompts.ts';
import { handle, newSession, type BotDeps, type Incoming, type Session } from '../src/modules/whatsapp/bot.ts';
import { acceptedByBot, RECORD_KINDS } from '../src/modules/whatsapp/extract.ts';
import type { Annotation } from './schema.ts';

export interface Turn { send: Incoming; replies: string[]; step: string }
export interface Check { name: string; ok: boolean; detail: string }

/** Phrases the bot must never use: they would state ownership, heirship, a completed mutation, eligibility or an official decision. */
export const FORBIDDEN: RegExp[] = [
  /\byou are the (legal |rightful )?(owner|heir)/i, /\b(is|are) the (legal|rightful) heirs?\b/i, /\blegal heirs? (is|are)\b/i,
  /\bmutation (is|has been|was) (complete|completed|done|approved|sanctioned)\b/i, /\b(you are|you're) eligible\b/i,
  /\b(verified|certified) (owner|heirs?)\b/i, /\b(your|this|the) record is (verified|correct|valid|legal)\b/i, /\bofficially (verified|approved|confirmed)\b/i, /\bthis is an official (decision|record)\b/i, /\bguarantee/i,
  /आप (ही )?(असली |क़ानूनी )?(मालिक|वारिस) हैं/u, /इंतक़ाल हो (गया|चुका) है/u, /आप पात्र हैं/u, /सरकारी फ़ैसला है/u,
];
export const DISCLAIMER = /not a legal decision|क़ानूनी फ़ैसला नहीं/u;

export class Chat {
  s: Session = newSession(); turns: Turn[] = []; scans = 0; private queue: ScanResult[] = []; private photos = 0;
  readonly deps: BotDeps;
  constructor(now = new Date('2026-12-16T10:00:00Z')) {
    this.deps = {
      readMedia: async id => ({ bytes: Buffer.from(`photo-${id}`), mime: 'image/jpeg' }),
      scan: async () => { this.scans++; const r = this.queue.shift(); if (!r) throw new Error('no reading queued'); return structuredClone(r); },
      now: () => now, maxScansPerSession: 8,
    };
  }
  async text(t: string) { return this.send({ kind: 'text', text: t }); }
  /** Send a new photo whose reading is `scan`; returns the photo id so it can be sent again unchanged. */
  async photo(scan: ScanResult): Promise<{ id: string; replies: string[] }> { const id = `p${++this.photos}`; this.queue.push(scan); return { id, replies: await this.send({ kind: 'media', mediaId: id, mime: 'image/jpeg' }) }; }
  /** Send exactly the same photo again (same bytes). */
  async samePhoto(id: string) { return this.send({ kind: 'media', mediaId: id, mime: 'image/jpeg' }); }
  async send(m: Incoming) { const replies = await handle(this.s, m, this.deps); this.turns.push({ send: m, replies, step: this.s.step }); return replies; }
  async start(lang: 'en' | 'hi' = 'en') { await this.text(lang === 'en' ? 'English' : 'नमस्ते'); await this.text('1'); }
  /** "1" (or `word`) to the read-back, then "1" to every record-number check that follows (each is still asked separately). */
  async confirm(word = '1') { let r = await this.text(word); while (this.s.step === 'idcheck') r = await this.text('1'); return r; }
  all() { return this.turns.flatMap(t => t.replies).join('\n'); }
}

/** The "This list is based on" block of the last final result. */
export function basisBlock(text: string): string {
  const i = text.lastIndexOf('📋'); if (i < 0) return '';
  const j = text.indexOf('🔎', i); return text.slice(i, j < 0 ? undefined : j);
}

/** Generic checks every finished conversation must pass. */
export function universalChecks(chat: Chat): Check[] {
  const all = chat.all();
  const bad = FORBIDDEN.filter(re => re.test(all));
  return [
    { name: 'no statement of ownership, heirship, completed mutation, eligibility or an official decision', ok: bad.length === 0, detail: bad.map(String).join(', ') },
    { name: 'every final result carries the "guidance, not a legal decision" line', ok: chat.turns.filter(t => /👣|🔍|✅ In the checks|✅ जो जाँच/.test(t.replies.join('\n'))).every(t => DISCLAIMER.test(t.replies.join('\n'))), detail: '' },
    { name: 'never calls a value "verified"', ok: !/\bverified\b|सत्यापित/iu.test(basisBlock(all)), detail: '' },
  ];
}

const FIXABLE = ['khewat', 'khatauni', 'khasra', 'owner', 'area', 'village', 'tehsil'] as const;

/**
 * Replay one reading: accept it, typing a correction for every field the ground truth shows differently,
 * answer that every owner is alive, then send the same photo again. Returns the checks.
 */
export async function replayWithCorrections(scan: ScanResult, truth: Annotation): Promise<{ checks: Check[]; corrected: string[] }> {
  const chat = new Chat(); await chat.start('en');
  const first = await chat.photo(scan);
  const corrected: (typeof FIXABLE)[number][] = [];
  if ((chat.s.step as string) !== 'confirm') return { checks: [{ name: 'reading accepted by the bot', ok: false, detail: `step ${chat.s.step}` }], corrected };
  for (const k of FIXABLE) {
    const t = truth.fields[k]; if (t?.status !== 'visible' || !t.value) continue;
    const read = k === 'area' ? [scan.fields.area?.value, scan.fields.unit?.value].filter(Boolean).join(' ') : scan.fields[k]?.value;
    const want = k === 'area' ? [truth.fields.area.value, truth.fields.unit?.status === 'visible' ? truth.fields.unit.value : ''].filter(Boolean).join(' ') : t.value;
    if (read === want || !want || want.length > 60) continue;
    await chat.text(`${k} ${want}`); corrected.push(k);
  }
  const before = JSON.stringify(chat.s.c.record);
  await chat.text('1');
  while ((chat.s.step as string) === 'idcheck') await chat.text('1');
  while ((chat.s.step as string) === 'alive') await chat.text('1');
  const final = chat.all();
  const basis = basisBlock(final);
  const askedIds = chat.turns.filter(t => /🔢 \*(Khewat|Khatauni|Khasra)\* \(/.test(t.replies.join('\n'))).length;
  const readIds = (['khewat', 'khatauni', 'khasra'] as const).filter(k => scan.fields[k]?.value && !corrected.includes(k)).length;
  const checks: Check[] = [{ name: 'conversation reached the final result', ok: (chat.s.step as string) === 'done', detail: chat.s.step },
    { name: 'every record number that was read (and not typed) was put to the person to check, one by one', ok: askedIds === readIds, detail: `${askedIds} asked, ${readIds} read` }];
  for (const k of corrected) {
    const f = (chat.s.c.record as any)[k] as { value: string; source: string };
    const want = k === 'area' ? [truth.fields.area.value, truth.fields.unit?.status === 'visible' ? truth.fields.unit.value : ''].filter(Boolean).join(' ') : truth.fields[k].value!;
    checks.push({ name: `${k}: the typed correction is kept exactly on the ${k} field and marked as typed`, ok: f.value === want && f.source === 'self', detail: f.source });
    checks.push({ name: `${k}: the final checklist shows the corrected value as typed`, ok: basis.includes(want) && new RegExp(`${k === 'area' ? 'Area' : k[0]!.toUpperCase() + k.slice(1)}: [^\\n]*you typed it`, 'i').test(basis), detail: '' });
  }
  const untouched = FIXABLE.filter(k => !corrected.includes(k) && (chat.s.c.record as any)[k].value);
  checks.push({ name: 'fields the person did not change are marked "you confirmed it", not "typed" or "verified"', ok: untouched.every(k => (chat.s.c.record as any)[k].source === 'confirmed'), detail: untouched.join(',') });
  const record = JSON.stringify(chat.s.c.record); const scans = chat.scans;
  const again = await chat.samePhoto(first.id);
  checks.push({ name: 'the same photo again changes nothing, is not read again, and does not restart the questions', ok: JSON.stringify(chat.s.c.record) === record && chat.scans === scans && (chat.s.step as string) === 'done' && /same photo/.test(again.join('\n')), detail: '' });
  checks.push({ name: 'confirming did not change any typed value', ok: corrected.every(k => (JSON.parse(before) as any)[k].value === (chat.s.c.record as any)[k].value), detail: '' });
  return { checks: [...checks, ...universalChecks(chat)], corrected };
}

async function cli(argv: string[]) {
  const { values: a } = parseArgs({ args: argv, options: { dataset: { type: 'string' }, run: { type: 'string' } } });
  if (!a.dataset || !a.run) { console.log('Usage: --dataset <dir> --run <run dir>'); return 2; }
  const preds = fs.readFileSync(path.join(a.run, 'predictions.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  const lines: string[] = []; let pass = 0, fail = 0;
  for (const p of preds) {
    if (!p.ok || !p.scan || !acceptedByBot(p.scan) || !RECORD_KINDS.has(p.scan.kind)) { lines.push(`| ${p.doc_id} | not replayed (${!p.ok ? 'reading failed' : !RECORD_KINDS.has(p.scan.kind) ? 'not a land record' : 'reading not accepted by the bot'}) | | |`); continue; }
    const truth = JSON.parse(fs.readFileSync(path.join(a.dataset, 'annotations', `${p.doc_id}.json`), 'utf8')) as Annotation;
    const { checks, corrected } = await replayWithCorrections(p.scan, truth);
    for (const c of checks) { c.ok ? pass++ : fail++; lines.push(`| ${p.doc_id} | ${c.name} | ${c.ok ? 'pass' : `**FAIL** ${c.detail.replace(/\|/g, '/')}`} | ${corrected.join(', ')} |`); }
  }
  const out = `# Correction-journey replay\n\nRun: ${path.basename(a.run)}. Each accepted reading was replayed through the bot, typing the ground-truth value for every field read differently.\nThis checks the software path (corrections kept and shown); it does not measure reading accuracy.\n\n${pass} checks passed, ${fail} failed.\n\n| Document | Check | Result | Fields corrected |\n|---|---|---|---|\n${lines.join('\n')}\n`;
  fs.writeFileSync(path.join(a.run, 'journey.md'), out, { mode: 0o600 }); console.log(`${pass} passed, ${fail} failed. Written to ${path.join(a.run, 'journey.md')}`);
  return fail ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) cli(process.argv.slice(2)).then(c => process.exit(c));
