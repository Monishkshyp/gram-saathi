# Live Wix site manifest — captured 2026-11-28 (via built-in browser, byte-exact SHA-256 of served bytes)

Site: https://headless-metnbysstms-smanglabe26-140b.wix-site-host.com/  (Wix site id 25979275-f631-4a41-82ab-8d4a8a46ae0f)
Status: **12 of 13 files saved here and re-verified byte-for-byte against the recorded SHA-256 (2026-11-29, captured by scripts/recovery/wix-bundle-console.js). NOT yet saved: `assets/index-BfIyBlEu.js` (main app bundle) — it is not referenced by a script tag in the served index.html, so it was not captured. GS-001 stays open until it is.** Query-string version stamps are not part of the saved file names.

| Path (served) | Bytes | SHA-256 |
|---|---:|---|
| index.html | 2239 | 71d47da81b6a96cbd7d91d509105360cb1ceed9a3bfa950f4ec3a5265bae2036 |
| assets/index-CRxAVt7v.css | 102479 | 2485aa2e5c0cccbaa46c17f81abb599c3ec4a4e43194caa18433571708af0d4e |
| sahayak-widget.css (?v=20261121-1) | 4157 | 731875d3d4a9050e6c3cdcd5e1ef905f47dc5173c3e5f8cd64f3a8a51b466ab3 |
| document-rescue.css (?v=20261121-1) | 10202 | daca7ea809e9775ef475172c6179609b7c5264cf2a4c614dd8f929e320285b83 |
| homepage-refresh.css (?v=20261121-4) | 26128 | e8d89aca20281aa095d7b695e523e0dbac80bbd316320ce1f18deae3400c39ef |
| india-network.css (?v=20261121-5) | 11805 | 9a703a6122c8aad0fd8beabbada5d51cdc5ddc76a36abc0cd8c0efbea17fd1ae |
| guided-record.css (?v=20261121-1) | 8855 | 0f695fdf2a6fcf3c6ea77414dd1f42ae848e04bc1124bf9be2445169bae09ba4 |
| persistence.js (?v=20261115-9) | 26924 | 7309b0f48b98a6fb44b633e2a2a8f7821cb87b31162eb9d3ca83828588c1474e |
| document-rescue.js (?v=20261121-2) | 36537 | 56aebc32f24eb8212bdbd6dcc9f32b032a24deea40f8b12a8359275eddcfa035 |
| homepage-refresh.js (?v=20261121-4) | 4288 | 63fe09bfa52ffe611d12a864eb5cde5d301d655498418258f58447747dc29365 |
| india-network.js (?v=20261121-4) | 76280 | 51eccf7277eaef536d7aec7f5e8a080b79faa42e19eb3f57755348b9d539b45a |
| guided-record.js (?v=20261121-4) | 14073 | 6adf1a89fe9476c10b51e2036c530140ba059d5a888e2126b7cb2bf3dd2d3896 |
| sahayak-widget.js | — | 404 (not deployed; only the CSS exists) |
| assets/index-BfIyBlEu.js (main bundle) | 633257 | 749fee31a27ad4f90856d11d30ec645e38e4d7a7d9e968362e89bc1656e12225 — captured by MK from the live site 2026-11-29; size+hash verified independently here (matches the audit). Loaded at runtime by persistence.js. |

External runtime dependencies in index.html: Google Fonts, `manage.wix.com/.../site-script.js`, `cdn.jsdelivr.net/npm/@supabase/supabase-js@2.105.0/dist/umd/supabase.min.js` (version pinned, no SRI hash).
Note: `?v=` cache-busting suffixes are the deployed version stamps; the repo has none of these files (checked all branches).

Source correspondence (heuristic, 2026-11-29): of 488 human-readable string literals in the live main bundle, 317 (65%) occur in the recovered source branch `lovable-wix-static-export`; the rest are library internals and copy added by the overlays (e.g. PMAY-U guideline text). So the recovered source is the same application lineage but is NOT proven byte-for-byte reproducible; the live bundle also contains features folded in from overlay scripts (GS-242). A reproducible build of the old bundle is not required for the rebuild and is not claimed.
