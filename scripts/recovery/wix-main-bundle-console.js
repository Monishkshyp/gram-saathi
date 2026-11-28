// Run in the browser DevTools Console while on the LIVE Wix site page. Read-only: downloads the one public file persistence.js loads at runtime.
// It saves the file byte-for-byte as index-BfIyBlEu.js and prints its size and SHA-256.
// Expected (from the audit): 633257 bytes, sha256 749fee31a27ad4f90856d11d30ec645e38e4d7a7d9e968362e89bc1656e12225
(async () => {
  const path = '/assets/index-BfIyBlEu.js';
  const r = await fetch(location.origin + path, { cache: 'no-store' });
  if (!r.ok) { console.log('FAILED', r.status, '- make sure you are on the live site page, not the Wix editor.'); return; }
  const buf = await r.arrayBuffer();
  const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('');
  console.log('bytes:', buf.byteLength, '\nsha256:', hex);
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([buf], { type: 'application/javascript' })), download: 'index-BfIyBlEu.js' });
  document.body.appendChild(a); a.click(); a.remove();
  console.log('Saved as index-BfIyBlEu.js in your Downloads folder. Move it into GramSaathi/ (same folder as before) and tell me.');
})();
