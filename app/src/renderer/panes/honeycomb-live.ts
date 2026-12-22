// Live changes on the map (V1.2.0). Pure. When files or folders come and go, the map on screen is changed as little as
// possible: everything that stays keeps its hex, a gap left by a file is closed by the outermost file of that folder, and
// new files join the edge of their folder. Null = it does not fit that way (or too much changed): lay out the map afresh.
import type { TreeNode } from '../app/types';
import { axialToPixel } from '../design/hex';
import { addTo, assemble, bestSpot, collectSections, DIRS, hexShape, num, projectKey, type Cell2, type HoneyMap, type Patch } from './honeycomb-layout';

const MOST = 0.25; // share of the map that may change before a fresh layout is better
const far = (a: Cell2, b: Cell2): number => Math.hypot(...axialToPixel(a[0] - b[0], a[1] - b[1], 1));

export function evolveHoneycomb(prev: HoneyMap, root: TreeNode, links: ReadonlyArray<readonly [string, string]> = []): HoneyMap | null {
  const secs = collectSections(root, links);
  const total = secs.reduce((n, s) => n + 1 + s.items.length, 0);
  const oldComb = new Map(prev.combs.map((c) => [c.rel, c]));
  const at = (i: number): Cell2 => [prev.cells[i].q, prev.cells[i].r];
  const coords: Cell2[][] = secs.map(() => []);
  const waiting: Array<[number, number]> = []; // [section, item slot] without a hex yet
  let stays = 0;

  secs.forEach((s, id) => {
    const old = oldComb.get(s.rel);
    if (!old) return;
    const mine = coords[id];
    mine[0] = at(old.cells[0]);
    const free = new Map(old.cells.slice(1).map((i) => [prev.cells[i].rel, at(i)]));
    const fresh: number[] = [];
    s.items.forEach((it, k) => {
      const was = free.get(it.rel);
      if (was) (mine[k + 1] = was), free.delete(it.rel), stays++;
      else fresh.push(k + 1);
    });
    stays++;
    // Hexes of removed files: new files take the ones nearest to the middle, then the outermost files move in.
    const gaps = [...free.values()].sort((a, b) => far(a, mine[0]) - far(b, mine[0]));
    for (const slot of fresh) {
      const gap = gaps.shift();
      if (gap) mine[slot] = gap;
      else waiting.push([id, slot]);
    }
    for (const gap of gaps) {
      let out = 0;
      for (let k = 1; k < mine.length; k++) if (mine[k] && far(mine[k], mine[0]) > far(mine[out], mine[0]) + 1e-6) out = k;
      if (out && far(mine[out], mine[0]) > far(gap, mine[0]) + 1e-6) mine[out] = gap;
    }
  });
  if (total - stays + (prev.cells.length - stays) > Math.max(12, prev.cells.length * MOST)) return null;

  const patch: Patch = { cells: [], taken: new Set() };
  for (const c of coords) addTo(patch, c.filter(Boolean));

  for (const [id, slot] of waiting) {
    const mine = coords[id].filter(Boolean);
    const own = new Set(mine.map(([q, r]) => num(q, r)));
    let best: Cell2 | null = null;
    let score = Infinity;
    for (const [q, r] of mine) {
      for (const [dq, dr] of DIRS) {
        const c: Cell2 = [q + dq, r + dr];
        if (patch.taken.has(num(...c))) continue;
        const beside = DIRS.filter(([a, b]) => own.has(num(c[0] + a, c[1] + b))).length;
        const v = far(c, mine[0]) - beside * 0.4;
        if (v < score) [best, score] = [c, v];
      }
    }
    // Boxed in by its neighbours, or it would grow a long arm: lay out afresh.
    if (!best || far(best, mine[0]) > 4 + 1.6 * Math.sqrt(mine.length)) return null;
    coords[id][slot] = best;
    addTo(patch, [best]);
  }

  // New folders dock onto their parent, or else onto their project, or else anywhere on the edge of the map.
  for (const [id, s] of secs.entries()) {
    if (coords[id].length) continue;
    if (s.parent < 0) return null;
    const home = coords[s.parent];
    const shape = hexShape(1 + s.items.length);
    const project = projectKey(s.rel);
    const kin = (): Cell2[] => secs.flatMap((o, i) => (projectKey(o.rel) === project ? coords[i] : []));
    const spot = bestSpot(shape, home, patch, home[0], 0.45) ?? bestSpot(shape, kin(), patch, home[0], 0.45) ?? bestSpot(shape, patch.cells, patch, home[0], 0.45);
    if (!spot) return null;
    coords[id] = shape.map(([q, r]) => [q + spot[0], r + spot[1]] as Cell2);
    addTo(patch, coords[id]);
  }

  return connected(patch) ? assemble(secs, coords) : null;
}

/** Is it all one piece? (A folder that went away can leave others hanging loose.) */
function connected(p: Patch): boolean {
  if (!p.cells.length) return false;
  const left = new Set(p.taken);
  const todo = [p.cells[0]];
  left.delete(num(...p.cells[0]));
  while (todo.length) {
    const [q, r] = todo.pop()!;
    for (const [a, b] of DIRS) if (left.delete(num(q + a, r + b))) todo.push([q + a, r + b]);
  }
  return !left.size;
}
