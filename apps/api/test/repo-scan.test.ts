import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const script = path.resolve(import.meta.dirname, '../../../scripts/check-repository.mjs');
function scan(files: Record<string, string>) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'scan-')); execFileSync('git', ['init', '-q'], { cwd: d });
  for (const [f, c] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), c); }
  const r = spawnSync('node', [script, '--root', d], { encoding: 'utf8' }); fs.rmSync(d, { recursive: true, force: true }); return r;
}
test('clean repo passes', () => assert.equal(scan({ 'README.md': 'hello', '.env.example': 'APP_SECRET=\nDATABASE_URL=postgres://gs_api:<password>@host/db' }).status, 0));
// Fake credentials are assembled at runtime so this file itself never contains a real-looking secret.
const fake = {
  google: 'AI' + 'za' + 'A'.repeat(35), anthropic: 'sk-' + 'ant-' + 'a'.repeat(30), supa: 'sb_' + 'secret_' + 'a'.repeat(20),
  dburl: 'postgres://postgres:' + 'Zq8vK2mXp9Lw' + '@db.example.supabase.co:5432/postgres',
  jwt: 'eyJ' + 'h'.repeat(20) + '.eyJ' + 'p'.repeat(20) + '.' + 's'.repeat(30), pem: '-----BEGIN ' + 'PRIVATE KEY-----',
};
for (const [name, content] of Object.entries(fake)) test(`planted ${name} is detected`, () => { const r = scan({ 'src/x.ts': `const v = "${content}"` }); assert.equal(r.status, 1); assert.match(r.stderr, /FAILED/); assert.doesNotMatch(r.stderr, new RegExp(content.slice(8, 30))); });
test('.env, dumps, PDFs and key files are refused', () => { for (const f of ['.env', '.env.production', 'backup.dump', 'prod.sql.gz', 'land.pdf', 'server.key', '.local/pgdata/x']) assert.equal(scan({ [f]: 'x' }).status, 1, f); });
test('.env.example and synthetic fixtures are allowed', () => assert.equal(scan({ '.env.example': 'A=', 'test-fixtures/synthetic/sample.pdf': 'x' }).status, 0));
test('private evaluation data and run outputs are refused even if force-added', () => {
  for (const f of ['eval-private/whatsapp-jamabandi/manifest.json', 'eval-private/x/documents/HR-JB-0001.jpg', 'runs/x/predictions.jsonl', 'heldout-log.jsonl']) assert.equal(scan({ [f]: 'x' }).status, 1, f);
  assert.equal(scan({ 'test-fixtures/synthetic/eval-jamabandi/documents/SY-JB-0001.jpg': 'x' }).status, 0, 'the synthetic evaluation fixture is allowed');
});
