// Accessibility scan (axe-core, WCAG 2.1 A/AA) of the real UI against scripts/e2e/fake-server.mts. Fails on serious/critical violations.
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright'); const axeSrc = require('node:fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const base = process.env.BASE ?? 'http://localhost:3100'; let failed = 0;
const browser = await chromium.launch(); const _nc = browser.newContext.bind(browser); browser.newContext = async (o) => { const x = await _nc(o); await x.addInitScript(() => { try { if (!localStorage.getItem('gram-saathi-lang')) localStorage.setItem('gram-saathi-lang', 'en'); if (!localStorage.getItem('gram-saathi-guide')) localStorage.setItem('gram-saathi-guide', 'off'); } catch {} }); return x; }; /* tests run in English; the first-visit language picker is checked separately */ const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
async function scan(name) {
  await page.evaluate(axeSrc); await page.waitForTimeout(400);
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, sample: v.nodes[0].target.join(' ').slice(0, 90) })));
  const bad = r.filter(v => v.impact === 'serious' || v.impact === 'critical'); failed += bad.length;
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${name}  (${r.length} total, ${bad.length} serious/critical)`); for (const v of r) console.log(`   ${v.impact?.padEnd(8)} ${v.id} x${v.n}: ${v.help} [${v.sample}]`);
}
await page.goto(base); await page.waitForSelector('[data-testid=india-map]'); await scan('home (with map)');
await page.goto(base + '/privacy'); await page.waitForSelector('h1'); await scan('privacy page');
await page.goto(base + '/about'); await page.waitForSelector('[data-testid=about-page] h1'); await scan('about page');
await page.goto(base + '/helper'); await page.waitForSelector('text=/Sample families/'); await scan('helper: sample families');
await page.goto(base + '/login'); await page.waitForSelector('h1'); await scan('login');
await page.getByRole('button', { name: /create an account/i }).click(); await scan('signup');
await page.getByLabel(/your name/i).fill('A11y Person'); await page.getByLabel(/^email/i).fill('a11y@example.test'); await page.getByLabel(/password/i).fill('correct horse battery'); await page.getByRole('button', { name: /create account/i }).click(); await page.waitForSelector('text=/Check your email/i');
const link = (await (await fetch(base + '/__links')).json()).find(l => l.email === 'a11y@example.test'); await page.goto(`${base}/api/auth/callback?token_hash=${link.hash}&type=signup`); await page.waitForSelector('[data-testid=auth-verified]'); await scan('email verified screen');
await page.getByRole('button', { name: /continue to my case/i }).click(); await page.waitForSelector('[data-testid=land-journey]'); await scan('workspace overview');
await page.getByTestId('account-toggle').click(); await page.getByTestId('delete-account-open').click(); await page.waitForSelector('[data-testid=delete-account-form]'); await scan('account panel + delete confirmation'); await page.getByTestId('account-toggle').click();
// Cover the gate, then seed synthetic case data through the normal API to inspect all unlocked modules.
await page.getByRole('link', { name: /^family details/i }).first().click();
await page.getByTestId('journey-gate').waitFor(); await scan('step prerequisite dialog');
await page.keyboard.press('Escape'); await page.getByTestId('journey-gate').waitFor({ state: 'hidden' });
await page.evaluate(async () => {
  const token = decodeURIComponent((document.cookie.split('; ').find(c => c.startsWith('gs_csrf=')) || '').slice(8));
  const call = async (method, path, body) => { const r = await fetch(path, {method, headers: {'content-type':'application/json','x-csrf-token':token}, body: body ? JSON.stringify(body) : undefined}); if(!r.ok) throw Error('Synthetic setup failed: '+r.status); return r.json(); };
  const id = (await call('GET','/api/cases')).cases[0].id;
  for (const [k,value] of Object.entries({village:'Demo Nagar',tehsil:'Sample Tehsil',district:'Sample District',khewat:'K-014',khasra:'112//5/2'})) await call('PUT',`/api/cases/${id}/land/${k}`,{value,source:'self'});
});
await page.goto(base + '/app?tab=family');
await page.getByLabel(/^your name$/i).fill('A11y Person');
await page.getByRole('button', { name: /^add member$/i }).click();
await page.getByLabel(/^name$/i).first().fill('Synthetic Relative');
await page.waitForFunction(() => !document.querySelector('[data-testid=complete-review]')?.disabled);
for (const tab of ['family', 'issues', 'graph']) {
  if(tab !== 'family') await page.goto(`${base}/app?tab=${tab}`);
  await page.getByTestId('complete-review').click();
  await page.getByTestId('land-journey').waitFor();
  await page.waitForTimeout(1300);
}
for (const tab of ['scan', 'family', 'issues', 'graph', 'roadmap', 'schemes', 'money', 'value', 'approve']) { await page.goto(`${base}/app?tab=${tab}`); await page.waitForTimeout(700); await scan(`app/${tab}`); }
await browser.close(); process.exit(failed ? 1 : 0);
