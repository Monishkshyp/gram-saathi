#!/usr/bin/env node
// Wakes the hosted app and proves it is ready, for demo day. No dependencies, no secrets, free (plain GET requests).
//   npm run warm -- https://gram-saathi-staging.onrender.com            wake it and wait until healthy
//   npm run warm -- <url> --keep 90                                      then keep it awake for 90 minutes (a ping every 9 min)
// Render's free plan stops an idle service after 15 minutes and takes about a minute to start it again, so warm it
// 10 minutes before you present, and use --keep through the whole session. Run it on your own computer; it only works while it runs.
const args = process.argv.slice(2);
const url = (args.find(a => /^https?:\/\//.test(a)) ?? process.env.WARM_URL ?? '').replace(/\/+$/, '');
const num = (flag, d) => { const i = args.indexOf(flag); return i >= 0 ? Number(args[i + 1]) : d; };
const maxWaitSec = num('--wait', 240), keepMin = num('--keep', 0);
if (!url) { console.error('usage: npm run warm -- <https://app-url> [--wait 240] [--keep minutes]'); process.exit(2); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const get = async (path, ms = 20000) => { const t = Date.now(); try { const r = await fetch(url + path, { signal: AbortSignal.timeout(ms), redirect: 'manual' }); return { status: r.status, type: r.headers.get('content-type') ?? '', body: await r.text(), ms: Date.now() - t }; } catch (e) { return { status: 0, type: '', body: String(e.message ?? e), ms: Date.now() - t }; } };
const healthy = r => r.status === 200 && /json/.test(r.type) && /"ok"\s*:\s*true|"status"\s*:\s*"ok"/.test(r.body);

const t0 = Date.now(); let n = 0, h;
console.log(`Waking ${url} (waiting up to ${maxWaitSec}s)…`);
for (;;) {
  n++; h = await get('/api/health');
  const el = Math.round((Date.now() - t0) / 1000);
  if (healthy(h)) { console.log(`✔ healthy after ${el}s (${n} attempt${n > 1 ? 's' : ''}; last answer ${h.ms} ms)`); break; }
  console.log(`  …${el}s: ${h.status || 'no answer'} ${h.status === 200 && !/json/.test(h.type) ? '(host loading page)' : ''}`);
  if (el > maxWaitSec) { console.error(`✘ not healthy after ${maxWaitSec}s. Check the Render dashboard (deploy status, logs) before presenting.`); process.exit(1); }
  await sleep(4000);
}
const checks = [
  ['home page served', await get('/'), r => r.status === 200 && /text\/html/.test(r.type)],
  ['login screen route served', await get('/login'), r => r.status === 200 && /text\/html/.test(r.type)],
  ['privacy page route served', await get('/privacy'), r => r.status === 200 && /text\/html/.test(r.type)],
  ['API refuses anonymous access (auth is on)', await get('/api/cases'), r => r.status === 401],
  ['responds quickly now (< 2 s)', await get('/api/health'), r => r.status === 200 && r.ms < 2000],
];
let bad = 0; for (const [name, r, pass] of checks) { const ok = pass(r); if (!ok) bad++; console.log(`${ok ? '✔' : '✘'} ${name}  (${r.status}, ${r.ms} ms)`); }
if (bad) { console.error(`${bad} check(s) failed.`); process.exit(1); }
console.log('Ready. Remember: sign in once yourself and open the demo case so the first audience request is not the first request.');
if (keepMin > 0) {
  console.log(`Keeping it awake for ${keepMin} min (Ctrl+C to stop).`);
  const end = Date.now() + keepMin * 60_000;
  while (Date.now() < end) { await sleep(9 * 60_000); const r = await get('/api/health'); console.log(`${new Date().toLocaleTimeString()} ping ${r.status} ${r.ms} ms`); if (!healthy(r)) console.error('  ! unhealthy answer: open the Render dashboard'); }
}
