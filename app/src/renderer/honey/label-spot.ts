// V1.6.6: where a group's name goes: the visual middle of its largest connected part, or the point of that part nearest
// to it when the middle falls outside (rings, L shapes).
import { cellXY, pixelToAxial, type HexCell } from '../panes/honeycomb-layout';

export interface Spot {
  cell: HexCell; // the label moves with this cell
  dx: number; // world units from its middle
  dy: number;
  keys: Set<string>; // "q,r" of every cell of the group
}

const SIDES = [[1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1]];
const keyOf = (c: { q: number; r: number }): string => `${c.q},${c.r}`;

export function labelSpot(cells: HexCell[]): Spot | null {
  if (!cells.length) return null;
  const rest = new Map(cells.map((c) => [keyOf(c), c]));
  let part: HexCell[] = [];
  for (const [key, first] of rest) {
    rest.delete(key);
    const group = [first];
    for (let i = 0; i < group.length; i++) {
      for (const [dq, dr] of SIDES) {
        const k = keyOf({ q: group[i].q + dq, r: group[i].r + dr });
        const next = rest.get(k);
        if (next) (group.push(next), rest.delete(k));
      }
    }
    if (group.length > part.length) part = group;
  }
  const at = part.map((c) => cellXY(c));
  const mx = at.reduce((n, p) => n + p[0], 0) / at.length;
  const my = at.reduce((n, p) => n + p[1], 0) / at.length;
  const far = (c: HexCell): number => Math.hypot(cellXY(c)[0] - mx, cellXY(c)[1] - my);
  const keys = new Set(cells.map(keyOf));
  const under = pixelToAxial(mx, my).join(',');
  const inside = part.find((c) => keyOf(c) === under);
  const cell = inside ?? part.reduce((a, b) => (far(b) < far(a) ? b : a));
  const [x, y] = cellXY(cell);
  return { cell, dx: inside ? mx - x : 0, dy: inside ? my - y : 0, keys };
}
