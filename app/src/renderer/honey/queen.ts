// The queen bee stands for the Assistant. She is always there and never lands: with nothing to do she hovers at the edge of
// the hive, and while bees work she hovers beside the place they are at and looks at it. The one thing she does herself is
// build the cell of a new file (build.ts says where and when).
import type { Job } from './build';
import { cellXY, HEX_SIZE, type HexCell, type HoneyMap } from '../panes/honeycomb-layout';
import { TAU } from './ink';
import { cellUnder } from './placement';
import type { View } from './scene';

export const QUEEN_ID = 'queen';
const BESIDE = 75; // px outside the place the bees are at
const OFF_EDGE = 46; // px off the edge of the hive when idle
const INSET = 52; // px she keeps from the edge of the map
const DRIFT = 3; // px to each side
const DRIFT_MS = 4_000;
const TURNS = 16; // places around that are looked at

interface Spot { x: number; y: number; cost: number }

export class Queen {
  x = NaN; // world units, like the bees
  y = 0;
  angle = 0;
  gliding = false;
  watching = false;
  atWork = 0; // cells she is building
  private flight: { id: number; x: number; y: number } | null = null; // where she left from
  private turn = -1; // which of the places around she is at now
  private edges: { map: HoneyMap; at: Array<[number, number]>; middle: [number, number] } | null = null;

  /** `area` = the tiles the bees are at, empty when none works. */
  step(map: HoneyMap, area: HexCell[], view: View, w: number, h: number, now: number, dt: number, still: boolean, held: boolean, job: Job | null = null): void {
    this.atWork = job?.cells ?? 0;
    if (held && !Number.isNaN(this.x)) return void (this.gliding = false);
    if (job) return this.build(job, now);
    this.flight = null;
    if (this.watching !== area.length > 0) [this.watching, this.turn] = [area.length > 0, -1];
    const { k } = view;
    const sx = (x: number): number => (x - view.x) * k + w / 2;
    const sy = (y: number): number => (y - view.y) * k + h / 2;
    const onTile = (x: number, y: number): boolean => !!cellUnder(map, (x - w / 2) / k + view.x, (y - h / 2) / k + view.y, 0);
    const spots = area.length ? this.beside(area, sx, sy, k, w, h) : this.perches(map, sx, sy, w, h);
    const here: [number, number] | null = Number.isNaN(this.x) ? null : [sx(this.x), sy(this.y)];
    const price = (s: Spot): number =>
      s.cost + (onTile(s.x, s.y) ? 30 : 0) + (here ? Math.min(60, Math.hypot(s.x - here[0], s.y - here[1]) * 0.1) : 0) + (s.y < 78 || s.y > h - 70 || (s.x > w - 270 && s.y > h - 230) ? 80 : 0); // the buttons lie there
    const costs = spots.map(price);
    const best = costs.indexOf(Math.min(...costs));
    if (this.turn < 0 || costs[best] < costs[this.turn] - 40) this.turn = best; // she does not change her mind for a little
    const spot = spots[this.turn];

    const [tx, ty] = [(spot.x - w / 2) / k + view.x, (spot.y - h / 2) / k + view.y];
    const [fx, fy] = area.length ? middle(area) : this.edges!.middle; // what she looks at
    const look = Math.atan2(fy - ty, fx - tx);
    if (still || !here) {
      [this.x, this.y, this.angle, this.gliding] = [tx, ty, look, false];
      return;
    }
    const a = (now / DRIFT_MS) * TAU;
    const [gx, gy] = [tx + (Math.sin(a) * DRIFT) / k, ty + (Math.cos(a) * DRIFT) / k];
    this.gliding = Math.hypot(gx - this.x, gy - this.y) * k > DRIFT * 2.5;
    const by = 1 - Math.exp(-dt / 420);
    [this.x, this.y] = [this.x + (gx - this.x) * by, this.y + (gy - this.y) * by];
    const off = ((look - this.angle + Math.PI * 3) % TAU) - Math.PI;
    this.angle += off * (1 - Math.exp(-dt / 300));
  }

