// The queen bee stands for the Assistant. She is always there: with nothing to do she stays at the core of the hive
// (queen-idle.ts), and while bees work she flies a slow path round the places they are at (queen-path.ts). The one thing she does herself is build the cell of a
// new file (build.ts says where and when).
import type { Job } from './build';
import { cellXY, type HexCell, type HoneyMap } from '../panes/honeycomb-layout';
import { TAU } from './ink';
import { coreCells, idleAt, type Act } from './queen-idle';
import { along, queenShape } from './queen-path';
import type { View } from './scene';

export const QUEEN_ID = 'queen';
const INSET = 52; // px she keeps from the edge of the map
export const ORBIT_MS = 26_000; // once around one place; each further place adds to it
const ABOVE = 40; // px above the middle of the work where she sits with reduced motion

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
  private flight: { id: number; x: number; y: number; heading: number } | null = null; // where she left from
  private spin = 0; // rad/s, dies away after a build
  private phase = 0; // 0..1 round her path
  private path = ''; // which places the path goes round; empty while she is off it
  private off: [number, number] = [0, 0]; // how far she still is from it, world units

  /** `area` = the tiles the bees are at, empty when none works. */
  step(map: HoneyMap, area: HexCell[], view: View, w: number, h: number, now: number, dt: number, still: boolean, held: boolean, job: Job | null = null): void {
    const before = this.angle;
    this.move(map, area, view, w, h, now, dt, still, held, job);
    if (still) this.spin = 0;
    if (job || held || !this.spin) return;
    // Out of the spin: she keeps turning, ever slower, then steers again.
    this.angle = before + (this.spin * dt) / 1000;
    this.spin *= Math.exp(-dt / 300);
    if (this.spin < 1) this.spin = 0;
    this.gliding = true;
  }

  private move(map: HoneyMap, area: HexCell[], view: View, w: number, h: number, now: number, dt: number, still: boolean, held: boolean, job: Job | null): void {
    this.atWork = job?.cells ?? 0;
    if (held && !Number.isNaN(this.x)) return void (this.gliding = false);
    if (job || area.length) [this.idleSince, this.act, this.laying] = [null, null, false];
    if (job || !area.length) this.path = '';
    if (job) return this.build(job, still);
    this.flight = null;
    this.watching = area.length > 0;
    if (!area.length) return this.rest(map, view.k, now, dt, still);
    const { k } = view;
    const shape = queenShape(area, k);
    if (!still) this.phase = (this.phase + dt / (ORBIT_MS * Math.max(1, shape.places.length * 0.7))) % 1;
    const at = along(shape, this.phase);
    let [tx, ty] = still ? [shape.middle[0], shape.middle[1] - ABOVE / k] : [at.x, at.y];
    // What she circles is on screen: she stays on screen too, clear of the buttons.
    const seen = shape.places.some((p) => Math.abs(p.x - view.x * k) - p.hw < w / 2 && Math.abs(p.y - view.y * k) - p.hh < h / 2);
    if (seen && w > INSET * 3 && h > INSET * 4) {
      const px = Math.max(INSET, Math.min(w - INSET, (tx - view.x) * k + w / 2));
      const py = Math.max(80, Math.min(px > w - 270 ? h - 230 : h - 70, (ty - view.y) * k + h / 2));
      [tx, ty] = [(px - w / 2) / k + view.x, (py - h / 2) / k + view.y];
    }
    if (still || Number.isNaN(this.x)) {
      [this.x, this.y, this.angle, this.gliding, this.path, this.off] = [tx, ty, at.angle, false, '', [0, 0]];
      return;
    }
    this.gliding = true;
    // A new shape (places came, moved or went): she carries on from where she is and eases onto it.
    const path = shape.places.map((p) => `${Math.round(p.x / k)},${Math.round(p.y / k)}`).sort().join(' ');
    if (path !== this.path) [this.path, this.off] = [path, [this.x - tx, this.y - ty]];
    const keep = Math.exp(-dt / 700);
    this.off = [this.off[0] * keep, this.off[1] * keep];
    const [dx, dy] = [tx + this.off[0] - this.x, ty + this.off[1] - this.y];
    [this.x, this.y] = [this.x + dx, this.y + dy];
    const look = Math.hypot(dx, dy) * k > 0.2 ? Math.atan2(dy, dx) : at.angle;
    const turn = ((look - this.angle + Math.PI * 3) % TAU) - Math.PI;
    this.angle += turn * (1 - Math.exp(-dt / 300));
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

  /** Flies to the middle of a new cell and spins there, faster and faster until it is full. Reduced motion: she sits. */
  private build(job: Job, still: boolean): void {
    if (still) {
      [this.x, this.y, this.angle, this.gliding, this.flight] = [job.x, job.y, -Math.PI / 2, false, null];
      return;
    }
    if (this.flight?.id !== job.id) {
      const [x, y] = Number.isNaN(this.x) ? [job.x, job.y] : [this.x, this.y];
      const heading = Math.hypot(job.x - x, job.y - y) > 1 ? Math.atan2(job.y - y, job.x - x) : this.angle;
      this.flight = { id: job.id, x, y, heading };
    }
    const from = this.flight;
    const p = job.flown;
    [this.x, this.y] = [from.x + (job.x - from.x) * p, from.y + (job.y - from.y) * p];
    this.angle = from.heading + (p < 1 ? 0 : job.turned);
    this.spin = p < 1 ? 0 : job.speed;
    this.gliding = true;
  }

}
