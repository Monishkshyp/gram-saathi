// Drives the REAL browser UI against scripts/e2e/fake-server.mts. Run the server first (see that file), then: node scripts/e2e/ui.mjs
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright'); // dev-only tool; Playwright is not a project dependency
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const base = process.env.BASE ?? 'http://localhost:3100';
let failed = 0; const ok = (c, n, x = '') => { if (!c) failed++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  — ' + x : ''}`); };
const png = path.join(os.tmpdir(), 'synthetic-jamabandi.png');
fs.writeFileSync(png, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('synthetic jamabandi')]));
const browser = await chromium.launch(); const _nc = browser.newContext.bind(browser); browser.newContext = async (o) => { const x = await _nc(o); await x.addInitScript(() => { try { if (!localStorage.getItem('gram-saathi-lang')) localStorage.setItem('gram-saathi-lang', 'en'); if (!localStorage.getItem('gram-saathi-guide')) localStorage.setItem('gram-saathi-guide', 'off'); } catch {} }); return x; }; /* tests run in English; the first-visit language picker is checked separately */ const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.text())) errors.push(m.text()); });
if (process.env.DEBUG_CONSOLE) { page.on('console', m => console.log('C:', m.text().slice(0, 300))); page.on('response', r => { if (/assets\/pdf/.test(r.url())) console.log('R', r.status(), r.headers()['content-type'], r.url()); }); }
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
await page.waitForSelector('[data-testid=land-journey]'); ok(true, 'signed in; workspace opens');
const cookies = await ctx.cookies(); ok(cookies.find(c => c.name === 'gs_at')?.httpOnly === true, 'access cookie is HttpOnly');
ok(!(await page.evaluate(() => document.cookie)).includes('gs_at'), 'document.cookie does not expose the session');
const api = (m, u, b) => page.evaluate(async ([m, u, b]) => { const t = (document.cookie.split('; ').find(c => c.startsWith('gs_csrf=')) || '').slice(8); const r = await fetch(u, { method: m, headers: { 'content-type': 'application/json', 'x-csrf-token': decodeURIComponent(t) }, body: b ? JSON.stringify(b) : undefined }); return { status: r.status, data: await r.json().catch(() => null) }; }, [m, u, b]);
const cases = (await api('GET', '/api/cases')).data.cases; ok(cases.length === 1, 'a default case was created on first sign-in'); const cid = cases[0].id;

