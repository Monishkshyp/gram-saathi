// Phone-first simplifications: first-visit language picker, start screen, bottom tabs, camera-first scan, family questions one at a time.
// Run scripts/e2e/fake-server.mts first, then: node scripts/e2e/simple.mjs
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE ?? 'http://localhost:3100';
let failed = 0; const ok = (c, n) => { if (!c) failed++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
const errors = []; p.on('pageerror', e => errors.push(String(e)));

await p.goto(base + '/app'); await p.waitForSelector('[data-testid=language-gate]');
ok(true, 'first visit asks for a language before anything else');
await p.getByRole('button', { name: /हिंदी/ }).click();
ok(await p.evaluate(() => localStorage.getItem('gram-saathi-lang')) === 'hi' && (await p.getByTestId('language-gate').count()) === 0, 'choosing हिंदी closes the picker and is remembered');
await p.reload(); await p.waitForSelector('[data-testid=start-screen]');
ok((await p.getByTestId('language-gate').count()) === 0, 'the picker is not shown again');
ok(/आप क्या करना चाहते हैं/.test(await p.locator('h1').innerText()), 'without sign-in the person sees choices in Hindi, not a login wall');

await p.getByRole('link', { name: /पहले देखें/ }).click(); await p.waitForSelector('[data-testid=phone-tabs]', { timeout: 20000 });
ok(await p.getByTestId('phone-tabs').isVisible(), 'sample case opens with tabs at the bottom of the phone');
ok(!(await p.locator('#settings-bar').isVisible()), 'state, language and log out are tucked behind the menu');
ok(await p.getByTestId('saathi-guide-compact').isVisible() && !(await p.getByTestId('saathi-guide').isVisible()) && /अगला क़दम/.test(await p.getByTestId('guide-text-compact').innerText()), 'on a phone the voice guide is one folded row that says the next step in Hindi');
{ const g = await p.getByTestId('saathi-guide-compact').boundingBox(), t = await p.getByTestId('phone-tabs').boundingBox();
  ok(g.height <= 72 && g.y + g.height <= t.y + 1, `folded guide is short (${Math.round(g.height)}px) and sits above the tabs`); }
await p.getByTestId('guide-action-compact').click(); await p.waitForSelector('[data-testid=scan-hero]');
ok(/नमूना परिवार/.test(await p.getByTestId('guide-text-compact').innerText()), 'its button opens the next screen and the guide explains that screen');
await p.getByTestId('guide-expand').click(); ok(await p.getByTestId('saathi-guide').isVisible() && /नमूना परिवार/.test(await p.getByTestId('guide-text').innerText()), 'tapping it opens the full guide');
await p.getByTestId('guide-collapse').click(); ok(await p.getByTestId('saathi-guide-compact').isVisible(), 'and it folds again');
await p.getByTestId('guide-expand').click();
await p.getByTestId('guide-off').click(); ok(await p.getByTestId('guide-on').isVisible() && await p.getByTestId('ask-button').isVisible(), 'the guide can be hidden; the Ask button comes back');
await p.getByTestId('guide-on').click(); ok(await p.getByTestId('saathi-guide-compact').isVisible(), 'and turned on again');
for (const w of [320, 360, 414]) {
  await p.setViewportSize({ width: w, height: 740 }); await p.waitForTimeout(150);
  const g = await p.getByTestId('saathi-guide-compact').boundingBox();
  ok(g.height <= 76 && g.width <= w && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}px: guide stays one short row (${Math.round(g.height)}px), no sideways scroll`);
}
await p.setViewportSize({ width: 390, height: 844 });
await p.getByTestId('menu-toggle').click(); ok(await p.locator('#settings-bar').isVisible(), 'menu opens the settings');
await p.getByTestId('menu-toggle').click();
await p.getByTestId('phone-tabs').getByRole('button', { name: /और/ }).click(); ok(await p.getByTestId('more-sheet').isVisible(), '"More" shows the other screens');
ok(/आवास योजना/.test(await p.getByTestId('more-sheet').innerText()), 'house schemes are listed under More');
await p.getByTestId('phone-tabs').getByRole('link').nth(1).click(); await p.waitForSelector('[data-testid=scan-phone-actions]');
ok(/फ़ोटो लें/.test(await p.getByTestId('scan-phone-actions').locator('button').first().innerText()), 'on a phone the first scan button takes a photo');

await p.getByTestId('phone-tabs').getByRole('link').nth(2).click(); await p.getByTestId('add-person-start').click();
const before = await p.locator('main li').count();
await p.locator('#ap-name').fill('सीता'); await p.getByRole('button', { name: /^आगे$/ }).click();
await p.getByRole('button', { name: /^बेटी$/ }).click();
await p.getByRole('button', { name: /^हाँ$/ }).click();
await p.getByRole('button', { name: /नहीं, बाहर रहते हैं/ }).click();
await p.getByRole('button', { name: /अभी नहीं/ }).click();
await p.waitForSelector('[data-testid=add-person-start]');
ok((await p.locator('main li').count()) > before && (await p.locator('input[value="सीता"]').count()) === 1, 'one question at a time adds Sita to the family');
ok(await p.getByRole('button', { name: /^बाहर रहते हैं$/ }).count() >= 1, 'her answers (lives away) are kept');
ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
await browser.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASS'); process.exit(failed ? 1 : 0);
