import crypto from 'node:crypto';
import { buildDocumentScanPrompt, normalizeDocumentScan, parseModelJson, type ScanResult } from '../../ai/prompts.ts';
import type { AiProvider } from '../../ai/provider.ts';

/**
 * The WhatsApp bot's document reading step, in one place, so the bot and the evaluation runner
 * (apps/api/eval) use exactly the same prompt, provider call and parsing.
 */

/** WhatsApp-only addition to the shared reading prompt: record numbers are shown back to the family exactly as returned. */
export const WA_ID_RULE = '10. Khewat, khatauni and khasra numbers often contain both "//" and "/" (for example 112//5/2), which mean different things. Copy every slash, dash and letter exactly; never merge "//" into "/". If you cannot see every character clearly, lower that field\'s confidence below 0.9.';

export const WA_SCAN_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export function buildWhatsAppScanPrompt(state: string): string {
  return `${buildDocumentScanPrompt(state)}\n${WA_ID_RULE}`;
}

/** Short fingerprint of the exact prompt text, recorded with every evaluation run so results are tied to a prompt version. */
export function whatsappPromptVersion(state: string): string {
  return `wa-scan-${crypto.createHash('sha256').update(buildWhatsAppScanPrompt(state)).digest('hex').slice(0, 12)}`;
}

/** Same rule the bot uses to accept a land-record reading (see bot.ts): readable, and at least two of owner/khewat/khasra/area. */
export const KEY_FIELDS = ['owner', 'khewat', 'khasra', 'area'] as const;
export const RECORD_KINDS = new Set(['record_of_rights', 'mutation']);
export function acceptedByBot(scan: ScanResult): boolean {
  const key = KEY_FIELDS.filter(k => scan.fields[k]?.value).length;
  return scan.quality.readable && !(RECORD_KINDS.has(scan.kind) && key < 2);
}

/** Read one document. Returns the validated reading and the model's raw text (callers decide whether the raw text may be kept). */
export async function readWithProvider(provider: AiProvider, bytes: Buffer, mime: string, state: string): Promise<{ scan: ScanResult; raw: string }> {
  if (!WA_SCAN_MIMES.has(mime)) throw new Error('unsupported media type');
  const raw = await provider.scan({ prompt: buildWhatsAppScanPrompt(state), mime, bytes });
  return { scan: normalizeDocumentScan(parseModelJson(raw)), raw };
}
