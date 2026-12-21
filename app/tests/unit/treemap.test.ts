import { describe, expect, it } from 'vitest';
import { layoutTreemap } from '../../src/renderer/panes/treemap-layout';
import { freshness, mergeChange, DAY_MS } from '../../src/renderer/panes/changes-model';
import { diffLines } from '../../src/main/core/diff';

describe('treemap', () => {
  it('rect areas are proportional to sizes and fill the box', () => {
    const items = [100, 60, 40, 30, 20, 10, 5, 1].map((size, i) => ({ key: 'f' + i, size }));
    const rects = layoutTreemap(items, 800, 500);
    const total = items.reduce((a, i) => a + i.size, 0);
    expect(rects).toHaveLength(items.length);
    let sum = 0;
    for (const r of rects) {
      const area = r.w * r.h;
      sum += area;
      expect(area / (800 * 500)).toBeCloseTo(r.size / total, 6);
    }
    expect(sum).toBeCloseTo(800 * 500, 3);
  });
  it('ignores zero-size items', () => {
    expect(layoutTreemap([{ key: 'a', size: 0 }], 100, 100)).toEqual([]);
  });
});

describe('changes model', () => {
  const base = { kind: 'modified' as const, diffAvailable: true, source: 'live' as const };
  it('keeps newest per path and drops items older than 24 h', () => {
    const now = 10 * DAY_MS;
    let l = mergeChange([], { ...base, path: 'a.md', time: now - 1000 }, now);
    l = mergeChange(l, { ...base, path: 'b.md', time: now - DAY_MS - 5 }, now);
    l = mergeChange(l, { ...base, path: 'a.md', time: now }, now);
    expect(l.map((c) => c.path)).toEqual(['a.md']);
    expect(l[0].time).toBe(now);
  });
  it('glows when fresh then fades', () => {
    const now = 1e9;
    expect(freshness({ ...base, path: 'a', time: now - 100 }, now).glow).toBe(true);
    const old = freshness({ ...base, path: 'a', time: now - 12 * 3600_000 }, now);
    expect(old.glow).toBe(false);
    expect(old.opacity).toBeLessThan(0.85);
  });
  it('diff matches the actual edit', () => {
    const d = diffLines('a\nb\nc', 'a\nB\nc\nd');
    expect(d.lines.filter((l) => l.op === 'del').map((l) => l.text)).toEqual(['b']);
    expect(d.lines.filter((l) => l.op === 'add').map((l) => l.text)).toEqual(['B', 'd']);
  });
});
