// Entire upload -> checklist workflow on desktop and phone layouts.
// Uses fake-server auth/AI and synthetic files. BROWSER=webkit exercises Safari's engine locally.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium, webkit } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE ?? 'http://localhost:3100';
const engine = process.env.BROWSER === 'webkit' ? webkit : chromium;
const out = process.env.SHOT_DIR;
if (out) fs.mkdirSync(out, { recursive: true });
let count = 0;
const check = (value, name) => { if (!value) throw Error(name); count++; console.log('PASS', name); };
const browser = await engine.launch();
try {
  for (const phone of [false, true]) {
    const label = phone ? 'phone' : 'desktop';
    const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 1000 }, isMobile: phone, hasTouch: phone });
    await context.addInitScript(() => { localStorage.setItem('gram-saathi-lang', 'en'); localStorage.setItem('gram-saathi-guide', 'off'); });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    if (engine === webkit && /^http:\/\/(localhost|127\.0\.0\.1):/.test(base)) {
      // Production uses HTTPS. WebKit upgrades loopback HTTP assets to HTTPS too;
      // only the HTTP test harness removes that upgrade directive, retaining every other CSP rule.
      await page.route('**/*', async route => {
        if (!route.request().isNavigationRequest()) return route.continue();
        const response = await route.fetch();
        const headers = response.headers();
        if (headers['content-security-policy']) headers['content-security-policy'] = headers['content-security-policy'].replace(/upgrade-insecure-requests;?/g, '');
        await route.fulfill({ response, headers });
      });
    }
    const shot = async name => { if (out) await page.screenshot({ path: `${out}/${label}-${name}.png`, fullPage: true }); };
    const saved = async () => page.waitForFunction(() => { const s = document.querySelector('.journey-settings [role=status]')?.textContent.trim(); return s === '' || s?.includes('Saved'); });
    const fits = async stage => check(!await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), `${label}: ${stage} has no page overflow`);
    const journey = async () => { await page.getByRole('link', { name: /^case overview/i }).first().click(); await page.getByTestId('land-journey').waitFor(); };
    const gate = async (target, need) => {
      await page.locator(`.milestone[data-step=${target}] .milestone-row`).click();
      await page.getByTestId('journey-gate').waitFor();
      check((await page.getByTestId('journey-gate').innerText()).includes(`Complete ${need} first`), `${label}: ${target} requires ${need}`);
      await page.getByRole('button', { name: 'Stay on this page' }).click();
      await page.getByTestId('journey-gate').waitFor({ state: 'hidden' });
    };
    await page.goto(base + '/login');
    await page.getByRole('button', { name: /create an account/i }).click();
    const email = `full-${label}-${Date.now()}@example.test`;
    await page.getByLabel(/your name/i).fill('Synthetic Tester');
    await page.getByLabel(/^email/i).fill(email);
    await page.getByLabel(/password/i).fill('test-only-full-journey-password');
    await page.getByRole('button', { name: /create account/i }).click();
    await page.getByText(/check your email/i).waitFor();
    await page.getByRole('button', { name: /go to sign in/i }).click();
    await page.getByLabel(/^email/i).fill(email);
    await page.getByLabel(/password/i).fill('test-only-full-journey-password');
    await page.getByRole('button', { name: /^sign in/i }).click();
    await page.getByTestId('land-journey').waitFor();
    // Create a second case so reload cannot pass merely by opening the default/first case.
    const original = await page.locator('#case-select').inputValue();
    await page.getByRole('button', { name: /new case/i }).click();
    await page.getByLabel('Case name', { exact: true }).fill(`Synthetic ${label} journey`);
    await page.getByRole('button', { name: /^create$/i }).click();
    await page.waitForFunction(first => document.querySelector('#case-select')?.value !== first, original);
    const id = await page.locator('#case-select').inputValue();
    await gate('roadmap', 'Land documents');
    await page.locator('.milestone[data-step=scan] .milestone-row').click();
    const upload = page.getByRole('button', { name: phone ? /^choose a file or pdf$/i : /^choose photo or pdf$/i });
    await page.getByRole('button', { name: /^i agree/i }).click();
    const [picker] = await Promise.all([page.waitForEvent('filechooser'), upload.click()]);
    await picker.setFiles('test-fixtures/synthetic/02_jamabandi_photo.png');
    await page.locator('input[aria-label^="Use "]').first().waitFor();
    await fits('document reading'); await shot('reading');
    await page.getByRole('button', { name: /Add \d+ fields to my case/i }).click();
    await page.getByText(/added to your case/i).first().waitFor();
    // The canned AI deliberately proposes only two fields; manually check three more against the synthetic paper.
    for (const [field, value] of [['Tehsil', 'Sample Tehsil'], ['District', 'Sample District'], ['Khewat', 'K-014']]) await page.getByLabel(new RegExp('^' + field, 'i')).first().fill(value);
    await saved();
    await journey();
    check(await page.locator('.milestone.current').getAttribute('data-step') === 'family', `${label}: upload + confirmed/manual review unlocks Family`);
    await gate('issues', 'Family details');
    await page.locator('.milestone[data-step=family] .milestone-row').click();
    check(await page.getByTestId('complete-review').isDisabled(), `${label}: incomplete family cannot finish`);
    await page.getByLabel(/^your name$/i).fill('Synthetic Applicant');
    await page.getByTestId('add-person-start').click();
    await page.getByLabel('What is their name?').fill('Synthetic Daughter');
    const wizard = page.getByTestId('add-person');
    await wizard.getByRole('button', { name: 'Next', exact: true }).click();
    await wizard.getByRole('button', { name: 'Daughter', exact: true }).click();
    await wizard.getByRole('button', { name: 'Yes', exact: true }).click();
    await wizard.getByRole('button', { name: 'Yes, in the village', exact: true }).click();
    await wizard.getByRole('button', { name: 'Yes', exact: true }).click();
    await wizard.waitFor({ state: 'hidden' }); await saved();
    await fits('family editor'); await shot('family');
    await page.getByTestId('complete-review').click(); await page.getByTestId('land-journey').waitFor(); await saved();
    // Update the other case last so an implementation choosing "most recently changed" fails this test.
    await page.evaluate(async original => {
      const token = decodeURIComponent((document.cookie.split('; ').find(s => s.startsWith('gs_csrf=')) || '').slice(8));
      const r = await fetch(`/api/cases/${original}`);
      const value = await r.json();
      const result = await fetch(`/api/cases/${original}`, { method: 'PATCH', headers: { 'content-type': 'application/json', 'x-csrf-token': token }, body: JSON.stringify({ version: value.version, name: 'Other synthetic case, updated later' }) });
      if (!result.ok) throw Error('Synthetic case setup failed');
    }, original);
    await page.reload(); await page.getByTestId('land-journey').waitFor();
    check(await page.locator('#case-select').inputValue() === id, `${label}: refresh preserves chosen case even when another was updated later`);
    check(new URL(page.url()).searchParams.get('case') === id, `${label}: active case is pinned in URL`);
    await gate('graph', 'Record issues');
    await page.locator('.milestone[data-step=issues] .milestone-row').click(); await fits('issues');
    await page.getByTestId('complete-review').click(); await page.getByTestId('land-journey').waitFor(); await saved();
    await gate('roadmap', 'Family tree & shares');
    await page.locator('.milestone[data-step=graph] .milestone-row').click();
    await fits('family tree'); await shot('tree');
    const tree = page.getByRole('region', { name: 'Family tree diagram', exact: true });
    check(await tree.count() === 1, `${label}: family tree has a labelled scroll region`);
    await page.getByTestId('complete-review').click(); await page.getByTestId('land-journey').waitFor(); await saved();
    await page.locator('.milestone[data-step=roadmap] .milestone-row').click();
    await page.getByTestId('office-checklist').waitFor(); await fits('checklist');
    const automatic = page.getByRole('button', { name: /^already checked from your case/i });
    check(await automatic.first().isDisabled(), `${label}: derived completed items cannot be falsely undone`);
    const action = page.getByRole('button', { name: /^mark done:/i }).first();
    const actionName = (await action.getAttribute('aria-label')).replace('Mark done: ', '');
    await action.click(); await saved();
    const undo = page.getByRole('button', { name: 'Mark not done: ' + actionName, exact: true });
    check(await undo.getAttribute('aria-pressed') === 'true', `${label}: marking done gives a clear Undo state`);
    await page.reload(); await page.getByTestId('office-checklist').waitFor();
    check(await undo.getAttribute('aria-pressed') === 'true', `${label}: checklist check survives refresh`);
    await undo.click(); await saved();
    check(await page.getByRole('button', { name: 'Mark done: ' + actionName, exact: true }).getAttribute('aria-pressed') === 'false', `${label}: undo restores pending state`);
    await page.evaluate(() => { window.__printed = 0; window.print = () => window.__printed++; });
    await page.getByRole('button', { name: 'Print checklist', exact: true }).click();
    check(await page.evaluate(() => window.__printed) === 1, `${label}: print action works`);
    await page.emulateMedia({ media: 'print' });
    check(await page.getByTestId('office-checklist').evaluate(el => getComputedStyle(el).visibility === 'visible'), `${label}: printed checklist stays visible`);
    if (engine === chromium && out) {
      const pdf = await page.pdf({ path: `${out}/${label}-checklist.pdf`, format: 'A4' });
      check(pdf.length > 10000, `${label}: print creates a populated PDF`);
    }
    await page.emulateMedia({ media: 'screen' }); await shot('checklist');
    await page.getByRole('button', { name: 'Finish land review', exact: true }).click();
    await page.getByTestId('land-journey').waitFor(); await saved(); await page.reload(); await page.getByTestId('land-journey').waitFor();
    check(await page.getByRole('heading', { name: 'Your land review is ready.', exact: true }).count() === 1, `${label}: finished screen clearly confirms completion`);
    check(await page.locator('.milestone.done').count() === 5 && await page.locator('.milestone.locked').count() === 0, `${label}: all five reviews stay complete`);
    await page.getByRole('link', { name: 'Open my checklist', exact: true }).click();
    await page.getByTestId('office-checklist').waitFor();
    check(true, `${label}: completed journey reopens checklist directly`);
    await journey(); await shot('finished');
    check(errors.length === 0, `${label}: no runtime errors`);
    await context.close();
  }
  console.log(`ALL ${count} FULL JOURNEY CHECKS PASSED`);
} finally { await browser.close(); }
