// Same-file browser checks against scripts/e2e/fake-server.mts (fake auth, fake AI, synthetic bytes only).
// Run the server first (node --import tsx scripts/e2e/fake-server.mts), then: node scripts/e2e/same-file.mjs
// Covers: re-upload while the first reading is still running (second tab), the waiting screen running out with a
// "Try again" action, a failed "Read it again" keeping the earlier reading, and repeat clicks starting one reading only.
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright'); // dev-only tool
const base = process.env.BASE ?? 'http://localhost:3100';
let failed = 0; const ok = (c, n, x = '') => { if (!c) failed++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  — ' + x : ''}`); };
const png = (tag) => ({ name: `${tag}.png`, mimeType: 'image/png', buffer: Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from(`synthetic same-file ${tag}`)]) });
const scans = async () => (await (await fetch(base + '/__calls')).json()).filter(c => c.kind === 'scan').length;
const ctlGet = (p) => fetch(base + p).then(r => r.json());
const browser = await chromium.launch();

async function newUser(email) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('gram-saathi-lang', 'en'); localStorage.setItem('gram-saathi-guide', 'off'); } catch {} });
  const page = await ctx.newPage();
  await page.goto(base); await page.getByRole('link', { name: /login/i }).first().click();
  await page.getByRole('button', { name: /create an account/i }).click();
  await page.getByLabel(/your name/i).fill('Synthetic Tester'); await page.getByLabel(/^email/i).fill(email); await page.getByLabel(/password/i).fill('correct horse battery');
  await page.getByRole('button', { name: /create account/i }).click(); await page.waitForSelector('text=/Check your email/i');
  await page.getByRole('button', { name: /go to sign in/i }).click();
  await page.getByLabel(/^email/i).fill(email); await page.getByLabel(/password/i).fill('correct horse battery'); await page.getByRole('button', { name: /^sign in/i }).click();
  await page.waitForSelector('[data-testid=land-journey]');
  await page.getByRole('link', { name: /^land documents/i }).first().click();
  await page.getByRole('button', { name: /i agree/i }).click(); await page.waitForFunction(() => !document.body.innerText.includes('Before you use the AI'));
  const api = (m, u) => page.evaluate(async ([m, u]) => { const t = (document.cookie.split('; ').find(c => c.startsWith('gs_csrf=')) || '').slice(8); const r = await fetch(u, { method: m, headers: { 'x-csrf-token': decodeURIComponent(t) } }); return { status: r.status, data: await r.json().catch(() => null) }; }, [m, u]);
  return { ctx, page, api };
}
async function scanTab(ctx) { const p = await ctx.newPage(); await p.goto(base + '/app?tab=scan'); await p.waitForSelector('input[type=file]:not([capture])', { state: 'attached' }); return p; }
const upload = (page, file) => page.setInputFiles('input[type=file]:not([capture])', file);
const until = async (fn, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await new Promise(r => setTimeout(r, 150)); } return false; };

// ---- 1) Re-upload while the first reading is still running ---------------------------------------------------------
const u1 = await newUser('same-file-1@example.test');
const tabA = u1.page, tabB = await scanTab(u1.ctx);
await ctlGet('/__scan-hold');
let s0 = await scans();
await upload(tabA, png('first'));
ok(await until(async () => (await scans()) === s0 + 1), 'tab A: the first reading has started (held by the fake AI)');
await upload(tabB, png('first'));
await tabB.waitForSelector('text=/Reading the document/i');
await new Promise(r => setTimeout(r, 3000));
ok((await scans()) === s0 + 1, 'tab B: same file while it is being read → waits, starts no second AI reading');
ok(!(await tabB.locator('[data-testid=scan-same-file]').count()), 'tab B: no result shown before the reading exists');
await ctlGet('/__scan-release');
await tabA.waitForSelector('text=/Check what the AI read/i');
await tabB.waitForSelector('[data-testid=scan-same-file]', { timeout: 15000 });
const bText = await tabB.locator('[data-testid=scan-same-file]').innerText();
ok(/same file before/i.test(bText) && /check it before saving/i.test(bText) && !/checked and saved/i.test(bText), 'tab B: shows the finished reading as "added before, please check" (not saved yet)', bText.replace(/\s+/g, ' ').slice(0, 120));
ok(await tabB.getByText('Demo Nagar').first().isVisible(), 'tab B: the reading itself is shown');
ok((await scans()) === s0 + 1, 'exactly one AI reading for both tabs');
const docs1 = (await u1.api('GET', '/api/cases')).data.cases[0].id;
ok(((await u1.api('GET', `/api/cases/${docs1}/documents`)).data.documents.length) === 1, 'one stored document');

