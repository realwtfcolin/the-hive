// Boxes of the map's sections and projects, and the hex under the pointer.
import { cellsBox, cellXY, HEX_SIZE, mapBounds, pixelToAxial, type Box, type HexCell, type HoneyMap } from '../panes/honeycomb-layout';

export interface Placement {
  combs: Box[];
  projects: Box[];
  bounds: Box;
}

export function place(m: HoneyMap): Placement {
  const of = m.projects.map((): number[] => []);
  m.cells.forEach((c, i) => of[c.project].push(i));
  return { combs: m.combs.map((c) => cellsBox(m, c.cells)), projects: of.map((list) => cellsBox(m, list)), bounds: mapBounds(m) };
}

const AROUND: Array<[number, number]> = [[0, 0], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

/** The cell under a world point, or the nearest one within `reach` of its edge. */
export function cellUnder(m: HoneyMap, x: number, y: number, reach: number): HexCell | null {
  const [q, r] = pixelToAxial(x, y);
  let best: HexCell | null = null;
  let bestD = HEX_SIZE + reach;
  for (const [a, b] of AROUND) {
    const i = m.at.get(`${q + a},${r + b}`);
    if (i == null) continue;
    if (!a && !b) return m.cells[i];
    const [cx, cy] = cellXY(m.cells[i]);
    const d = Math.hypot(cx - x, cy - y);
    if (d < bestD) [best, bestD] = [m.cells[i], d];
  }
  return best;
}
