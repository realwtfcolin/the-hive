import { describe, expect, it, vi } from 'vitest';
import * as ro from '../../src/main/core/ro-fs';

// Real reads, but one test can make a single read fail.
vi.mock('../../src/main/core/ro-fs', async (original) => {
  const m = await original<typeof import('../../src/main/core/ro-fs')>();
  return { ...m, readText: vi.fn(m.readText) };
});
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { openOrReveal, readPreview, safeResolve } from '../../src/main/core/preview';
import { listTree } from '../../src/main/core/tree-list';
import { noteTargets, parseBlocks, parseInline, type Block, type Inline } from '../../src/renderer/panes/md';

const HOSTILE = [
  '# <script>alert(1)</script>',
  '<img src=x onerror=alert(1)> <iframe src="https://evil"></iframe>',
  '[click](javascript:alert(1)) [data](data:text/html,<b>x</b>) [file](file:///c:/windows/system32/calc.exe)',
  '![pixel](https://tracker.example/p.gif) [site](https://example.com) [[ok note|shown]]',
].join('\n');

function allInlines(bs: Block[]): Inline[] {
  const out: Inline[] = [];
  const walk = (xs: Inline[]): void => xs.forEach((x) => { out.push(x); if ('c' in x) walk(x.c); });
  for (const b of bs) {
    if (b.t === 'h' || b.t === 'p') walk(b.c);
    else if (b.t === 'list') b.items.forEach(walk);
    else if (b.t === 'quote') out.push(...allInlines(b.c));
  }
  return out;
}

describe('markdown sanitizer (hostile note)', () => {
  const nodes = allInlines(parseBlocks(HOSTILE));
  it('has no node type that can carry markup or a navigable href except plain external text', () => {
    for (const n of nodes) expect(['text', 'code', 'b', 'i', 'note', 'ext']).toContain(n.t);
  });
  it('keeps raw html as literal text', () => {
    const text = nodes.filter((n) => n.t === 'text').map((n) => (n as { v: string }).v).join('');
    expect(text).toContain('<script>');
    expect(text).toContain('<iframe');
  });
  it('drops javascript:, data: and file: links but keeps their words', () => {
    const ext = nodes.filter((n) => n.t === 'ext').map((n) => (n as { href: string }).href);
    expect(ext).toEqual(['https://example.com']);
    const text = nodes.filter((n) => n.t === 'text').map((n) => (n as { v: string }).v).join('');
    expect(text).toContain('click');
  });
  it('never fetches images; only internal note links resolve', () => {
    expect(noteTargets(parseBlocks(HOSTILE))).toEqual(['ok note']);
  });
});

describe('failure injection (R11): watched folder and files', () => {
  it('a deleted watched folder is reported, not shown as empty', async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-gone-'));
    fs.rmSync(d, { recursive: true });
    await expect(listTree(d)).rejects.toThrow(/missing or cannot be read/);
    expect((await readPreview(d, 'a.md')).error).toMatch(/no longer/);
  });
  it('a locked file (simulated EBUSY) gives a message', async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-lock-'));
    fs.writeFileSync(path.join(d, 'locked.md'), 'x');
    vi.mocked(ro.readText).mockRejectedValueOnce(new Error('EBUSY: resource busy or locked'));
    expect((await readPreview(d, 'locked.md')).error).toMatch(/Could not read this file: EBUSY/);
    fs.rmSync(d, { recursive: true, force: true });
  });
});

describe('preview read, open and reveal', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-prev-'));
  fs.writeFileSync(path.join(root, 'a.md'), '---\ntitle: Alpha\ntype: note\n---\n# Alpha\nSee [[b]] and **bold**.\n');
  fs.writeFileSync(path.join(root, 'b.md'), '# Beta\nBack to [[a]].\n');
  fs.writeFileSync(path.join(root, 'pic.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0]));
  fs.writeFileSync(path.join(root, 'tool.exe'), Buffer.from([0x4d, 0x5a, 0]));

  it('reads frontmatter, body, link map and backlinks', async () => {
    const d = await readPreview(root, 'a.md');
    expect(d.kind).toBe('text');
    expect(d.frontmatter.title).toBe('Alpha');
    expect(d.body).toContain('# Alpha');
    expect(d.linkMap['b']).toBe('b.md');
    expect(d.backlinks.map((b) => b.rel)).toEqual(['b.md']);
  });
  it('describes images and binaries without reading them', async () => {
    expect((await readPreview(root, 'pic.png')).kind).toBe('image');
    expect((await readPreview(root, 'tool.exe')).kind).toBe('binary');
  });
  it('refuses paths outside the root and reports missing files', async () => {
    expect(safeResolve(root, '../x.md')).toBeNull();
    expect((await readPreview(root, '../x.md')).error).toMatch(/outside/);
    expect((await readPreview(root, 'nope.md')).error).toMatch(/no longer/);
  });
  it('open and reveal go to the opener for a fake file; programs are not opened', async () => {
    const calls: string[] = [];
    const opener = { openPath: async (p: string) => (calls.push('open:' + path.basename(p)), ''), showItemInFolder: (p: string) => void calls.push('reveal:' + path.basename(p)) };
    expect(await openOrReveal(root, 'a.md', 'open', opener)).toBe('');
    expect(await openOrReveal(root, 'a.md', 'reveal', opener)).toBe('');
    expect(await openOrReveal(root, 'tool.exe', 'open', opener)).toMatch(/not opened/);
    expect(await openOrReveal(root, 'tool.exe', 'reveal', opener)).toBe('');
    expect(await openOrReveal(root, '../a.md', 'open', opener)).toMatch(/outside/);
    expect(calls).toEqual(['open:a.md', 'reveal:a.md', 'reveal:tool.exe']);
  });
  it('inline parser handles nesting and code', () => {
    expect(parseInline('a `x` **b _c_**').map((n) => n.t)).toEqual(['text', 'code', 'text', 'b']);
  });
});
