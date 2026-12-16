#!/usr/bin/env node
// Fails if the repository contains things that must never be committed: secrets, env files, dumps, user documents.
// Usage: node scripts/check-repository.mjs [--staged] [--root <dir>]   (default: all tracked + untracked-not-ignored files)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const root = path.resolve(args.includes('--root') ? args[args.indexOf('--root') + 1] : '.');
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 });
let files;
try { files = (args.includes('--staged') ? git('diff', '--cached', '--name-only', '--diff-filter=ACMR') : git('ls-files', '-co', '--exclude-standard')).split('\n').filter(Boolean); }
catch { files = walk(root); }
function walk(d, out = []) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['.git', 'node_modules'].includes(e.name)) continue; const p = path.join(d, e.name); e.isDirectory() ? walk(p, out) : out.push(path.relative(root, p)); } return out; }

const BAD_NAME = [
  [/(^|\/)\.env(\.(?!example$)[^/]*)?$/, 'environment file'], [/\.(pem|key|p12|pfx|jks)$/i, 'key material'], [/(^|\/)id_(rsa|ed25519|ecdsa)/, 'ssh key'],
  [/\.(dump|backup|bak)$/i, 'database dump'], [/\.(sqlite3?|db)$/i, 'database file'], [/\.(pdf|docx?|xlsx?|jpe?g|png|heic|tiff?)$/i, 'document/image (only allowed under test-fixtures/synthetic or docs/)'],
  [/(^|\/)\.local\//, 'local dev data'], [/pg_dump|\.sql\.gz$/i, 'database dump'],
  [/(^|\/)eval-private\//, 'private evaluation data (real documents, annotations or model output)'],
  [/(^|\/)(predictions\.jsonl|heldout-log\.jsonl)$/, 'evaluation run output (keep it in eval-private/)'],
];
const ALLOW_BINARY = [/^test-fixtures\/synthetic\//, /^docs\//, /^apps\/web\/(public|src)\//];
const SECRET = [
  [/AIza[0-9A-Za-z_\-]{35}/, 'Google API key'], [/sk-ant-[A-Za-z0-9_\-]{20,}/, 'Anthropic key'], [/sk-[A-Za-z0-9]{32,}/, 'OpenAI-style key'],
  [/sb_secret_[A-Za-z0-9_\-]{10,}/, 'Supabase secret key'], [/-----BEGIN (RSA |EC |OPENSSH |DSA |)PRIVATE KEY-----/, 'private key'],
  [/gh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub token'], [/xox[baprs]-[A-Za-z0-9-]{10,}/, 'Slack token'], [/AKIA[0-9A-Z]{16}/, 'AWS access key'],
  [/postgres(ql)?:\/\/[^\s:@\/]+:(?!password@|PASSWORD|\$|<|\*|test-only|ci-only|x{3,})[^\s@\/]{6,}@[^\s\/]+/i, 'database URL with embedded password'],
  [/eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{20,}/, 'JWT (possible session/service token)'],
  [/(SERVICE_ROLE|SECRET_KEY|APP_SECRET|API_KEY|PASSWORD)\s*[=:]\s*['"]?(?!\s|$|<|\$|change|your|example|xxx|\*|test)[A-Za-z0-9+\/_\-]{24,}/i, 'assigned secret value'],
];
const SELF = new Set(['scripts/check-repository.mjs', 'apps/api/test/repo-scan.test.ts']);
const findings = [];
for (const f of files) {
  const abs = path.join(root, f); if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) continue;
  for (const [re, why] of BAD_NAME) if (re.test(f) && !(why.startsWith('document') && ALLOW_BINARY.some(a => a.test(f)))) findings.push(`${f}: ${why}`);
  if (SELF.has(f)) continue;
  const st = fs.statSync(abs); if (st.size > 2_000_000) { findings.push(`${f}: file larger than 2 MB`); continue; }
  const text = fs.readFileSync(abs).toString('latin1');
  for (const [re, why] of SECRET) { const m = re.exec(text); if (m) findings.push(`${f}: looks like ${why} (${m[0].slice(0, 6)}…redacted)`); }
}
if (findings.length) { console.error('Repository check FAILED:\n' + findings.map(x => '  - ' + x).join('\n')); process.exit(1); }
console.log(`Repository check passed (${files.length} files scanned).`);
