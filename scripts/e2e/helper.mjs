// Saathi Mitra (helper mode) browser test against scripts/e2e/fake-server.mts. Run the server first, then: node scripts/e2e/helper.mjs
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE ?? 'http://localhost:3100';
const shots = process.env.SHOTS; // optional folder for screenshots
let failed = 0; const ok = (c, n, x = '') => { if (!c) failed++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  — ' + x : ''}`); };
const browser = await chromium.launch(); const _nc = browser.newContext.bind(browser); browser.newContext = async (o) => { const x = await _nc(o); await x.addInitScript(() => { try { if (!localStorage.getItem('gram-saathi-lang')) localStorage.setItem('gram-saathi-lang', 'en'); if (!localStorage.getItem('gram-saathi-guide')) localStorage.setItem('gram-saathi-guide', 'off'); } catch {} }); return x; }; /* tests run in English; the first-visit language picker is checked separately */
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(String(e)));
const api = (m, u, b) => page.evaluate(async ([m, u, b]) => { const t = (document.cookie.split('; ').find(c => c.startsWith('gs_csrf=')) || '').slice(8); const r = await fetch(u, { method: m, headers: { 'content-type': 'application/json', 'x-csrf-token': decodeURIComponent(t) }, body: b ? JSON.stringify(b) : undefined }); return { status: r.status, data: await r.json().catch(() => null) }; }, [m, u, b]);
const email = `mitra${Date.now()}@example.test`;

// sign up + sign in
await page.goto(base); await page.getByRole('link', { name: /login/i }).first().click();
await page.getByRole('button', { name: /create an account/i }).click();
await page.getByLabel(/your name/i).fill('Saathi Mitra Test'); await page.getByLabel(/^email/i).fill(email); await page.getByLabel(/password/i).fill('correct horse battery');
await page.getByRole('button', { name: /create account/i }).click(); await page.waitForSelector('text=/Check your email/i');
await page.getByRole('button', { name: /go to sign in/i }).click();
await page.getByLabel(/^email/i).fill(email); await page.getByLabel(/password/i).fill('correct horse battery'); await page.getByRole('button', { name: /^sign in/i }).click();
await page.waitForSelector('text=/^Overview$/');
ok(await page.getByTestId('families-link').count() === 0, 'no families link until helper mode is on');

// switch helper mode on
await page.goto(base + '/helper'); await page.waitForSelector('text=/Become a Saathi Mitra/');
await page.getByLabel(/organisation/i).fill('Demo Nagar CSC'); await page.getByRole('button', { name: /turn on helper mode/i }).click();
await page.waitForSelector("text=/Families you're helping/"); ok(true, 'helper mode switched on');
ok((await api('GET', '/api/helper')).data.org === 'Demo Nagar CSC', 'organisation saved');

// add a family with consent
await page.getByRole('button', { name: /add a family/i }).click();
await page.getByLabel(/family name/i).fill('Kumar family, Demo Nagar'); await page.getByRole('button', { name: /next: consent/i }).click();
await page.getByTestId('family-consent').waitFor();
const rec = page.getByTestId('family-consent').getByRole('button', { name: /^record consent$/i });
ok(await rec.isDisabled(), 'consent cannot be recorded before the notice is read out and a name given');
await page.getByLabel(/who agreed/i).fill('Meera Kumar'); await page.getByLabel(/relation/i).fill('wife of the owner');
await page.getByText('Thumbprint').click(); await page.getByLabel(/I read this notice/i).check();
await rec.click(); await page.waitForSelector('text=/Consent recorded/');
ok(true, 'family added and consent recorded');

// a second family without consent
await page.getByRole('button', { name: /add a family/i }).click();
await page.getByLabel(/family name/i).fill('Devi family'); await page.getByRole('button', { name: /next: consent/i }).click();
await page.getByTestId('family-consent').waitFor(); await page.getByRole('button', { name: /^later$/i }).click();
await page.waitForSelector('text=/Consent needed/'); ok(true, 'family without consent is flagged');
const fams = (await api('GET', '/api/helper/families')).data;
ok(fams.families.length === 3, 'three cases listed (default case + two families)', String(fams.families.length));
const devi = fams.families.find(f => f.name === 'Devi family');
const kum = fams.families.find(f => f.name === 'Kumar family, Demo Nagar'), own = fams.families.find(f => f.name === 'My case');
ok(kum?.consent?.given_by_name === 'Meera Kumar' && kum.consent.method === 'thumbprint' && own?.consent === null, 'consent is recorded on the family it was given for, and no other');
const fd = await page.evaluate(async (id) => { const t = (document.cookie.split('; ').find(c => c.startsWith('gs_csrf=')) || '').slice(8); const f = new FormData(); f.set('kind', 'other'); f.set('title', 'x'); f.set('file', new Blob([new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10])], { type: 'application/pdf' }), 'x.pdf'); const r = await fetch(`/api/cases/${id}/documents`, { method: 'POST', headers: { 'x-csrf-token': decodeURIComponent(t) }, body: f }); return { status: r.status, body: await r.json() }; }, devi.id);
ok(fd.status === 409 && fd.body.error === 'family_consent_required', 'server refuses papers for a family without consent', `${fd.status}`);
ok(await page.locator('text=/Office trips/').count() === 1, 'office trips are planned');
ok(await page.getByRole('link', { name: /send to family: Kumar/i }).getAttribute('href').then(h => h.startsWith('https://wa.me/?text=') && decodeURIComponent(h).includes('Next step')), 'send-to-family link carries the next step');
if (shots) { await page.screenshot({ path: `${shots}/helper-desktop.png`, fullPage: true }); }

// open a family -> workspace with a way back
await page.locator('li', { hasText: 'Kumar family, Demo Nagar' }).getByRole('button', { name: /^open/i }).click();
await page.waitForSelector('text=/^Overview$/'); ok(await page.getByTestId('families-link').count() === 1, 'workspace links back to all families');

// guest sees sample families without an account
const g = await browser.newContext({ viewport: { width: 390, height: 844 } }); const gp = await g.newPage();
await gp.goto(base + '/helper'); await gp.waitForSelector('text=/Sample families/');
ok(await gp.locator('li', { hasText: 'family' }).count() >= 3, 'guest sees three sample families');
if (shots) await gp.screenshot({ path: `${shots}/helper-mobile.png`, fullPage: true });

ok(errors.length === 0, 'no page errors', errors.join(' | ').slice(0, 300));
await browser.close();
console.log(failed ? `\n${failed} FAILED` : '\nAll helper checks passed'); process.exit(failed ? 1 : 0);
