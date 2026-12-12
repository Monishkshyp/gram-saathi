export class ProviderError extends Error {
  constructor(public code: 'not_configured' | 'unavailable' | 'blocked' | 'empty' | 'timeout' | 'incomplete', public upstreamStatus?: number) { super(code); }
}
export interface ChatTurn { role: 'user' | 'assistant'; content: string }
export interface ChatInput { system: string; history: ChatTurn[]; user: string; signal?: AbortSignal }
export interface ScanInput { prompt: string; mime: string; bytes: Buffer; filename?: string }

/** Provider contract. Everything provider-specific (URLs, auth, request/response shapes) stays inside an implementation. */
export interface AiProvider {
  readonly name: string; readonly model: string;
  chat(i: ChatInput): Promise<string>;
  /** Genuine token streaming where the provider supports it. Absent => callers fall back to one chunk from chat(). */
  chatStream?(i: ChatInput): AsyncIterable<string>;
  scan(i: ScanInput): Promise<string>;
}
export async function* streamOf(p: AiProvider, i: ChatInput): AsyncGenerator<string> {
  if (p.chatStream) yield* p.chatStream(i); else yield await p.chat(i);
}

export class NullProvider implements AiProvider {
  readonly name = 'none'; readonly model = 'none';
  async chat(): Promise<string> { throw new ProviderError('not_configured'); }
  async scan(): Promise<string> { throw new ProviderError('not_configured'); }
}

/** Room for a full answer: Devanagari text uses several times more tokens per word than English, and reasoning models spend output tokens before answering.
 * The 700 used before cut Hindi answers off (status "incomplete"), which fell back to a generic local reply. Answers are still capped by MAX_ANSWER characters. */
export const CHAT_MAX_OUTPUT_TOKENS = 2000;
const withTimeout = (ms: number, signal?: AbortSignal) => (signal ? AbortSignal.any([signal, AbortSignal.timeout(ms)]) : AbortSignal.timeout(ms));
const classify = (e: unknown) => (e instanceof ProviderError ? e : new ProviderError((e as Error)?.name === 'TimeoutError' ? 'timeout' : 'unavailable'));

