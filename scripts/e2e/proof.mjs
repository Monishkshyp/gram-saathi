// Khewat Proof Engine page: six demo chains, four outcomes, honest wording.
// Run scripts/e2e/fake-server.mts first, then: node scripts/e2e/proof.mjs
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE ?? 'http://localhost:3100';
let failed = 0; const ok = (c, n) => { if (!c) failed++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); };
const browser = await chromium.launch();
for (const vp of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.addInitScript(() => { if (!localStorage.getItem('gram-saathi-lang')) localStorage.setItem('gram-saathi-lang', 'en'); });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(String(e)));
  await p.goto(base + '/check'); await p.waitForSelector('[data-testid=proof-page]');
  const expect = { clean: 'consistent', 'daughter-left-out': 'inconsistent', 'predeceased-son': 'consistent', 'before-2005': 'expert_review', oversold: 'inconsistent', unknown: 'insufficient' };
  for (const [id, out] of Object.entries(expect)) {
    await p.getByTestId(`proof-demo-${id}`).click();
    ok(await p.getByTestId('proof-outcome').getAttribute('data-outcome') === out, `${vp.width}px: ${id} → ${out}`);
  }
  await p.getByTestId('proof-demo-daughter-left-out').click();
  ok(/Geeta: left out, rule gives 1\/4/.test(await p.innerText('body')), 'the report names who was left out and the exact share');
  ok(!/\bproven\b/i.test(await p.innerText('body')), 'never says proven');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${vp.width}px: no sideways scrolling`);
  ok(errors.length === 0, 'no page errors');
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASS'); process.exit(failed ? 1 : 0);
