// Launches the built app in smoke mode, prints what the real window showed, exits non-zero on failure.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const electronPath = createRequire(import.meta.url)('electron');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'the-hive-smoke-'));

const child = spawn(electronPath, ['.'], {
  cwd: root,
  env: { ...process.env, THE_HIVE_SMOKE: '1', THE_HIVE_DATA_DIR: dataDir },
});
let out = '';
child.stdout.on('data', (d) => (out += d));
child.stderr.on('data', (d) => (out += d));
const timer = setTimeout(() => { child.kill(); }, 30000);

child.on('exit', (code) => {
  clearTimeout(timer);
  const line = out.split(/\r?\n/).find((l) => l.startsWith('SMOKE:'));
  fs.rmSync(dataDir, { recursive: true, force: true });
  if (!line) { console.error('SMOKE FAILED: no result line. Output:\n' + out); process.exit(1); }
  const r = JSON.parse(line.slice(6));
  console.log(JSON.stringify(r, null, 2));
  const ok = !r.error && r.text.includes('The Hive') && r.text.includes('V0.1.0') && r.csp.includes("connect-src 'none'") &&
    r.api === 'object:undefined' && r.blocked === 0 && code === 0;
  console.log(ok ? 'SMOKE OK' : 'SMOKE FAILED');
  process.exit(ok ? 0 : 1);
});
