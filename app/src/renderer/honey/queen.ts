// The queen bee stands for the Assistant. She is always there: with nothing to do she stays at the core of the hive
// (queen-idle.ts), and while bees work she flies a slow orbit around the place they are at. The one thing she does herself is build the cell of a
// new file (build.ts says where and when).
import type { Job } from './build';
import { cellXY, HEX_SIZE, type Box, type HexCell, type HoneyMap } from '../panes/honeycomb-layout';
import { TAU } from './ink';
import { coreCells, idleAt, type Act } from './queen-idle';
import type { View } from './scene';

export const QUEEN_ID = 'queen';
const BESIDE = 75; // px outside the place the bees are at
const INSET = 52; // px she keeps from the edge of the map
export const ORBIT_MS = 26_000; // once around
const REST = -0.75; // where on the orbit she is with reduced motion (up and to the right)

export class Queen {
  x = NaN; // world units, like the bees
  y = 0;
  angle = 0;
  gliding = false;
  watching = false;
  atWork = 0; // cells she is building
  act: Act | null = null; // what she does while nothing is worked on
  laying = false; // she is on her cell, laying
  private idleSince: number | null = null;
  private flight: { id: number; x: number; y: number } | null = null; // where she left from

  /** `area` = the tiles the bees are at, empty when none works. */
  step(map: HoneyMap, area: HexCell[], view: View, w: number, h: number, now: number, dt: number, still: boolean, held: boolean, job: Job | null = null): void {
    this.atWork = job?.cells ?? 0;
    if (held && !Number.isNaN(this.x)) return void (this.gliding = false);
    if (job || area.length) [this.idleSince, this.act, this.laying] = [null, null, false];
    if (job) return this.build(job, now);
    this.flight = null;
    this.watching = area.length > 0;
    if (!area.length) return this.rest(map, view.k, now, dt, still);
    const { k } = view;
    const box = boxOf(area);
    const r = HEX_SIZE * k;
    const [cx, cy] = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
    const [mx, my] = [(cx - view.x) * k + w / 2, (cy - view.y) * k + h / 2];
    const [hw, hh] = [((box.x1 - box.x0) / 2) * k + r, ((box.y1 - box.y0) / 2) * k + r];
    // Wide enough to pass outside the corners of the box, so she stays off the names inside it.
    const [rx, ry] = [Math.max(hw + BESIDE, hw * 1.42), Math.max(hh + BESIDE, hh * 1.42)];
    const turn = still ? REST : (now / ORBIT_MS) * TAU;
    let [px, py] = [mx + Math.cos(turn) * rx, my + Math.sin(turn) * ry];
    // What she circles is on screen: she stays on screen too, clear of the buttons.
    if (mx + hw > 0 && my + hh > 0 && mx - hw < w && my - hh < h && w > INSET * 3 && h > INSET * 4) {
      px = Math.max(INSET, Math.min(w - INSET, px));
      py = Math.max(80, Math.min(px > w - 270 ? h - 230 : h - 70, py));
    }
    const [tx, ty] = [(px - w / 2) / k + view.x, (py - h / 2) / k + view.y];
    const ahead = Math.atan2(Math.cos(turn) * ry, -Math.sin(turn) * rx); // the way round
    if (still || Number.isNaN(this.x)) {
      [this.x, this.y, this.angle, this.gliding] = [tx, ty, ahead, false];
      return;
    }
    this.gliding = true;
    const by = 1 - Math.exp(-dt / 420);
    const [dx, dy] = [(tx - this.x) * by, (ty - this.y) * by];
    [this.x, this.y] = [this.x + dx, this.y + dy];
    const look = Math.hypot(dx, dy) * k > 0.2 ? Math.atan2(dy, dx) : ahead;
    const off = ((look - this.angle + Math.PI * 3) % TAU) - Math.PI;
    this.angle += off * (1 - Math.exp(-dt / 300));
  }

  /** Nothing is worked on: she keeps to the core of the hive. With reduced motion she rests there, still. */
  private rest(map: HoneyMap, k: number, now: number, dt: number, still: boolean): void {
    this.idleSince ??= now;
    const at = idleAt(map, still ? 0 : now - this.idleSince);
    this.act = at.act;
    if (still || Number.isNaN(this.x)) {
      const core = coreCells(map)[0];
      [this.x, this.y] = still && core ? cellXY(core) : [at.x, at.y];
      [this.angle, this.gliding, this.laying] = [-Math.PI / 2, false, at.act === 'lay'];
      return;
    }
    const by = 1 - Math.exp(-dt / 420);
    const [dx, dy] = [(at.x - this.x) * by, (at.y - this.y) * by];
    [this.x, this.y] = [this.x + dx, this.y + dy];
    const moving = Math.hypot(dx, dy) * k > 0.2;
    this.laying = at.act === 'lay' && Math.hypot(at.x - this.x, at.y - this.y) * k < 6;
    const look = moving ? Math.atan2(dy, dx) : -Math.PI / 2;
    this.angle += (((look - this.angle + Math.PI * 3) % TAU) - Math.PI) * (1 - Math.exp(-dt / 300));
    this.gliding = !this.laying;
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

}

/** The box around the middles of these cells, world units. */
function boxOf(cells: HexCell[]): Box {
  const box: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const c of cells) {
    const [x, y] = cellXY(c);
    [box.x0, box.y0, box.x1, box.y1] = [Math.min(box.x0, x), Math.min(box.y0, y), Math.max(box.x1, x), Math.max(box.y1, y)];
  }
  return box;
}