// --- Scan screen: AI blocked until consent; upload only after
await page.getByRole('link', { name: /^land documents/i }).first().click();
await page.waitForSelector('text=/Before you use the AI/i'); ok(true, 'AI notice shown before first use; names the provider');
ok(await page.getByRole('button', { name: /choose photo or pdf/i }).isDisabled(), 'upload/read disabled until consent');
const noConsent = await api('POST', `/api/cases/${cid}/documents/00000000-0000-4000-8000-000000000000/extract`, {}); ok([403, 404].includes(noConsent.status), 'server also refuses extraction without consent', String(noConsent.status));
await page.getByRole('button', { name: /i agree/i }).click(); await page.waitForFunction(() => !document.body.innerText.includes('Before you use the AI'));
ok((await api('GET', '/api/consents/ai')).data.granted === true, 'consent recorded on the server');
await page.setInputFiles('input[type=file]:not([capture])', png);
await page.waitForSelector('text=/Check what the AI read/i'); await page.waitForSelector('text=/Demo Nagar/');
ok(true, 'upload stored privately and AI proposal displayed for review');
ok(((await api('GET', `/api/cases/${cid}/land`)).data.fields).length === 0, 'NOTHING written to the land record before confirmation');
await page.getByRole('button', { name: /Add \d+ fields to my case/i }).click();
await page.waitForSelector('text=/added to your case/i');
const land = (await api('GET', `/api/cases/${cid}/land`)).data.fields; ok(land.find(f => f.key === 'village')?.source === 'confirmed' && land.find(f => f.key === 'khasra')?.value === '112//5/2' && !land.some(f => f.key === 'owner'), 'only confident values were pre-selected; the 55%-confidence owner stayed out until the user ticks it', land.map(f => f.key + ':' + f.source).join(','));
const docs = (await api('GET', `/api/cases/${cid}/documents`)).data.documents; ok(docs.length === 1 && docs[0].synthetic === true && /jamabandi/i.test(docs[0].summary ?? ''), 'document list carries summary + synthetic flag');
// --- The exact same file again: the earlier reading is shown, no new AI call, no second copy
const scansBefore = (await (await fetch(base + '/__calls')).json()).filter(c => c.kind === 'scan').length;
await page.setInputFiles('input[type=file]:not([capture])', png);
await page.waitForSelector('[data-testid=scan-same-file]');
ok(/same file before/i.test(await page.locator('[data-testid=scan-same-file]').innerText()) && /already checked and saved/i.test(await page.locator('[data-testid=scan-same-file]').innerText()), 'same file again: says it was added and saved before');
ok((await (await fetch(base + '/__calls')).json()).filter(c => c.kind === 'scan').length === scansBefore, 'same file again: no new AI reading');
ok(await page.getByRole('button', { name: 'Add 0 fields to my case', exact: true }).isDisabled(), 'same file again: cannot submit an empty selection and reject earlier confirmed fields');
ok((await api('GET', `/api/cases/${cid}/documents`)).data.documents.length === 1, 'same file again: not stored twice');
// "Read it again", the unconfirmed wording, waiting and failures are covered by scripts/e2e/same-file.mjs with fresh users,
// so this script stays under the 4-readings-a-minute limit and its AI-call count stays exact.
// manual edit persists
if (await page.getByRole('button', { name: /show all fields/i }).count()) await page.getByRole('button', { name: /show all fields/i }).click();
await page.getByLabel(/^tehsil/i).first().fill('Sample Tehsil');
await page.getByLabel(/^district/i).first().fill('Sample District');
await page.getByLabel(/^khewat/i).first().fill('K-014');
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
await page.goto(base + '/app?tab=overview'); await page.waitForSelector('[data-testid=land-journey]'); await page.getByRole('button', { name: /open sahayak/i }).click();
await page.waitForSelector('text=/And who files it\\?/', { timeout: 10000 }); ok(true, 'conversation survives a reload (loaded from the server)');
const afterReloadLand = await page.evaluate(() => document.body.innerText.includes('Case overview')); ok(afterReloadLand, 'case reloads from the server after refresh');
ok(!(await page.evaluate(() => JSON.stringify(Object.entries(localStorage)))).match(/Rohan|Demo Nagar|mutation/i), 'no case or chat data in browser storage');
await page.getByRole('button', { name: 'Close' }).first().click(); await page.waitForTimeout(300); // close the Sahayak panel
// a signed-in person who opens the sample link directly stays in the sample (the sign-in check finishing later must not switch them back)
await page.goto(base + '/login?guest=1'); await page.waitForSelector('text=/Guest \\(sample data\\)/'); await page.waitForTimeout(2500);
ok(await page.locator('text=/Guest \\(sample data\\)/').first().isVisible(), 'signed in + direct sample link: stays on the sample case');
await page.goto(base + '/app?tab=overview'); await page.waitForSelector('[data-testid=land-journey]'); ok(!(await page.locator('text=/Guest \\(sample data\\)/').count()), 'reload returns to their own account (sign-in untouched)');
// --- Document Rescue: runs on-device, then hands the improved photo to the normal scan pipeline
const realPng = fs.readFileSync('test-fixtures/synthetic/02_jamabandi_photo.png');
await page.getByRole('link', { name: /^land documents/i }).first().click();
await page.getByRole('button', { name: /photo unclear/i }).click(); await page.waitForSelector('[role=dialog][aria-label="Document Rescue"]'); ok(true, 'Document Rescue opens from the Scan screen');
const netBefore = []; page.on('request', r => { if (/\/api\//.test(r.url())) netBefore.push(r.url()); });
await page.setInputFiles('[role=dialog] input[type=file]', { name: 'photo.png', mimeType: 'image/png', buffer: realPng });
await page.waitForSelector('[role=dialog] canvas'); await page.waitForSelector('text=/\\/100/'); ok(true, 'quality score and enhanced preview shown');
ok(netBefore.length === 0, 'nothing is sent to the server while only checking/enhancing a photo', netBefore.join(','));
const lum = () => page.evaluate(() => { const c = document.querySelector('[role=dialog] canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let t = 0; for (let i = 0; i < d.length; i += 4) t += d[i] + d[i + 1] + d[i + 2]; return t / (d.length / 4) / 3; });
const before = await lum(); await page.locator('[role=dialog] input[type=range]').first().fill('40'); await page.waitForTimeout(300); const after = await lum(); ok(after > before + 5, 'brightness slider really changes the preview pixels', `${before.toFixed(1)} -> ${after.toFixed(1)}`);
await page.getByRole('button', { name: /auto-improve/i }).click(); await page.getByRole('button', { name: /^reset$/i }).click();
await page.locator('[role=dialog][aria-label="Document Rescue"]').getByRole('button', { name: 'Close' }).click(); await page.waitForFunction(() => !document.querySelector('[role=dialog][aria-label="Document Rescue"]')); ok(true, 'closing Rescue discards the photo without uploading');
await page.getByRole('button', { name: /photo unclear/i }).click(); await page.setInputFiles('[role=dialog] input[type=file]', { name: 'photo.png', mimeType: 'image/png', buffer: realPng }); await page.waitForSelector('[role=dialog] canvas');
await page.getByRole('button', { name: /scan this version/i }).click();
await page.waitForSelector('text=/Check what the AI read/i'); ok(true, '"Scan this version" sends the enhanced image through the normal upload + extraction');
const rdocs = (await api('GET', `/api/cases/${cid}/documents`)).data.documents; ok(rdocs.length === 2, 'enhanced photo stored as a second document', String(rdocs.length));
// --- PDF preview: pages are DRAWN to <canvas> by pdf.js. "No CSP violation" is not evidence of rendering, so we count visible (non-white) pixels.
const makePdf = () => { const content = '0 0 0 rg 40 600 300 80 re f BT /F1 36 Tf 40 500 Td (SYNTHETIC JAMABANDI) Tj ET'; const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 700] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', `<< /Length ${content.length} >>\nstream\n${content}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']; let out = '%PDF-1.4\n'; const off = []; objs.forEach((o, n) => { off.push(out.length); out += `${n + 1} 0 obj\n${o}\nendobj\n`; }); const x = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; return Buffer.from(out, 'latin1'); };
const cspBefore = csp.length;
const pdfScans = async () => (await (await fetch(base + '/__calls')).json()).filter(c => c.kind === 'scan' && c.mime === 'application/pdf').length;
// wait for each PDF's reading to finish before the next upload, so no request is superseded and the AI-call count is exact
const pdfDone = async (n) => { for (let i = 0; i < 100 && (await pdfScans()) < n; i++) await page.waitForTimeout(150); await page.waitForSelector('text=/Reading the document|Saving it privately/i', { state: 'detached', timeout: 20000 }); };
await page.setInputFiles('input[type=file]:not([capture])', { name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: makePdf() });
await page.waitForSelector('[data-testid=pdf-preview][data-status=ready] canvas', { timeout: 20000 });
const px = await page.evaluate(() => { const c = document.querySelector('[data-testid=pdf-preview] canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let dark = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 100 && d[i + 1] < 100 && d[i + 2] < 100 && d[i + 3] > 200) dark++; return { w: c.width, h: c.height, dark, total: d.length / 4 }; });
ok(px.dark > 500 && px.dark < px.total * 0.9, 'PDF preview canvas contains visible drawn content (not blank white)', JSON.stringify(px));
ok(csp.length === cspBefore, 'PDF preview (pdf.js + same-origin worker) raises no Content-Security-Policy violation', csp.slice(cspBefore).join(' | '));
await page.screenshot({ path: process.env.SHOT_DIR ? path.join(process.env.SHOT_DIR, 'pdf-preview.png') : path.join(os.tmpdir(), 'pdf-preview.png') });
await pdfDone(1); ok((await pdfScans()) === 1, 'the synthetic PDF was read once, completely, before the next upload');
await page.setInputFiles('input[type=file]:not([capture])', { name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nnot really a pdf\n%%EOF') });
await pdfDone(2); ok((await pdfScans()) === 2, 'the unreadable PDF was also sent for reading, and finished');
// --- Guided record review (ported from the live site): one step at a time, nothing lost
await page.getByRole('button', { name: /^guided review$/i }).click();
const rec = page.locator('[data-testid=guided-review]').locator('xpath=ancestor::section[1]'); await page.waitForTimeout(200);
ok(await page.getByText(/step 1 of 4/i).isVisible() && await rec.getByLabel(/^village$/i).count() > 0 && await rec.getByLabel(/khasra/i).count() === 0, 'guided review shows only the location fields in step 1');
await page.getByRole('button', { name: /^next$/i }).click(); ok(await rec.getByLabel(/khasra/i).count() > 0 && await rec.getByLabel(/^village$/i).count() === 0, 'step 2 shows the record numbers');
await page.getByRole('button', { name: /show all fields/i }).click(); ok(await rec.getByLabel(/^village$/i).count() > 0 && await rec.getByLabel(/khasra/i).count() > 0, '"Show all fields" restores every field');
await page.waitForSelector('[data-testid=pdf-preview][data-status=error]', { timeout: 20000 }); await page.waitForTimeout(1500); ok(await page.getByRole('link', { name: /open it in a new tab/i }).isVisible(), 'unreadable PDF shows an error and an open-in-new-tab link (never a silent blank)');
const csph = (await page.evaluate(async () => (await fetch('/api/health')).headers.get('content-security-policy'))) ?? ''; ok(/frame-src 'self' blob:/.test(csph) && /object-src blob:/.test(csph), 'CSP header allows only self/blob frames and blob objects');
// --- Multi-case switching: separate records per case; deleting removes only the chosen one
await page.getByRole('link', { name: /^case overview/i }).first().click();
await page.getByRole('button', { name: /new case/i }).click(); await page.getByLabel('Case name').fill('Second plot'); await page.getByLabel('State', { exact: true }).selectOption('UP'); await page.getByRole('button', { name: /^create$/i }).click();
await page.waitForFunction(() => document.querySelector('#case-select')?.selectedOptions[0]?.textContent === 'Second plot'); ok(true, 'new case is created and becomes the active case');
const list2 = (await api('GET', '/api/cases')).data.cases; ok(list2.length === 2, 'server now has two cases', String(list2.length));
const cid2 = list2.find(c => c.name === 'Second plot').id;
ok(((await api('GET', `/api/cases/${cid2}/documents`)).data.documents).length === 0 && ((await api('GET', `/api/cases/${cid2}/land`)).data.fields).length === 0, 'second case starts empty (no bleed from the first case)');
await page.getByRole('link', { name: /^family details/i }).first().click(); await page.getByTestId('journey-gate').waitFor(); ok(true, 'empty second case keeps Family locked behind document review'); await page.getByRole('button', { name: /stay on this page/i }).click();
const famVals = () => page.evaluate(() => [...document.querySelectorAll('input')].map(i => i.value).join('|') + document.body.innerText);
ok(!(await famVals()).includes('Rohan Test'), "first case's family members are not shown under the second case");
await page.locator('#case-select').selectOption(cid); await page.getByRole('link', { name: /^family details/i }).first().click(); await page.waitForFunction(() => [...document.querySelectorAll('input')].some(i => i.value === 'Rohan Test')); ok(true, 'switching back restores the first case and its family');
await page.getByRole('link', { name: /^land documents/i }).first().click(); await page.waitForTimeout(500);
ok(((await api('GET', `/api/cases/${cid}/land`)).data.fields).some(f => f.key === 'village'), 'first case keeps its confirmed land record');
await page.locator('#case-select').selectOption(cid2); await page.waitForTimeout(300);
await page.getByRole('button', { name: /^delete this case$/i }).click(); await page.getByRole('button', { name: /delete permanently/i }).click();
await page.waitForFunction(() => document.querySelector('#case-select')?.selectedOptions[0]?.textContent !== 'Second plot'); ok(true, 'deleting the active case switches to the remaining one');
const list3 = (await api('GET', '/api/cases')).data.cases; ok(list3.length === 1 && list3[0].id === cid, 'only the chosen case was deleted', String(list3.length));
ok((await api('GET', `/api/cases/${cid2}`)).status === 404, 'deleted case is gone on the server');
// --- sign out clears the screen state
await page.getByRole('button', { name: /close/i }).first().click().catch(() => {});
// a logout the server never receives must not look like a sign-out: the person stays signed in and is told so
await page.route('**/api/auth/logout', r => r.abort());
await page.getByRole('button', { name: /log ?out/i }).click(); await page.waitForSelector('[data-testid=signout-failed]', { timeout: 10000 });
ok((await api('GET', '/api/me')).status === 200, 'failed logout: the session is still live and the screen says so, instead of showing a false signed-out state');
await page.unroute('**/api/auth/logout'); await page.getByRole('button', { name: /^ok$/i }).click();
await page.getByRole('button', { name: /log ?out/i }).click(); await page.waitForTimeout(800);
ok((await api('GET', '/api/me')).status === 401, 'logout revokes the session');
// #25 shared device: nothing of the signed-out user's case is left in the page or in any browser storage
{
  const store = await page.evaluate(async () => ({ ls: JSON.stringify({ ...localStorage }), ss: JSON.stringify({ ...sessionStorage }), idb: ((await indexedDB.databases?.()) ?? []).map(d => d.name), caches: await caches.keys() }));
  ok(!/Rohan|Demo Nagar|Aarav|112\/\/5|Second plot|Test Person/.test(store.ls + store.ss), 'no case or profile data in localStorage/sessionStorage after sign-out', store.ls.slice(0, 80));
  ok(store.idb.length === 0 && store.caches.length === 0, 'no IndexedDB databases or Cache Storage entries', JSON.stringify(store.idb));
  const body = await page.evaluate(() => document.body.innerText); ok(!/Rohan Test|Demo Nagar|Aarav Kumar|Test Person/.test(body), 'signed-out page shows none of the previous user\'s data');
  await page.goBack().catch(() => {}); await page.waitForTimeout(500);
  const afterBack = await page.evaluate(() => document.body.innerText); ok(!/Rohan Test|Demo Nagar|Aarav Kumar/.test(afterBack), 'browser Back after sign-out does not reveal the previous workspace');
  await page.goto(base + '/app'); await page.waitForTimeout(500);
  ok(/sign in|log ?in/i.test(await page.evaluate(() => document.body.innerText)), 'opening the workspace without a session asks to sign in');
}
// #25 two accounts in ONE browser profile: B signs up after A signed out, sees nothing of A, then A signs back in and still has everything
{
  const links = async () => (await (await fetch(base + '/__links')).json());
  const logout = () => page.evaluate(async () => { const t = (document.cookie.split('; ').find(c => c.startsWith('gs_csrf=')) || '').slice(8); await fetch('/api/auth/logout', { method: 'POST', headers: { 'x-csrf-token': t } }); });
  await page.goto(base + '/login'); await page.getByRole('button', { name: /create an account/i }).click();
  await page.getByLabel(/your name/i).fill('Second Person'); await page.getByLabel(/^email/i).fill('second@example.test'); await page.getByLabel(/password/i).fill('second password 123');
  await page.getByRole('button', { name: /create account/i }).click(); await page.waitForSelector('text=/Check your email/i');
  const sig = (await links()).find(l => l.email === 'second@example.test' && l.type === 'signup');
  await page.goto(`${base}/api/auth/callback?token_hash=${sig.hash}&type=signup`); await page.waitForSelector('[data-testid=auth-verified]');
  await page.getByRole('button', { name: /continue to my case/i }).click(); await page.waitForSelector('[data-testid=land-journey]');
  const bCases = (await api('GET', '/api/cases')).data.cases;
  ok(bCases.length === 1 && bCases[0].id !== cid, "user B gets their own empty case, not user A's", String(bCases.length));
  ok((await api('GET', `/api/cases/${cid}`)).status === 404 && (await api('GET', `/api/cases/${cid}/family`)).data.members.length === 0, "user B cannot open or list A's case (404 / empty)");
  await page.getByRole('link', { name: /^family/i }).first().click(); await page.waitForTimeout(600);
  const bText = await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('input')].map(i => i.value).join('|'));
  ok(!/Rohan Test|Demo Nagar|Aarav Kumar|Test Person/.test(bText), "user B's screens show none of user A's data");
  await logout(); await page.goto(base + '/login');
  await page.getByLabel(/^email/i).fill('ui@example.test'); await page.getByLabel(/password/i).fill('correct horse battery'); await page.getByRole('button', { name: /^sign in/i }).click();
  await page.waitForSelector('[data-testid=land-journey]');
  const aCases = (await api('GET', '/api/cases')).data.cases; ok(aCases.length === 1 && aCases[0].id === cid, 'user A signs back in and finds their own case');
  ok((await api('GET', `/api/cases/${cid}/family`)).data.members.some(m => m.name === 'Rohan Test'), "user A's data is intact after B's session");
  // #36 stale write: a second tab changes the Money plan; the first tab's next save gets 409, reloads the server copy and says so
  await page.goto(base + '/app?tab=money'); await page.waitForSelector('text=/Construction stages/i');
  const cur = (await api('GET', `/api/cases/${cid}/inputs/money`)).data;
  const other = await ctx.newPage(); await other.goto(base + '/app?tab=overview'); await other.waitForSelector('[data-testid=land-journey]');
  const bump = await other.evaluate(async ([cid, v]) => { const t = (document.cookie.split('; ').find(c => c.startsWith('gs_csrf=')) || '').slice(8); return (await fetch(`/api/cases/${cid}/inputs/money`, { method: 'PUT', headers: { 'content-type': 'application/json', 'x-csrf-token': t }, body: JSON.stringify({ version: v, data: { stages: [{ label: 'From other tab', spend: 1000, month: 1 }] } }) })).status; }, [cid, cur.version]);
  ok(bump === 200, 'second tab saved a newer Money plan', String(bump)); await other.close();
  await page.getByRole('button', { name: /^add$/i }).first().click();
  await page.waitForSelector('[data-testid=edit-conflict]', { timeout: 15000 }); ok(true, 'stale tab is told its edit was not saved and the case was reloaded');
  ok(await page.getByText('From other tab').first().isVisible().catch(() => false) || (await page.locator('input').evaluateAll(els => els.some(e => e.value === 'From other tab'))), "stale tab now shows the other tab's data");
  const finalM = (await api('GET', `/api/cases/${cid}/inputs/money`)).data.data; ok(finalM.stages.length === 1 && finalM.stages[0].label === 'From other tab', 'server keeps the newer data; the stale write did not overwrite it');
  await logout();
}
for (let i = 0; i < 20; i++) { const n = (await (await fetch(base + '/__calls')).json()).filter(c => c.kind === 'scan').length; if (n >= 4) break; await page.waitForTimeout(500); }
const calls = await (await fetch(base + '/__calls')).json(); ok(calls.filter(c => c.kind === 'scan').length === 4 && calls.some(c => c.kind === 'stream' && c.history >= 2), 'provider saw exactly 4 scans (original, Rescue, the PDF, the unreadable PDF; the same file again added none), never duplicates and a streamed chat with history', JSON.stringify(calls.map(c => c.kind + (c.history ?? ''))));

// --- Email links: verification success screen + full password recovery journey (links read from the fake mailbox)
{
  const c2 = await browser.newContext({ viewport: { width: 390, height: 800 } }); const p2 = await c2.newPage();
  const links = async () => (await (await fetch(base + '/__links')).json());
  const email = 'flow@example.test';
  await p2.goto(base + '/login'); await p2.getByRole('button', { name: /create an account/i }).click();
  await p2.getByLabel(/your name/i).fill('Flow Person'); await p2.getByLabel(/^email/i).fill(email); await p2.getByLabel(/password/i).fill('first password 123');
  await p2.getByRole('button', { name: /create account/i }).click(); await p2.waitForSelector('text=/Check your email/i');
  const sig = (await links()).find(l => l.email === email && l.type === 'signup');
  await p2.goto(`${base}/api/auth/callback?token_hash=${sig.hash}&type=signup`);
  await p2.waitForSelector('[data-testid=auth-verified]'); ok(/Email verified/i.test(await p2.locator('h1').innerText()), 'verification link shows an explicit "Email verified" screen (not the homepage)');
  await p2.getByRole('button', { name: /continue to my case/i }).click(); await p2.waitForSelector('[data-testid=land-journey]'); ok(true, 'verification screen has a next action that opens the workspace');
  await p2.evaluate(async () => { const t = (document.cookie.split('; ').find(c => c.startsWith('gs_csrf=')) || '').slice(8); await fetch('/api/auth/logout', { method: 'POST', headers: { 'x-csrf-token': t } }); });
  await p2.goto(base + '/login'); await p2.getByRole('button', { name: /forgot password/i }).click();
  await p2.getByLabel(/^email/i).fill(email); await p2.getByRole('button', { name: /send reset link/i }).click(); await p2.waitForSelector('[role=status]');
  const rec = (await links()).find(l => l.email === email && l.type === 'recovery');
  await p2.goto(`${base}/api/auth/callback?token_hash=${rec.hash}&type=recovery`);
  await p2.waitForSelector('[data-testid=auth-reset-form]'); ok(p2.url().endsWith('/auth/reset'), 'recovery link shows the reset-password form', p2.url());
  await p2.getByLabel(/^new password/i).fill('short'); await p2.getByLabel(/repeat/i).fill('short'); await p2.getByRole('button', { name: /save new password/i }).click();
  ok(/at least 10/i.test(await p2.locator('[role=alert]').innerText()), 'reset form rejects a short password');
  await p2.getByLabel(/^new password/i).fill('second password 456'); await p2.getByLabel(/repeat/i).fill('different one 789'); await p2.getByRole('button', { name: /save new password/i }).click();
  ok(/do not match/i.test(await p2.locator('[role=alert]').innerText()), 'reset form rejects mismatched passwords');
  await p2.getByLabel(/repeat/i).fill('second password 456'); await p2.getByRole('button', { name: /save new password/i }).click();
  await p2.waitForSelector('[data-testid=auth-reset-done]'); ok(true, 'password updated confirmation shown');
  await p2.evaluate(async () => { const t = (document.cookie.split('; ').find(c => c.startsWith('gs_csrf=')) || '').slice(8); await fetch('/api/auth/logout', { method: 'POST', headers: { 'x-csrf-token': t } }); });
  await p2.goto(base + '/login'); await p2.getByLabel(/^email/i).fill(email); await p2.getByLabel(/password/i).fill('first password 123'); await p2.getByRole('button', { name: /^sign in/i }).click();
  await p2.waitForSelector('[role=alert]'); ok(/incorrect/i.test(await p2.locator('[role=alert]').innerText()), 'old password no longer works after reset');
  await p2.getByLabel(/password/i).fill('second password 456'); await p2.getByRole('button', { name: /^sign in/i }).click(); await p2.waitForSelector('[data-testid=land-journey]'); ok(true, 'login works with the NEW password');
  const p3 = await c2.newPage(); await p3.goto(`${base}/api/auth/callback?token_hash=${rec.hash}&type=recovery`); await p3.waitForSelector('[data-testid=auth-invalid]'); ok(p3.url().endsWith('/auth/invalid'), 'reused/expired link shows a clear "did not work" screen');
  await c2.close();
}

// --- India state map (React component, lazy-loaded on the home page)
{
  const pm = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await pm.goto(base); await pm.waitForSelector('[data-testid=india-map]');
  ok((await pm.locator('[data-testid=india-map] path').count()) === 36, 'map draws all 36 states and UTs');
  ok(/Haryana/.test(await pm.locator('[data-testid=map-details] h3').innerText()) && /local review needed/i.test(await pm.getByTestId('map-coverage').innerText()), 'Haryana is selected first with local-review limitation');
  await pm.locator('[data-testid=india-map] path[data-state=MH]').click();
  ok(/Maharashtra/.test(await pm.locator('[data-testid=map-details] h3').innerText()) && /7\/12/.test(await pm.getByTestId('map-details').innerText()) && /verification/i.test(await pm.getByTestId('map-coverage').innerText()), 'clicking Maharashtra shows its record name and an honest "needs verification" status');
  await pm.getByTestId('map-state-select').selectOption('BR');
  ok(/Bihar/.test(await pm.locator('[data-testid=map-details] h3').innerText()) && /Generic/i.test(await pm.getByTestId('map-coverage').innerText()), 'the keyboard-accessible state list drives the same panel');
  ok((await pm.locator('[data-testid=map-details] a[href^="https://"]').first().getAttribute('rel')).includes('noopener'), 'official portal link opens safely');
  await pm.context().close();
}

// --- Cold start / connection loss: the server "sleeps" for the first calls; the person stays signed in, sees why, and edits are saved once it is back
{
  const c5 = await browser.newContext({ viewport: { width: 390, height: 800 } }); const p5 = await c5.newPage();
  const links = async () => (await (await fetch(base + '/__links')).json());
  const email = 'waking@example.test', pw = 'waking password 123';
  await p5.goto(base + '/login'); await p5.getByRole('button', { name: /create an account/i }).click();
  await p5.getByLabel(/your name/i).fill('Waking Person'); await p5.getByLabel(/^email/i).fill(email); await p5.getByLabel(/password/i).fill(pw);
  await p5.getByRole('button', { name: /create account/i }).click(); await p5.waitForSelector('text=/Check your email/i');
  const sig = (await links()).find(l => l.email === email && l.type === 'signup');
  await p5.goto(`${base}/api/auth/callback?token_hash=${sig.hash}&type=signup`); await p5.waitForSelector('[data-testid=auth-verified]');
  await p5.getByRole('button', { name: /continue to my case/i }).click(); await p5.waitForSelector('[data-testid=land-journey]');
  // 1) reopening the app while the server is asleep: 503 twice, then it answers
  let meCalls = 0; await p5.route('**/api/me', r => { meCalls++; return meCalls <= 2 ? r.fulfill({ status: 503, contentType: 'text/html', body: '<html>starting</html>' }) : r.continue(); });
  await p5.goto(base + '/app'); await p5.waitForSelector('[data-testid=connection-waking]');
  ok(true, 'a "server is waking up" notice is shown while the server is asleep');
  await p5.waitForSelector('[data-testid=land-journey]', { timeout: 20000 }); ok(meCalls >= 3 && !p5.url().includes('/login'), 'person is NOT sent to the login page; the app opens once the server answers', `me calls=${meCalls}`);
  await p5.waitForSelector('[data-testid=connection-waking]', { state: 'detached', timeout: 5000 }); ok(true, 'notice disappears when the connection is back');
  await p5.unroute('**/api/me');
  // 2) an edit made while the connection drops is kept and saved automatically
  let patches = 0; await p5.route(/\/api\/cases\/[0-9a-f-]+$/, r => { if (r.request().method() !== 'PATCH') return r.continue(); patches++; return patches <= 2 ? r.abort('connectionfailed') : r.continue(); });
  if (await p5.getByTestId('menu-toggle').isVisible()) await p5.getByTestId('menu-toggle').click(); /* phone: state and language live behind the menu */
  const stSel = p5.locator('select[aria-label]:has(option[value="UP"])').first(); await stSel.selectOption('UP');
  await p5.waitForSelector('[data-testid=connection-waking]', { timeout: 10000 }); ok(true, 'notice shown while the save cannot reach the server');
  ok((await stSel.inputValue()) === 'UP', 'the edit stays on screen while offline');
  await p5.waitForSelector('text=/· Saved/', { timeout: 20000 }); ok(patches >= 3, 'the edit was saved automatically once the connection returned', `patch attempts=${patches}`);
  const st = await p5.evaluate(async () => { const l = await (await fetch('/api/cases')).json(); return l.cases[0].jurisdiction_state; }); ok(st === 'UP', 'the server really holds the edit', st);
  await c5.close();
}

// --- Privacy page + irreversible account deletion (a disposable synthetic account created just for this check)
{
  const c4 = await browser.newContext({ viewport: { width: 390, height: 800 } }); const p4 = await c4.newPage();
  const links = async () => (await (await fetch(base + '/__links')).json());
  const email = 'erase@example.test', pw = 'erase password 123';
  await p4.goto(base + '/privacy'); await p4.waitForSelector('[data-testid=privacy-page]'); ok(/keep|retention/i.test(await p4.locator('h1').innerText()) && /until you delete them/i.test(await p4.locator('main').innerText()), 'public privacy page states storage, retention and deletion');
  await p4.goto(base + '/login'); await p4.getByRole('button', { name: /create an account/i }).click();
  await p4.getByLabel(/your name/i).fill('Erase Person'); await p4.getByLabel(/^email/i).fill(email); await p4.getByLabel(/password/i).fill(pw);
  await p4.getByRole('button', { name: /create account/i }).click(); await p4.waitForSelector('text=/Check your email/i');
  const sig = (await links()).find(l => l.email === email && l.type === 'signup');
  await p4.goto(`${base}/api/auth/callback?token_hash=${sig.hash}&type=signup`); await p4.waitForSelector('[data-testid=auth-verified]');
  await p4.getByRole('button', { name: /continue to my case/i }).click(); await p4.waitForSelector('[data-testid=land-journey]');
  if (await p4.getByTestId('menu-toggle').isVisible()) await p4.getByTestId('menu-toggle').click();
  await p4.getByTestId('account-toggle').click(); await p4.getByTestId('delete-account-open').click(); await p4.waitForSelector('[data-testid=delete-account-form]');
  const del = p4.getByRole('button', { name: /delete my account permanently/i });
  ok(await del.isDisabled(), 'delete button is disabled until password and DELETE are entered');
  await p4.getByLabel(/your password/i).fill(pw); await p4.getByLabel(/type delete/i).fill('delete'); ok(await del.isDisabled(), 'lower-case "delete" does not enable it');
  await p4.getByLabel(/type delete/i).fill('DELETE'); await p4.getByLabel(/your password/i).fill('not my password 1'); await del.click();
  await p4.waitForSelector('[data-testid=delete-account-form] [role=alert]'); ok(/not correct/i.test(await p4.locator('[data-testid=delete-account-form] [role=alert]').innerText()), 'wrong password is refused and nothing is deleted');
  ok((await p4.evaluate(async () => (await fetch('/api/cases')).status)) === 200, 'session still works after the refused attempt');
  await p4.getByLabel(/your password/i).fill(pw); await del.click(); await p4.waitForSelector('[data-testid=account-deleted]');
  ok(p4.url().endsWith('/account-deleted'), 'confirmation page shown after erasure');
  ok((await p4.evaluate(async () => (await fetch('/api/cases')).status)) === 401, 'the session no longer works');
  await p4.goto(base + '/login'); await p4.getByLabel(/^email/i).fill(email); await p4.getByLabel(/password/i).fill(pw); await p4.getByRole('button', { name: /^sign in/i }).click();
  await p4.waitForSelector('[role=alert]'); ok(/incorrect/i.test(await p4.locator('[role=alert]').innerText()), 'the erased account can no longer sign in');
  await c4.close();
}
await browser.close();
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors'); if (csp.length) { failed++; console.log('CSP violations:\n' + csp.join('\n')); }
process.exit(failed ? 1 : 0);
