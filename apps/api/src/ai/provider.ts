export class ProviderError extends Error {
  constructor(public code: 'not_configured' | 'unavailable' | 'blocked' | 'empty' | 'timeout', public upstreamStatus?: number) { super(code); }
}
export interface AiProvider {
  readonly name: string; readonly model: string;
  chat(i: { system: string; user: string }): Promise<string>;
  scan(i: { prompt: string; mime: string; bytes: Buffer }): Promise<string>;
}

/** Used when no provider is configured: chat degrades to the local fallback, scans are unavailable. */
export class NullProvider implements AiProvider {
  readonly name = 'none'; readonly model = 'none';
  async chat(): Promise<string> { throw new ProviderError('not_configured'); }
  async scan(): Promise<string> { throw new ProviderError('not_configured'); }
}

export class GeminiProvider implements AiProvider {
  readonly name = 'gemini';
  constructor(private key: string, readonly model: string, private fetchImpl: typeof fetch = fetch, private baseUrl = 'https://generativelanguage.googleapis.com') {}
  private async call(body: unknown, timeoutMs: number): Promise<string> {
    let res: Response;
    try {
      // API key travels in a header, never in the URL (URLs end up in logs and error reports).
      res = await this.fetchImpl(`${this.baseUrl}/v1beta/models/${encodeURIComponent(this.model)}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': this.key }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) { throw new ProviderError((e as Error).name === 'TimeoutError' ? 'timeout' : 'unavailable'); }
    if (!res.ok) throw new ProviderError('unavailable', res.status); // never include the response body or request in errors/logs
    const data: any = await res.json().catch(() => null);
    const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => (typeof p.text === 'string' ? p.text : '')).join('').trim();
    if (!text) { if (data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason === 'SAFETY') throw new ProviderError('blocked'); throw new ProviderError('empty'); }
    return text;
  }
  chat({ system, user }: { system: string; user: string }) {
    return this.call({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 700 } }, 30_000);
  }
  scan({ prompt, mime, bytes }: { prompt: string; mime: string; bytes: Buffer }) {
    return this.call({ contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType: mime, data: bytes.toString('base64') } }] }], generationConfig: { temperature: 0.1, maxOutputTokens: 3000, responseMimeType: 'application/json' } }, 60_000);
  }
}