  /** Flies to a new cell and stays over it, head at the edge being drawn. */
  private build(job: Job, now: number): void {
    if (this.flight?.id !== job.id) this.flight = { id: job.id, x: Number.isNaN(this.x) ? job.x : this.x, y: Number.isNaN(this.x) ? job.y : this.y };
    const from = this.flight;
    const p = job.flown;
    [this.x, this.y] = [from.x + (job.x - from.x) * p, from.y + (job.y - from.y) * p];
    const flying = p < 1 && Math.hypot(job.x - from.x, job.y - from.y) > 1;
    this.angle = flying ? Math.atan2(job.y - from.y, job.x - from.x) : job.angle ?? (now / 700) % TAU;
    this.gliding = true;
  }

  /** Around the part of the area that is on screen, or around all of it when none is. */
  private beside(area: HexCell[], sx: (x: number) => number, sy: (y: number) => number, k: number, w: number, h: number): Spot[] {
    const at = area.map((c) => cellXY(c));
    const r = HEX_SIZE * k;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of at) [x0, y0, x1, y1] = [Math.min(x0, sx(x) - r), Math.min(y0, sy(y) - r), Math.max(x1, sx(x) + r), Math.max(y1, sy(y) + r)];
    const seen = x1 > 0 && y1 > 0 && x0 < w && y0 < h;
    if (seen) [x0, y0, x1, y1] = [Math.max(0, x0), Math.max(0, y0), Math.min(w, x1), Math.min(h, y1)];
    const [cx, cy, hw, hh] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2];
    return Array.from({ length: TURNS }, (_, i) => {
      const [dx, dy] = [Math.cos((i / TURNS) * TAU), Math.sin((i / TURNS) * TAU)];
      const out = Math.min(hw / Math.max(1e-6, Math.abs(dx)), hh / Math.max(1e-6, Math.abs(dy))) + BESIDE; // where that direction leaves the box
      return keepIn(cx + dx * out, cy + dy * out, w, h, seen);
    });
  }

  /** Just off the outermost tile in each direction. */
  private perches(map: HoneyMap, sx: (x: number) => number, sy: (y: number) => number, w: number, h: number): Spot[] {
    if (this.edges?.map !== map) {
      const all = map.cells.map((c) => cellXY(c));
      const at = Array.from({ length: TURNS }, (_, i): [number, number] => {
        const [dx, dy] = [Math.cos((i / TURNS) * TAU), Math.sin((i / TURNS) * TAU)];
        return all.reduce((p, q) => (q[0] * dx + q[1] * dy > p[0] * dx + p[1] * dy ? q : p));
      });
      this.edges = { map, at, middle: middle(map.cells) };
    }
    return this.edges.at.map(([x, y], i) => {
      const seen = sx(x) > 0 && sy(y) > 0 && sx(x) < w && sy(y) < h;
      const s = keepIn(sx(x) + Math.cos((i / TURNS) * TAU) * OFF_EDGE, sy(y) + Math.sin((i / TURNS) * TAU) * OFF_EDGE, w, h, seen);
      return { ...s, cost: s.cost + (seen ? 0 : 60) };
    });
  }
}

function middle(cells: HexCell[]): [number, number] {
  let [sx, sy] = [0, 0];
  for (const c of cells) {
    const [x, y] = cellXY(c);
    [sx, sy] = [sx + x, sy + y];
  }
  return [sx / cells.length, sy / cells.length];
}

/** Moves a place inside the map when what it belongs to is on screen; the further it has to move, the worse it is. */
function keepIn(x: number, y: number, w: number, h: number, seen: boolean): Spot {
  if (!seen || w < INSET * 3 || h < INSET * 3) return { x, y, cost: 0 };
  const [ix, iy] = [Math.max(INSET, Math.min(w - INSET, x)), Math.max(INSET, Math.min(h - INSET, y))];
  return { x: ix, y: iy, cost: Math.hypot(ix - x, iy - y) * 2 };
}
