export function levenshtein(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  if (s === t) return 0;
  const dp = Array.from({ length: t.length + 1 }, (_, i) => i);
  for (let i = 1; i <= s.length; i++) {
    let prev = dp[0]!;
    dp[0] = i;
    for (let j = 1; j <= t.length; j++) {
      const tmp = dp[j]!;
      dp[j] = Math.min(dp[j]! + 1, dp[j - 1]! + 1, prev + (s[i - 1] === t[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[t.length]!;
}

/** 0..1 similarity after normalising spaces, dots and case. */
export function nameSimilarity(a: string, b: string): number {
  const norm = (x: string) => x.toLowerCase().replace(/[.\-_,]/g, " ").replace(/\s+/g, " ").trim();
  const s = norm(a);
  const t = norm(b);
  if (!s || !t) return 0;
  const longest = Math.max(s.length, t.length);
  return 1 - levenshtein(s, t) / longest;
}

/** Split "Aarav Kumar — 1/2; Meera Kumar — 1/2" into names. */
export function splitOwners(raw: string): string[] {
  return raw
    .split(/[;,\n]|\band\b|&/i)
    .map((p) => p.replace(/[—–-]\s*\d+\s*\/\s*\d+.*$/, "").replace(/\(.*?\)/g, "").trim())
    .filter(Boolean);
}

export function parseNumber(raw: string): number | null {
  const m = raw.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

export function formatINR(n: number): string {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}