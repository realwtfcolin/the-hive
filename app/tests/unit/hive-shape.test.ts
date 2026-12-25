import { describe, expect, it } from 'vitest';
import { doorsOf, hiveBox, hiveFor, inCavity, nextHive, thickness } from '../../src/renderer/honey/hive-shape';
import { fitView, zoomRange } from '../../src/renderer/honey/limits';
import { HEX_SIZE } from '../../src/renderer/panes/honeycomb-layout';

const R = HEX_SIZE;
const grid = (cols: number, rows: number): Array<[number, number]> =>
  Array.from({ length: cols * rows }, (_, i) => [((i % cols) + (Math.floor(i / cols) % 2) / 2) * Math.sqrt(3) * R, Math.floor(i / cols) * 1.5 * R]);
const shapes: Array<[string, Array<[number, number]>]> = [
  ['empty', []],
  ['one cell', grid(1, 1)],
  ['small', grid(4, 3)],
  ['large', grid(60, 50)],
  ['long and thin', grid(80, 2)],
  ['tall and thin', grid(2, 70)],
  ['L shape', [...grid(30, 3), ...grid(3, 30)]],
];

describe('the hive round the map (V1.9.0)', () => {
  it.each(shapes)('%s: every cell and two radii of room lie inside', (_, cells) => {
    const h = hiveFor(cells);
    for (const [x, y] of cells) {
      for (let i = 0; i < 6; i++) expect(inCavity(h, x + Math.cos((i * Math.PI) / 3) * 2.9 * R, y + Math.sin((i * Math.PI) / 3) * 2.9 * R)).toBe(true);
    }
    expect(h.b).toBeGreaterThanOrEqual(14 * R);
    expect(h.a / h.b).toBeGreaterThanOrEqual(0.68 - 1e-9); // taller than wide (V1.10.0), with its shell too
    expect((h.a + thickness(h)) / (h.b + thickness(h))).toBeLessThanOrEqual(0.85);
  });

  it.each(shapes)('%s: the whole hive fits, and the furthest zoom leaves air round it', (_, cells) => {
    const h = hiveFor(cells);
    const box = hiveBox(h);
    expect(box.x0).toBeLessThan(doorsOf(h).left.out);
    expect(box.x1).toBeGreaterThan(doorsOf(h).right.out);
    expect(box.y1).toBeGreaterThan(h.cy + h.b + thickness(h));
    for (const [w, ht] of [[1600, 1000], [420, 320]]) {
      const v = fitView(box, w, ht);
      expect((box.x1 - box.x0) * v.k).toBeLessThanOrEqual(w * 0.97 + 0.01);
      expect((box.y1 - box.y0) * v.k).toBeLessThanOrEqual(ht * 0.97 + 0.01);
      expect(zoomRange(box, w, ht)[0]).toBeCloseTo(v.k * 0.9);
    }
  });

  it('grows in steps and one file rarely changes it', () => {
    const first = nextHive(grid(20, 20), null);
    expect(nextHive([...grid(20, 20), [R, R]], first).b).toBe(first.b);
    expect(nextHive(grid(20, 19), first).b).toBeLessThanOrEqual(first.b);
    const big = nextHive(grid(40, 40), first);
    expect(big.b).toBeGreaterThan(first.b);
    for (const [x, y] of grid(40, 40)) expect(inCavity(big, x, y)).toBe(true);
  });
});
