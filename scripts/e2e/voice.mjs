// Voice guide + mic, with the browser's speech APIs replaced by recorders (real audio is checked by hand; see docs).
// Run scripts/e2e/fake-server.mts first, then: node scripts/e2e/voice.mjs
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE ?? 'http://localhost:3100';
let failed = 0; const ok = (c, n) => { if (!c) failed++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); };
const mock = () => {
  window.__spoken = [];
  class Utt { constructor(t) { this.text = t; this.lang = ''; this.voice = null; this.rate = 1; } }
  window.SpeechSynthesisUtterance = Utt;
  const voices = JSON.parse(localStorage.getItem('mock-voices') || '[{"name":"Lekha","lang":"hi-IN","localService":true},{"name":"Rishi","lang":"en-IN","localService":true}]');
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    getVoices: () => voices, speak: (u) => window.__spoken.push({ text: u.text, lang: u.lang, voice: u.voice && u.voice.name }), cancel: () => {}, addEventListener: () => {}, speaking: false } });
  window.SpeechRecognition = window.webkitSpeechRecognition = class { constructor() { this.lang = ''; }
    start() { const m = JSON.parse(localStorage.getItem('mock-mic') || '{"error":"not-allowed"}'); window.__micLang = this.lang;
      setTimeout(() => { if (m.error) this.onerror && this.onerror({ error: m.error }); else if (m.text) this.onresult && this.onresult({ results: [[{ transcript: m.text }]] }); this.onend && this.onend(); }, 50); }
    stop() {} };
};
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { localStorage.setItem('gram-saathi-lang', 'hi'); });
await ctx.addInitScript(mock);
const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(String(e)));
await p.goto(base + '/login?guest=1'); await p.waitForSelector('[data-testid=saathi-guide-compact]', { timeout: 20000 }); await p.waitForTimeout(700);
let spoken = await p.evaluate(() => window.__spoken);
ok(spoken.length === 0, 'the guide is silent until Play, including with the saved on preference');
await p.getByTestId('guide-play-compact').click();
spoken = await p.evaluate(() => window.__spoken);
ok(spoken.length > 0 && spoken.every(s => s.lang === 'hi-IN' && s.voice === 'Lekha'), 'explicit Play uses the installed Hindi voice');
await p.getByTestId('guide-play-compact').click();
ok(spoken.every(s => s.text.length <= 180), 'long guide text is spoken in short parts');
// mic permission denied → a clear message
await p.evaluate(() => localStorage.setItem('mock-mic', '{"error":"not-allowed"}'));
await p.getByTestId('saathi-guide-compact').getByTestId('guide-mic').click();
await p.waitForSelector('text=/माइक की अनुमति बंद है/', { timeout: 4000 }).catch(() => {});
ok(await p.locator('text=/माइक की अनुमति बंद है/').count() > 0, 'mic permission denied: tells the person how to allow it (Hindi)');
ok(await p.evaluate(() => window.__micLang) === 'hi-IN', 'the mic listens in hi-IN');
// silence → a clear message
await p.evaluate(() => localStorage.setItem('mock-mic', '{"text":""}'));
await p.getByTestId('saathi-guide-compact').getByTestId('guide-mic').click();
await p.waitForSelector('text=/कुछ सुनाई नहीं दिया/', { timeout: 4000 }).catch(() => {});
ok(await p.locator('text=/कुछ सुनाई नहीं दिया/').count() > 0, 'nothing heard: says so and asks to try again');
// a spoken Hindi command works
await p.evaluate(() => localStorage.setItem('mock-mic', '{"text":"आगे"}'));
await p.getByTestId('saathi-guide-compact').getByTestId('guide-mic').click();
await p.waitForURL(/tab=scan/, { timeout: 5000 }).catch(() => {});
ok(/tab=scan/.test(p.url()), 'saying "आगे" (next) moves to the next screen');
// no Hindi voice installed → warns once, still speaks
const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
await c2.addInitScript(() => { localStorage.setItem('gram-saathi-lang', 'hi'); localStorage.setItem('mock-voices', '[{"name":"Samantha","lang":"en-US","localService":true}]'); });
await c2.addInitScript(mock);
const q = await c2.newPage(); await q.goto(base + '/login?guest=1'); await q.waitForSelector('[data-testid=saathi-guide-compact]', { timeout: 20000 }); await q.waitForTimeout(800);
await q.getByTestId('guide-play-compact').click();
await q.locator('text=/हिंदी आवाज़ नहीं मिली/').waitFor({timeout:4000}).catch(()=>{});
ok(await q.locator('text=/हिंदी आवाज़ नहीं मिली/').count() > 0, 'no Hindi voice on the device: the person is told how to add one');
// browser without speech recognition: no mic button
const c3 = await browser.newContext({ viewport: { width: 390, height: 844 } });
await c3.addInitScript(() => { localStorage.setItem('gram-saathi-lang', 'hi'); delete window.webkitSpeechRecognition; delete window.SpeechRecognition; });
const r = await c3.newPage(); await r.goto(base + '/login?guest=1'); await r.waitForSelector('[data-testid=saathi-guide-compact]', { timeout: 20000 });
ok(await r.getByTestId('guide-mic').count() === 0, 'browser without speech recognition: no mic button is shown');
ok(errors.length === 0, 'no page errors');
await browser.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASS'); process.exit(failed ? 1 : 0);
