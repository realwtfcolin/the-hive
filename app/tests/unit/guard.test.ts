// Read-only guard: no write-capable call may appear in src/ outside appdata.ts.
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

const SRC = path.resolve(__dirname, '../../src');
const ALLOWED = new Set(['appdata.ts']);
// The single exception (Colin, 2026-12-22): one line in the queue note of the vault. By full path, and checked line by line below.
const QUEUE = path.join(SRC, 'main', 'core', 'task-queue.ts');
const WRITE_CALL =
  /\b(writeFile|writeFileSync|appendFile|appendFileSync|unlink|unlinkSync|rename|renameSync|rmdir|rmdirSync|rm|rmSync|mkdir|mkdirSync|copyFile|copyFileSync|createWriteStream|chmod|chmodSync|truncate|truncateSync|symlink|utimes)\s*\(/;
const OPEN_WRITE = /\bopen(Sync)?\s*\([^)]*['"](w|a|r\+|wx|ax)['"]/;

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|mjs|js)$/.test(e.name)) out.push(p);
  }
  return out;
}

export function findViolations(files: string[]): string[] {
  const bad: string[] = [];
  for (const f of files) {
    if (ALLOWED.has(path.basename(f)) || f === QUEUE) continue;
    fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => {
      if (line.trim().startsWith('//')) return;
      if (WRITE_CALL.test(line) || OPEN_WRITE.test(line)) bad.push(`${f}:${i + 1}: ${line.trim()}`);
    });
  }
  return bad;
}

describe('read-only guard', () => {
  it('finds no write-capable calls in src/ outside appdata.ts', () => {
    expect(findViolations(walk(SRC))).toEqual([]);
  });

  it('lets task-queue.ts write only the queue note, through a temporary file, and only for the confirmed request', () => {
    const code = fs.readFileSync(QUEUE, 'utf8');
    const calls = code.split('\n').filter((l) => !l.trim().startsWith('//') && (WRITE_CALL.test(l) || OPEN_WRITE.test(l))).map((l) => l.trim().replace(/;.*$/, ''));
    expect(calls).toEqual(["fs.writeFileSync(tmp, next, { flag: 'wx' })", 'fs.renameSync(tmp, file)', 'fs.rmSync(tmp, { force: true })']);
    expect(code).toContain("const TASKS = ['Claude', 'notes', 'Tasks.md'];");
    expect(code).toContain('const file = tasksFile(vault);');
    const users = walk(SRC).filter((f) => f !== QUEUE && /queueTask\s*\(/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.basename(f));
    expect(users).toEqual(['ipc-panels.ts']);
  });

  it('would catch a planted writeFile (detector self-test)', () => {
    const tmp = path.join(fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'guard-')), 'bad.ts');
    fs.writeFileSync(tmp, "import fs from 'node:fs';\nfs.writeFileSync('x', 'y');\n");
    expect(findViolations([tmp]).length).toBe(1);
    fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
  });

  it('ro-fs exports no write API', async () => {
    const mod = await import('../../src/main/core/ro-fs');
    const names = Object.keys(mod);
    expect(names.filter((n) => /write|append|unlink|rename|rm|mkdir|copy|chmod|truncate/i.test(n))).toEqual([]);
  });
});
