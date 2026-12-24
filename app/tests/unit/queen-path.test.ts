// V1.8.4: the queen's path follows the number of places worked on.
import { describe, expect, it } from 'vitest';
import { Queen } from '../../src/renderer/honey/queen';
import { placesOf, queenShape, spread, type Shape } from '../../src/renderer/honey/queen-path';
import { buildHoneycomb, type HexCell } from '../../src/renderer/panes/honeycomb-layout';

const files = (tag: string) => Array.from({ length: 60 }, (_, i) => ({ name: `${tag}${i}.md`, kind: 'file' as const }));
const map = buildHoneycomb({ name: 'v', kind: 'folder', children: ['a', 'b', 'c'].map((n) => ({ name: n, kind: 'folder' as const, children: files(n) })) });
const K = 2;

/** How often the path winds round a point; 0 = it does not go round it. */
function winding({ pts }: Shape, x: number, y: number): number {
  let turn = 0;
  pts.forEach(([ax, ay], i) => {
    const [bx, by] = pts[(i + 1) % pts.length];
    turn += Math.atan2((ax - x) * (by - y) - (ay - y) * (bx - x), (ax - x) * (bx - x) + (ay - y) * (by - y));
  });
  return Math.round(turn / (Math.PI * 2));
}

describe("queen's flight path", () => {
  for (const n of [1, 2, 3, 4, 7]) {
    it(`passes round the places for ${n}`, () => {
      const cells = spread(map.cells, n);
      expect(placesOf(cells, K).length).toBe(n);
      const shape = queenShape(cells, K);
      expect(shape.places.length).toBe(Math.min(n, 4));
      for (const p of shape.places) expect(winding(shape, p.x / K, p.y / K)).not.toBe(0);
    });
  }

  it('counts bees close together as one place', () => {
    expect(placesOf([map.cells[0], map.cells[0]], K).map((p) => p.n)).toEqual([2]);
  });

  it('never jumps when the count changes', () => {
    const q = new Queen();
    const view = { x: 0, y: 0, k: K };
    let [t, far] = [Date.UTC(2026, 0, 1), 0];
    for (const n of [1, 2, 3, 4, 7, 2, 1]) {
      const cells: HexCell[] = spread(map.cells, n);
      for (let i = 0; i < 200; i++, t += 33) {
        const [x, y] = [q.x, q.y];
        q.step(map, cells, view, 8000, 8000, t, 33, false, false);
        if (!Number.isNaN(x)) far = Math.max(far, Math.hypot(q.x - x, q.y - y) * K);
      }
    }
    expect(far).toBeGreaterThan(0);
    expect(far).toBeLessThan(80); // px in one frame
  });
});