// ---- 2) The waiting screen runs out, with a clear "Try again" ------------------------------------------------------
await ctlGet('/__scan-hold');
s0 = await scans();
await upload(tabA, png('second'));
ok(await until(async () => (await scans()) === s0 + 1), 'tab A: a second file is being read (held)');
await tabB.clock.install(); // fast-forward this tab's timers instead of waiting ~90 seconds
await upload(tabB, png('second'));
await tabB.waitForSelector('text=/Reading the document/i');
let shown = false;
for (let i = 0; i < 80 && !shown; i++) { await tabB.clock.fastForward(2100); await tabB.waitForTimeout(120); shown = (await tabB.locator('[data-testid=scan-retry-wait]').count()) > 0; }
ok(shown, 'tab B: after the waiting time, a "Try again" button appears');
ok(/still being read/i.test(await tabB.locator('text=/still being read/i').first().innerText().catch(() => '')), 'tab B: the message says the file is still being read');
ok((await scans()) === s0 + 1, 'waiting and timing out started no AI reading');
await ctlGet('/__scan-release');
await tabA.waitForSelector('text=/second\\.png/');
await tabB.locator('[data-testid=scan-retry-wait]').click();
await tabB.waitForSelector('[data-testid=scan-same-file]', { timeout: 15000 });
ok(/same file before/i.test(await tabB.locator('[data-testid=scan-same-file]').innerText()), '"Try again" shows the finished reading');
ok((await scans()) === s0 + 1, '"Try again" started no new AI reading (no new upload either)');
ok(((await u1.api('GET', `/api/cases/${docs1}/documents`)).data.documents.length) === 2, 'still one document per file');

// ---- 3) A failed "Read it again" keeps the earlier reading; repeat clicks start one reading -------------------------
const u2 = await newUser('same-file-2@example.test'); const pg2 = u2.page;
s0 = await scans();
await upload(pg2, png('third'));
await pg2.waitForSelector('text=/Check what the AI read/i');
const cid2 = (await u2.api('GET', '/api/cases')).data.cases[0].id;
const doc2 = (await u2.api('GET', `/api/cases/${cid2}/documents`)).data.documents[0].id;
const firstReading = (await u2.api('GET', `/api/cases/${cid2}/documents/${doc2}/extraction?completed=1`)).data.id;
await upload(pg2, png('third'));
await pg2.waitForSelector('[data-testid=scan-same-file]');
await ctlGet('/__scan-fail-next');
await pg2.getByRole('button', { name: /read it again with ai/i }).click();
await pg2.waitForSelector('text=/new reading did not work/i');
ok(/earlier reading is still shown/i.test(await pg2.locator('text=/new reading did not work/i').innerText()), 'failed re-read: says the new attempt failed and the earlier reading is still shown');
ok(await pg2.locator('[data-testid=scan-same-file]').isVisible() && await pg2.getByText('Demo Nagar').first().isVisible(), 'failed re-read: the earlier reading stays on screen');
const after = (await u2.api('GET', `/api/cases/${cid2}/documents`)).data.documents[0];
ok(after.status === 'extracted', 'failed re-read: the document is not marked failed', after.status);
ok((await u2.api('GET', `/api/cases/${cid2}/documents/${doc2}/extraction?completed=1`)).data.id === firstReading, 'failed re-read: the earlier reading is still the latest good one on the server');
ok((await scans()) === s0 + 2, 'one first reading + one failed attempt');
// rapid repeat clicks on "Read it again" start ONE reading
await ctlGet('/__scan-hold');
const before = await scans();
const btn = pg2.getByRole('button', { name: /read it again with ai/i });
await btn.click(); await btn.click({ force: true }).catch(() => {}); await btn.click({ force: true }).catch(() => {});
ok(await until(async () => (await scans()) === before + 1), 'repeat clicks: the reading started');
await new Promise(r => setTimeout(r, 1500));
ok((await scans()) === before + 1, 'repeat clicks: exactly one new AI reading', String((await scans()) - before));
await ctlGet('/__scan-release');
await pg2.waitForFunction(() => !document.querySelector('[data-testid=scan-same-file]') && /Check what the AI read/i.test(document.body.innerText));
ok(true, 'the new reading is shown once it finishes');

await browser.close();
console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED');
process.exit(failed ? 1 : 0);
