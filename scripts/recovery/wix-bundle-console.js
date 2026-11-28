// Run in the browser DevTools Console while on the LIVE Wix site page. Read-only: it only downloads files the site already serves publicly.
(async () => {
  const base = location.origin + '/';
  const html = await (await fetch(base, { cache: 'no-store' })).text();
  const refs = new Set(['index.html']);
  for (const m of html.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css))(\?[^"']*)?["']/g)) if (!/^https?:|^\/\//.test(m[1])) refs.add(m[1].replace(/^\//, '') + (m[2] || ''));
  const out = { site: location.origin, capturedAt: new Date().toISOString(), files: {} };
  const hex = async (buf) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('');
  for (const p of refs) {
    const r = await fetch(p === 'index.html' ? base : base + p, { cache: 'no-store' });
    if (!r.ok) { out.files[p] = { status: r.status }; console.log('skip', p, r.status); continue; }
    const buf = await r.arrayBuffer();
    out.files[p] = { status: 200, bytes: buf.byteLength, sha256: await hex(buf), text: new TextDecoder().decode(buf) };
    console.log(p, buf.byteLength, out.files[p].sha256.slice(0, 12));
  }
  const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'gram-saathi-wix-live-bundle.json' });
  document.body.appendChild(a); a.click(); a.remove();
  console.log('Done. File name: gram-saathi-wix-live-bundle.json — check your browser downloads (Ctrl/Cmd+J).');
})();
