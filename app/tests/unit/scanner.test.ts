import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { scan, scanCounts } from '../../src/main/core/scanner';
import { classifyPath, discoverSources } from '../../src/main/core/sources';

function makeFixture(n: number): { root: string; files: number; folders: number } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-scan-'));
  let folders = 0;
  for (let d = 0; d < n / 50; d++) {
    const dir = path.join(root, `d${d}`);
    fs.mkdirSync(dir);
    folders++;
    for (let f = 0; f < 50; f++) fs.writeFileSync(path.join(dir, `f${f}.md`), 'x');
  }
  const nm = path.join(root, 'node_modules');
  fs.mkdirSync(path.join(nm, 'pkg'), { recursive: true });
  fs.writeFileSync(path.join(nm, 'pkg', 'a.js'), 'x');
  fs.mkdirSync(path.join(root, '.git'));
  fs.writeFileSync(path.join(root, '.git', 'HEAD'), 'x');
  folders += 2; // collapsed ones count as one folder each
  return { root, files: n, folders };
}

describe('R2 scanner', () => {
  it('classifies known sources', () => {
    expect(classifyPath('C:/Users/x/.claude/CLAUDE.md')).toBe('claude-md');
    expect(classifyPath('C:/Users/x/.claude/settings.json')).toBe('settings');
    expect(classifyPath('C:/Users/x/.claude/skills')).toBe('skills');
    expect(classifyPath('C:/Users/x/.claude/projects/p/memory')).toBe('memory');
    expect(classifyPath('C:/Users/x/notes/a.md')).toBeNull();
  });

  it('collapses node_modules and .git with a count, never entering them', async () => {
    const { root } = makeFixture(100);
    const all = [];
    for await (const b of scan(root)) all.push(...b.entries);
    const col = all.filter((e) => e.kind === 'collapsed');
    expect(col.map((e) => path.basename(e.path)).sort()).toEqual(['.git', 'node_modules']);
    expect(col.every((e) => e.count === 1)).toBe(true);
    expect(all.some((e) => e.path.includes(`${path.sep}pkg`))).toBe(false);
  });

  it('5,000-file fixture: first batch under 2 s and counts match an independent walk', async () => {
    const fx = makeFixture(5000);
    const r = await scanCounts(fx.root);
    expect(r.firstBatchMs).toBeLessThan(2000);
    expect(r.files).toBe(fx.files);
    expect(r.folders).toBe(fx.folders);
  }, 30_000);

  it('20,000-file fixture completes', async () => {
    const fx = makeFixture(20000);
    const r = await scanCounts(fx.root);
    expect(r.files).toBe(fx.files);
  }, 60_000);

  it('discovers sources on this machine without throwing', async () => {
    const s = await discoverSources();
    expect(Array.isArray(s)).toBe(true);
  });
});
