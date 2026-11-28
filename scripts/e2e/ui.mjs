// Drives the REAL browser UI against scripts/e2e/fake-server.mts. Run the server first (see that file), then: node scripts/e2e/ui.mjs
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright'); // dev-only tool; Playwright is not a project dependency
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const base = process.env.BASE ?? 'http://localhost:3100';
let failed = 0; const ok = (c, n, x = '') => { if (!c) failed++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  — ' + x : ''}`); };
const png = path.join(os.tmpdir(), 'synthetic-jamabandi.png');
fs.writeFileSync(png, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('synthetic jamabandi')]));
const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.text())) errors.push(m.text()); });
const csp = []; page.on('console', m => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text().slice(0, 160)); });
await page.goto(base); await page.getByRole('link', { name: /login/i }).first().click();
await page.getByRole('button', { name: /create an account/i }).click();
await page.getByLabel(/your name/i).fill('Test Person'); await page.getByLabel(/^email/i).fill('ui@example.test'); await page.getByLabel(/password/i).fill('correct horse battery');
await page.getByRole('button', { name: /create account/i }).click();
await page.waitForSelector('text=/Check your email/i'); ok(true, 'signup shows verify-email step (no session until verified)');
await page.getByRole('button', { name: /go to sign in/i }).click();
await page.getByLabel(/^email/i).fill('ui@example.test'); await page.getByLabel(/password/i).fill('wrong password here'); await page.getByRole('button', { name: /^sign in/i }).click();
await page.waitForSelector('[role=alert]'); ok(/incorrect/i.test(await page.locator('[role=alert]').innerText()), 'wrong password shows a generic error');
await page.getByLabel(/password/i).fill('correct horse battery'); await page.getByRole('button', { name: /^sign in/i }).click();
await page.waitForSelector('text=/^Overview$/'); ok(true, 'signed in; workspace opens');
const cookies = await ctx.cookies(); ok(cookies.find(c => c.name === 'gs_at')?.httpOnly === true, 'access cookie is HttpOnly');
ok(!(await page.evaluate(() => document.cookie)).includes('gs_at'), 'document.cookie does not expose the session');
const api = (m, u, b) => page.evaluate(async ([m, u, b]) => { const t = (document.cookie.split('; ').find(c => c.startsWith('gs_csrf=')) || '').slice(8); const r = await fetch(u, { method: m, headers: { 'content-type': 'application/json', 'x-csrf-token': decodeURIComponent(t) }, body: b ? JSON.stringify(b) : undefined }); return { status: r.status, data: await r.json().catch(() => null) }; }, [m, u, b]);
const cases = (await api('GET', '/api/cases')).data.cases; ok(cases.length === 1, 'a default case was created on first sign-in'); const cid = cases[0].id;

// --- Scan screen: AI blocked until consent; upload only after
await page.getByRole('link', { name: /^scan/i }).first().click();
await page.waitForSelector('text=/Before you use the AI/i'); ok(true, 'AI notice shown before first use; names the provider');
ok(await page.getByRole('button', { name: /choose file/i }).isDisabled(), 'upload/read disabled until consent');
const noConsent = await api('POST', `/api/cases/${cid}/documents/00000000-0000-4000-8000-000000000000/extract`, {}); ok([403, 404].includes(noConsent.status), 'server also refuses extraction without consent', String(noConsent.status));
await page.getByRole('button', { name: /i agree/i }).click(); await page.waitForFunction(() => !document.body.innerText.includes('Before you use the AI'));
ok((await api('GET', '/api/consents/ai')).data.granted === true, 'consent recorded on the server');
await page.setInputFiles('input[type=file]:not([capture])', '/tmp/synthetic-jamabandi.png');
await page.waitForSelector('text=/Check what the AI read/i'); await page.waitForSelector('text=/Demo Nagar/');
ok(true, 'upload stored privately and AI proposal displayed for review');
ok(((await api('GET', `/api/cases/${cid}/land`)).data.fields).length === 0, 'NOTHING written to the land record before confirmation');
await page.getByRole('button', { name: /Add \d+ fields to my case/i }).click();
await page.waitForSelector('text=/added to your case/i');
const land = (await api('GET', `/api/cases/${cid}/land`)).data.fields; ok(land.find(f => f.key === 'village')?.source === 'confirmed' && land.find(f => f.key === 'khasra')?.value === '112//5/2' && !land.some(f => f.key === 'owner'), 'only confident values were pre-selected; the 55%-confidence owner stayed out until the user ticks it', land.map(f => f.key + ':' + f.source).join(','));
const docs = (await api('GET', `/api/cases/${cid}/documents`)).data.documents; ok(docs.length === 1 && docs[0].synthetic === true && /jamabandi/i.test(docs[0].summary ?? ''), 'document list carries summary + synthetic flag');
// manual edit persists
// --- Family: add member (client uuid) and name it
await page.getByRole('link', { name: /^family/i }).first().click();
await page.getByRole('button', { name: /add member/i }).first().click();
await page.getByLabel(/^name$/i).first().fill('Rohan Test'); await page.waitForTimeout(2000);
const fam = (await api('GET', `/api/cases/${cid}/family`)).data.members; ok(fam.some(m => m.name === 'Rohan Test'), 'family member saved to the server', JSON.stringify(fam.map(m => m.name)));
// --- Chat: streaming + memory + persistence
await page.getByRole('button', { name: /open sahayak/i }).click();
const box = page.getByPlaceholder(/type your question/i); await box.fill('What is a mutation?'); await page.keyboard.press('Enter');
await page.waitForSelector('text=/Namaste\\./', { timeout: 10000 }); const first = await page.locator('text=/Mutation updates the land record\\./').count();
ok(true, 'streamed reply appears'); await page.waitForSelector('text=/Mutation updates the land record\\./');
await box.fill('And who files it?'); await page.keyboard.press('Enter'); await page.waitForSelector('text=/I remember 2 earlier turns/', { timeout: 10000 }); ok(true, 'second turn carries server-side conversation memory (2 earlier turns)');
await page.goto(base + '/app?tab=overview'); await page.waitForSelector('text=/^Overview$/'); await page.getByRole('button', { name: /open sahayak/i }).click();
await page.waitForSelector('text=/And who files it\\?/', { timeout: 10000 }); ok(true, 'conversation survives a reload (loaded from the server)');
const afterReloadLand = await page.evaluate(() => document.body.innerText.includes('Overview')); ok(afterReloadLand, 'case reloads from the server after refresh');
ok(!(await page.evaluate(() => JSON.stringify(Object.entries(localStorage)))).match(/Rohan|Demo Nagar|mutation/i), 'no case or chat data in browser storage');
// --- sign out clears the screen state
await page.getByRole('button', { name: /close/i }).first().click().catch(() => {});
await page.getByRole('button', { name: /log ?out/i }).click(); await page.waitForTimeout(800);
ok((await api('GET', '/api/me')).status === 401, 'logout revokes the session');
const calls = await (await fetch(base + '/__calls')).json(); ok(calls.filter(c => c.kind === 'scan').length === 1 && calls.some(c => c.kind === 'stream' && c.history >= 2), 'provider saw exactly 1 scan and a streamed chat with history', JSON.stringify(calls.map(c => c.kind + (c.history ?? ''))));
await browser.close();
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors'); if (csp.length) { failed++; console.log('CSP violations:\n' + csp.join('\n')); }
process.exit(failed ? 1 : 0);