/** OpenAI Responses API. The key is only ever sent in the Authorization header to a fixed host. */
export class OpenAIProvider implements AiProvider {
  readonly name = 'openai';
  constructor(private key: string, readonly model: string, private fetchImpl: typeof fetch = fetch, private baseUrl = 'https://api.openai.com') {}
  private async post(body: Record<string, unknown>, timeoutMs: number, signal?: AbortSignal): Promise<Response> {
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}/v1/responses`, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${this.key}` },
        // store:false => OpenAI does not retain the response for later retrieval
        body: JSON.stringify({ model: this.model, store: false, ...body }), signal: withTimeout(timeoutMs, signal),
      });
    } catch (e) { throw classify(e); }
    if (!res.ok) { await res.body?.cancel().catch(() => {}); throw new ProviderError('unavailable', res.status); } // body is never read into errors/logs
    return res;
  }
  private static text(data: any): string {
    return (typeof data?.output_text === 'string' && data.output_text.trim())
      || (Array.isArray(data?.output) ? data.output.flatMap((o: any) => (Array.isArray(o.content) ? o.content : [])).filter((c: any) => c.type === 'output_text' && typeof c.text === 'string').map((c: any) => c.text).join('').trim() : '');
  }
  private static input(i: ChatInput) { return [...i.history.map(h => ({ role: h.role, content: h.content })), { role: 'user', content: i.user }]; }

  async chat(i: ChatInput): Promise<string> {
    const res = await this.post({ instructions: i.system, input: OpenAIProvider.input(i), max_output_tokens: CHAT_MAX_OUTPUT_TOKENS }, 45_000, i.signal);
    const data: any = await res.json().catch(() => null);
    const t = OpenAIProvider.text(data); if (!t) throw new ProviderError(data?.status === 'incomplete' ? 'incomplete' : 'empty'); return t;
  }

  async *chatStream(i: ChatInput): AsyncGenerator<string> {
    const res = await this.post({ instructions: i.system, input: OpenAIProvider.input(i), max_output_tokens: CHAT_MAX_OUTPUT_TOKENS, stream: true }, 60_000, i.signal);
    if (!res.body) throw new ProviderError('empty');
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = ''; let completed = false; let any = false;
    try {
      for (;;) {
        let chunk; try { chunk = await reader.read(); } catch (e) { throw classify(e); }
        if (chunk.done) break;
        buf += dec.decode(chunk.value, { stream: true });
        let idx: number;
        while ((idx = buf.search(/\r?\n\r?\n/)) >= 0) {
          const raw = buf.slice(0, idx); buf = buf.slice(idx).replace(/^\r?\n\r?\n/, '');
          const data = raw.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trimStart()).join('\n');
          if (!data || data === '[DONE]') continue;
          let ev: any; try { ev = JSON.parse(data); } catch { continue; }
          if (ev.type === 'response.output_text.delta' && typeof ev.delta === 'string' && ev.delta) { any = true; yield ev.delta; }
          else if (ev.type === 'response.completed') completed = true;
          else if (ev.type === 'error' || ev.type === 'response.failed') throw new ProviderError('unavailable');
          else if (ev.type === 'response.incomplete') throw new ProviderError('incomplete');
        }
      }
    } finally { reader.cancel().catch(() => {}); }
    if (!completed) throw new ProviderError(any ? 'incomplete' : 'empty'); // a stream that just stops is not a success
  }

  async scan({ prompt, mime, bytes, filename }: ScanInput): Promise<string> {
    const dataUrl = `data:${mime};base64,${bytes.toString('base64')}`;
    const part = mime === 'application/pdf' ? { type: 'input_file', filename: filename ?? 'document.pdf', file_data: dataUrl } : { type: 'input_image', image_url: dataUrl, detail: 'high' };
    const res = await this.post({ input: [{ role: 'user', content: [{ type: 'input_text', text: prompt }, part] }], max_output_tokens: 3000 }, 90_000);
    const data: any = await res.json().catch(() => null);
    const t = OpenAIProvider.text(data); if (!t) throw new ProviderError(data?.status === 'incomplete' ? 'incomplete' : 'empty'); return t;
  }
}

/** Optional alternative provider, kept behind the same contract. */
export class GeminiProvider implements AiProvider {
  readonly name = 'gemini';
  constructor(private key: string, readonly model: string, private fetchImpl: typeof fetch = fetch, private baseUrl = 'https://generativelanguage.googleapis.com') {}
  private async call(body: unknown, timeoutMs: number, signal?: AbortSignal): Promise<string> {
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}/v1beta/models/${encodeURIComponent(this.model)}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': this.key }, body: JSON.stringify(body), signal: withTimeout(timeoutMs, signal) });
    } catch (e) { throw classify(e); }
    if (!res.ok) throw new ProviderError('unavailable', res.status);
    const data: any = await res.json().catch(() => null);
    const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => (typeof p.text === 'string' ? p.text : '')).join('').trim();
    if (!text) { if (data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason === 'SAFETY') throw new ProviderError('blocked'); throw new ProviderError('empty'); }
    return text;
  }
  chat({ system, history, user, signal }: ChatInput) {
    const contents = [...history.map(h => ({ role: h.role === 'assistant' ? 'model' : 'user', parts: [{ text: h.content }] })), { role: 'user', parts: [{ text: user }] }];
    return this.call({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.2, maxOutputTokens: 700 } }, 30_000, signal);
  }
  scan({ prompt, mime, bytes }: ScanInput) {
    return this.call({ contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType: mime, data: bytes.toString('base64') } }] }], generationConfig: { temperature: 0.1, maxOutputTokens: 3000, responseMimeType: 'application/json' } }, 60_000);
  }
}
