// Test-only server: real app + real UI bundle, with a FAKE auth provider (in-memory) and a FAKE AI provider. No network, no secrets.
// Used by scripts/e2e/ui.mjs to prove the browser UI talks to the API correctly. Run: node --import tsx scripts/e2e/fake-server.mts
import { makeApp, ORIGIN } from '../../apps/api/test/helpers.ts';
import { ProviderError, type AiProvider } from '../../apps/api/src/ai/provider.ts';

const calls: any[] = [];
/** Test controls for the fake AI: hold readings open, release them, or make the next reading fail (same-file browser tests). */
const ctl = { hold: null as Promise<void> | null, release: () => {}, failNext: false };
const provider: AiProvider & { name: string; model: string } = {
  name: 'openai', model: 'fake-model',
  async chat(i) { calls.push({ kind: 'chat', history: i.history.length }); return 'ok'; },
  async *chatStream(i) { calls.push({ kind: 'stream', history: i.history.length, user: i.user.slice(0, 40) }); for (const w of ['Namaste. ', `I remember ${i.history.length} earlier turns. `, 'Mutation updates the land record.']) { await new Promise(r => setTimeout(r, 60)); yield w; } },
  async scan(i) {
    calls.push({ kind: 'scan', mime: i.mime, bytes: i.bytes.length });
    if (ctl.failNext) { ctl.failNext = false; throw new ProviderError('unavailable'); }
    if (ctl.hold) await ctl.hold;
    if (i.bytes.includes(Buffer.from('UNREADABLE'))) throw new ProviderError('blocked');
    if (i.prompt.includes('land mutation record')) { // canned synthetic mutation (sample family's M-008: Sia not named; Rohan's share read with low confidence)
      const c = (value: string | null, confidence = 0.95) => ({ value, confidence });
      return JSON.stringify({ isMutation: true, synthetic: true, language: 'Hindi/English', summary: 'Synthetic inheritance mutation for Demo Nagar.', quality: { readable: true, handwritten: false, note: '' },
        mutation: { mutationNo: c('M-008'), kind: c('inheritance'), eventDate: c('04-01-2025'), entryDate: c('20-02-2025'), status: c('sanctioned', 0.8), khewat: c('K-014'), fromName: c('Aarav Kumar'), totalArea: c(null, 0) },
        parties: [{ name: c('Meera Kumar'), relation: c('widow'), share: c('1/4'), area: c(null, 0) }, { name: c('Rohan Kumar'), relation: c('son'), share: c('1/4', 0.6), area: c(null, 0) }] });
    }
    return JSON.stringify({ kind: 'record_of_rights', language: 'English', summary: 'Synthetic jamabandi for Demo Nagar', synthetic: true, quality: { readable: true, note: '' },
      fields: { village: { value: 'Demo Nagar', confidence: 0.97 }, khasra: { value: '112//5/2', confidence: 0.9 }, owner: { value: 'Aarav Kumar', confidence: 0.55 } }, facts: { owners: 'Aarav Kumar' } });
  },
} as any;

const port = Number(process.env.PORT ?? 3100);
(globalThis as any).__prov = null;
const ctx = await makeApp({ publicOrigin: `http://localhost:${port}`, aiProvider: provider, uploadMaxBytes: 10 * 1024 * 1024, aiScanPerMinute: 30, // browser scripts read several files in a minute; the default (4) is tested in the API tests
 extend: (a: any) => { a.get('/__calls', async () => calls); a.get('/__scan-hold', async () => { ctl.hold = new Promise<void>(r => { ctl.release = () => { ctl.hold = null; r(); }; }); return { ok: true }; }); a.get('/__scan-release', async () => { ctl.release(); return { ok: true }; }); a.get('/__scan-fail-next', async () => { ctl.failNext = true; return { ok: true }; }); a.get('/__links', async () => [...(globalThis as any).__prov.tokens].map(([hash, v]: any) => ({ hash, ...v }))); } } as any);
(globalThis as any).__prov = ctx.provider;
if (process.env.DEV_OFFLINE === '1') { // `npm run dev:offline`: one ready-made synthetic account so a fresh clone is usable with no cloud account
  await ctx.provider.signUp('dev@example.test', 'dev-only-password-1', undefined, '');
  console.log('offline dev account: dev@example.test / dev-only-password-1 (in-memory; fake AI; nothing leaves this machine)');
}
await ctx.app.listen({ port, host: '127.0.0.1' });
console.log('ready', port, ORIGIN);
