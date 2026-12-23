import { describe, expect, it } from 'vitest';
import { pairMoves, type Side } from '../../src/main/core/moves';
import { Carries, CARRY_MS, SET } from '../../src/renderer/honey/carry';

const f = (rel: string, hash = rel, size = 10): Side => ({ rel, rec: { hash, size } });
const pairs = (gone: Side[], born: Side[]): string[] => pairMoves(gone, born, 100).map(([a, b]) => `${a.rel}>${b.rel}`);

describe('move detection', () => {
  it('knows a move and a rename', () => {
    expect(pairs([f('a/x.md', 'h')], [f('b/x.md', 'h')])).toEqual(['a/x.md>b/x.md']);
    expect(pairs([f('a/x.md', 'h')], [f('a/y.md', 'h')])).toEqual(['a/x.md>a/y.md']);
  });
  it('follows a folder move, files with the same content told apart by name', () => {
    expect(pairs([f('a/1.md', 'h'), f('a/2.md', 'h')], [f('b/2.md', 'h'), f('b/1.md', 'h')])).toEqual(['a/1.md>b/1.md', 'a/2.md>b/2.md']);
  });
  it('does not take a copy for a move, nor guess between likes', () => {
    expect(pairs([], [f('b/x.md', 'h')])).toEqual([]);
    expect(pairs([f('a/x.md', 'h')], [f('b/y.md', 'h'), f('c/z.md', 'h')])).toEqual([]);
    expect(pairs([f('a/x.md', 'h')], [f('b/new.md', 'other')])).toEqual([]);
    expect(pairs([f('a/x.md', 'e', 0)], [f('b/y.md', 'e', 0)])).toEqual([]);
  });
  it('needs name and size for a file too large to read', () => {
    expect(pairs([f('a/v.mp4', '1', 500)], [f('b/v.mp4', '2', 500)])).toEqual(['a/v.mp4>b/v.mp4']);
    expect(pairs([f('a/v.mp4', '1', 500)], [f('b/w.mp4', '1', 500)])).toEqual([]);
  });
});

describe('carry plan', () => {
  const place = { x: 0, y: 0, look: 0 };
  const find = (): { x: number; y: number; look: number; exact: boolean } => ({ x: 100, y: 0, look: 0, exact: true });
  const run = (moves: Array<[string, string]>, still = false): Carries<number> => {
    const c = new Carries<number>();
    for (const [a, b] of moves) (c.lost(a, place, 0), c.note(a, b, 0));
    c.plan(0, find, still);
    return c;
  };

  it('gives a moved folder one bee', () => {
    const c = run(Array.from({ length: 40 }, (_, i) => [`a/d/${i % 3}/${i}.md`, `b/d/${i % 3}/${i}.md`]));
    expect(c.list.map((x) => [x.kind, x.items.length])).toEqual([['fly', 40]]);
  });
  it('uses a few bees at most for a burst', () => {
    const c = run(Array.from({ length: 12 }, (_, i) => [`from${i}/f.md`, `to${i}/f.md`]));
    expect(c.count).toBe(3);
    expect(c.list.reduce((n, x) => n + x.items.length, 0)).toBe(12);
  });
  it('flips a rename in place, and only highlights with reduced motion', () => {
    expect(run([['a/x.md', 'a/y.md']]).list[0].kind).toBe('flip');
    const still = run([['a/x.md', 'b/x.md']], true);
    expect(still.list[0].kind).toBe('still');
    expect(still.hidden(0)).toEqual([]);
  });
  it('leaves the new cell empty until it is set down, then ends', () => {
    const c = run([['a/x.md', 'b/x.md']]);
    expect(c.takes('a/x.md')).toBe(true);
    expect(c.hidden(10)).toEqual(['b/x.md']);
    expect(c.hidden(CARRY_MS * SET)).toEqual([]);
    c.step(CARRY_MS);
    expect(c.count).toBe(0);
  });
  it('waits for the new cell', () => {
    const c = new Carries<number>();
    c.note('a/x.md', 'b/x.md', 0);
    c.lost('a/x.md', place, 0);
    expect(c.plan(10, () => null, false)).toBe(false);
    expect(c.plan(500, find, false)).toBe(true);
  });
});
