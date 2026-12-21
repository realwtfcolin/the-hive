import { describe, expect, it } from 'vitest';
import { buildIndex, findDuplicates, findOrphans, search, type SearchDoc } from '../../src/main/core/search';
import { buildGraph } from '../../src/main/core/graph-builder';

const lorem = (seed: number, n: number): string =>
  Array.from({ length: n }, (_, i) => `w${(seed * 7919 + i * 104729) % 9973}x`).join(' ');

describe('search', () => {
  it('returns results in under 100 ms at 5,000 files', () => {
    const docs: SearchDoc[] = Array.from({ length: 5000 }, (_, i) => ({
      rel: `notes/n${i}.md`, size: 500, mtimeMs: i, text: `# Note ${i}\n${lorem(i, 60)} needle${i % 50}`,
    }));
    const ix = buildIndex(docs, 10_000);
    const t0 = performance.now();
    const hits = search(ix, 'needle7');
    const ms = performance.now() - t0;
    expect(hits).toHaveLength(100);
    expect(ms).toBeLessThan(100);
  });

  it('filters and sorts', () => {
    const ix = buildIndex([
      { rel: 'a.md', size: 5, mtimeMs: 1000, text: '---\ntype: user\n---\nhello world' },
      { rel: 'b.md', size: 9, mtimeMs: 2000, text: 'hello there', sensitive: true },
    ], 2000);
    expect(search(ix, 'hello', { type: 'user' }).map((h) => h.rel)).toEqual(['a.md']);
    expect(search(ix, 'hello', {}, 'size').map((h) => h.rel)).toEqual(['b.md', 'a.md']);
    expect(search(ix, '', { sensitiveOnly: true }).map((h) => h.rel)).toEqual(['b.md']);
    expect(search(ix, 'hello', { changedWithinMs: 500 }).map((h) => h.rel)).toEqual(['b.md']);
  });
});

describe('duplicates', () => {
  const base = lorem(1, 120);
  const docs: SearchDoc[] = [
    { rel: 'a.md', size: 1, mtimeMs: 0, text: `---\nname: a\n---\n${base}` },
    { rel: 'b.md', size: 1, mtimeMs: 0, text: `# Copy\n${base}` }, // same words, different framing
    { rel: 'c.md', size: 1, mtimeMs: 0, text: `${base} one extra tail word here` }, // near duplicate
    { rel: 'd.md', size: 1, mtimeMs: 0, text: lorem(2, 120) }, // unrelated
    { rel: 'e.md', size: 1, mtimeMs: 0, text: lorem(3, 120) }, // unrelated
    { rel: 'tiny1.md', size: 1, mtimeMs: 0, text: 'todo' },
    { rel: 'tiny2.md', size: 1, mtimeMs: 0, text: 'todo' },
  ];
  it('flags known pairs and not unrelated ones', () => {
    const pairs = findDuplicates(docs).map((p) => `${p.a}|${p.b}`);
    expect(pairs).toContain('a.md|c.md');
    expect(pairs.some((p) => p.includes('d.md') || p.includes('e.md') || p.includes('tiny'))).toBe(false);
  });
});

describe('orphans', () => {
  it('matches the graph: notes with no wikilink or index edge', () => {
    const docs: SearchDoc[] = [
      { rel: 'MEMORY.md', size: 1, mtimeMs: 0, text: '- [One](one.md)' },
      { rel: 'one.md', size: 1, mtimeMs: 0, text: 'links [[two]]' },
      { rel: 'two.md', size: 1, mtimeMs: 0, text: 'plain' },
      { rel: 'lonely.md', size: 1, mtimeMs: 0, text: 'nobody links here' },
    ];
    const orphans = findOrphans(docs);
    expect([...orphans]).toEqual(['lonely.md']);
    const g = buildGraph(docs.map((d) => ({ id: d.rel, relPath: d.rel, text: d.text! })));
    const linked = new Set(g.edges.filter((e) => e.kind === 'wikilink' || e.kind === 'index').flatMap((e) => [e.from, e.to]));
    expect(g.notes.filter((n) => !n.isIndex && !linked.has(n.id)).length).toBe(orphans.size);
  });
});
