/**
 * Traces one khasra value through every stage of the WhatsApp path, with a SYNTHETIC raw model response, and prints the
 * value seen at each stage. No network, no real document.
 *
 *   node --import tsx apps/api/eval/trace-identifier.ts            # both cases below
 *
 * Case A: the model's raw text says "112//5/2"  → shows our code keeps it at every stage.
 * Case B: the model's raw text says "112/5/2"   → shows the value is already wrong in the raw response, i.e. a reading
 *          error, and what the bot then does (asks the person to check it; keeps the original reading as provenance).
 */
import { normalizeDocumentScan, parseModelJson } from '../src/ai/prompts.ts';
import { readWithProvider } from '../src/modules/whatsapp/extract.ts';
import { clip } from '../src/modules/whatsapp/cloud.ts';
import { basisBlock, Chat } from './journey.ts';

const raw = (khasra: string) => JSON.stringify({ kind: 'record_of_rights', language: 'Hindi', summary: 'Synthetic', synthetic: true, quality: { readable: true, note: '' },
  fields: { owner: { value: 'Ramesh Kumar', confidence: 0.95 }, khewat: { value: 'K-014', confidence: 0.95 }, khatauni: { value: 'KH-022', confidence: 0.95 }, khasra: { value: khasra, confidence: 1 }, area: { value: '16', confidence: 0.9 }, unit: { value: 'kanal', confidence: 0.9 } }, facts: {} });

export async function trace(paper: string, modelSays: string) {
  const rows: [string, string][] = [];
  const text = raw(modelSays);
  rows.push(['paper (what a person sees)', paper]);
  rows.push(['1. raw model response text', /"khasra":\{"value":"([^"]*)"/.exec(text)![1]!]);
  rows.push(['2. parseModelJson', (parseModelJson(text) as any).fields.khasra.value]);
  rows.push(['3. normalizeDocumentScan', normalizeDocumentScan(parseModelJson(text)).fields.khasra!.value!]);
  const { scan } = await readWithProvider({ name: 'fake', model: 'fake', chat: async () => '', scan: async () => text }, Buffer.from('x'), 'image/jpeg', 'HR');
  rows.push(['4. readWithProvider (bot reading step)', scan.fields.khasra!.value!]);
  const c = new Chat(); await c.start('en');
  const rb = (await c.photo(scan)).replies.join('\n');
  rows.push(['5. case state after the photo', c.s.c.record.khasra.value]);
  rows.push(['6. read-back sent (after clip())', /Khasra: `([^`]*)`/.exec(clip(rb))![1]!]);
  await c.text('1'); await c.text('1'); await c.text('1');
  const ask = c.turns.at(-1)!.replies.join('\n');
  rows.push(['7. per-number check shown to the person', /`([^`]*)`/.exec(ask)![1]!]);
  if (paper !== modelSays) await c.text(paper); else await c.text('1'); // the person types what the paper shows, or confirms it
  rows.push(['8. case state after the person answered', `${c.s.c.record.khasra.value} (${c.s.c.record.khasra.source})`]);
  await c.text('1');
  rows.push(['9. final checklist line', /Khasra: ([^\n]*)/.exec(basisBlock(c.all()))![1]!]);
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [title, paper, model] of [['Case A: model reads it correctly', '112//5/2', '112//5/2'], ['Case B: model drops a slash (the 12 Dec failure)', '112//5/2', '112/5/2']] as const) {
    console.log(`\n${title}\n${'-'.repeat(title.length)}`);
    for (const [stage, v] of await trace(paper, model)) console.log(`${stage.padEnd(44)} ${v}`);
  }
}
