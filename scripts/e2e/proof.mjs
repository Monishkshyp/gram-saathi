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
  const expect = { clean: 'consistent', 'daughter-left-out': 'inconsistent', 'predeceased-son': 'consistent', 'before-2005': 'expert_review', oversold: 'inconsistent', unknown: 'insufficient', 'partition-ok': 'consistent', 'partition-mismatch': 'inconsistent', 'partition-missing': 'insufficient', 'partition-unequal': 'expert_review' };
  for (const [id, out] of Object.entries(expect)) {
    await p.getByTestId(`proof-demo-${id}`).click();
    ok(await p.getByTestId('proof-outcome').getAttribute('data-outcome') === out, `${vp.width}px: ${id} → ${out}`);
  }
  await p.getByTestId('proof-demo-partition-mismatch').click();
  ok(await p.getByTestId('area-trace').isVisible() && /notional/i.test(await p.getByTestId('area-trace').innerText()) && /8K-10M/.test(await p.innerText('body')), `${vp.width}px: partition shows area before (notional) and after, and the 10-marla discrepancy`);
  await p.getByTestId('proof-demo-daughter-left-out').click();
  ok(/Geeta: left out, rule gives 1\/4/.test(await p.innerText('body')), 'the report names who was left out and the exact share');
  ok(!/\bproven\b/i.test(await p.innerText('body')), 'never says proven');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${vp.width}px: no sideways scrolling`);
  ok(errors.length === 0, 'no page errors');
  await ctx.close();
}
// --- not signed in: opening the sample link directly stays on the sample
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('gram-saathi-lang', 'en'); localStorage.setItem('gram-saathi-guide', 'off'); });
  const p = await ctx.newPage(); await p.goto(base + '/login?guest=1'); await p.waitForSelector('[data-testid=proof-card]', { timeout: 20000 }); await p.waitForTimeout(2500);
  ok(await p.getByTestId('proof-card').isVisible() && /Guest \(sample data\)/.test(await p.innerText('body')), 'not signed in + direct sample link: stays on the sample case');
  await ctx.close();
}
// --- the family's own case (guest sample): typed mutation, three questions, honest result
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('gram-saathi-lang', 'en'); localStorage.setItem('gram-saathi-guide', 'off'); });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(String(e)));
  await p.goto(base + '/app'); await p.getByRole('link', { name: /See how it works first/ }).click();
  await p.waitForSelector('[data-testid=proof-card]', { timeout: 20000 }); await p.getByTestId('proof-card').click();
  await p.waitForSelector('[data-testid=case-check]');
  ok(await p.getByTestId('case-outcome').getAttribute('data-outcome') === 'inconsistent', "own case: the sample family's typed mutation is checked, and it doesn't match");
  ok(/Sia Kumar: left out, rule gives 1\/6/.test(await p.innerText('body')), 'it names the heir left out, with her exact share (1/2 ÷ 3)');
  for (const id of ['h1', 'h2', 'h3']) await p.getByTestId(`m-share-${id}`).fill('1/6');
  ok(await p.getByTestId('case-outcome').getAttribute('data-outcome') === 'insufficient', 'after an edit nothing counts until a person ticks "checked against the paper"');
  await p.getByTestId('m-checked').check();
  ok(await p.getByTestId('case-outcome').getAttribute('data-outcome') === 'consistent', 'corrected and ticked: consistent');
  ok(/2\/3/.test(await p.innerText('body')), "Meera's own 1/2 plus her 1/6 shows as exactly 2/3");
  await p.getByTestId('q-will-yes').click();
  ok(await p.getByTestId('case-outcome').getAttribute('data-outcome') === 'expert_review', 'a will sends it to an expert');
  await p.getByTestId('q-will-no').click();
  await p.getByTestId('q-property-ancestral').click();
  ok(await p.getByTestId('case-outcome').getAttribute('data-outcome') === 'expert_review' && /s\.6\(3\)/.test(await p.innerText('body')), 'ancestral (joint-family) land goes to an expert, citing s.6(3)');
  await p.getByTestId('q-property-self').click();
  await p.getByTestId('add-mutation').click();
  const f = p.getByTestId('mutation-form').nth(1);
  await f.getByTestId('m-event').fill('2025-06-01'); await f.getByTestId('m-entry').fill('2025-06-20');
  await f.getByTestId('m-from').selectOption({ label: 'Rohan Kumar' }); await f.getByTestId('m-to').fill('Naresh'); await f.getByTestId('m-share').fill('1/4'); await f.getByTestId('m-checked').check();
  ok(/Rohan Kumar transferred 1\/4 but held only 1\/6/.test(await p.innerText('body')), 'a typed sale is checked against what the seller held then');
  await ctx.close();
  // Hindi
  const h = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await h.addInitScript(() => { localStorage.setItem('gram-saathi-lang', 'hi'); });
  const hp = await h.newPage(); await hp.goto(base + '/check'); await hp.getByTestId('view-demo').click(); await hp.getByTestId('proof-demo-daughter-left-out').click();
  ok(/Geeta: नाम छूटा, नियम से 1\/4/.test(await hp.innerText('body')) && !/Shares match Class I rules/.test(await hp.innerText('body')), 'in Hindi the check lines are Hindi too');
  await h.close();
  ok(errors.length === 0, 'no page errors', errors.join(' | '));
}
// --- photo reading in the sample: the button is off and says why; typing still works
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('gram-saathi-lang', 'en'); localStorage.setItem('gram-saathi-guide', 'off'); });
  const p = await ctx.newPage(); await p.goto(base + '/login?guest=1'); await p.waitForSelector('[data-testid=proof-card]', { timeout: 20000 }); await p.getByTestId('proof-card').click();
  await p.waitForSelector('[data-testid=case-check]');
  ok(await p.getByTestId('read-mutation-photo').isDisabled() && /works after you sign in/.test(await p.getByTestId('photo-signin-note').innerText()), 'sample: "read from photo" is off and says it needs sign-in; manual entry stays');
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASS'); process.exit(failed ? 1 : 0);
