// The working bees: one for every Claude Code agent at work, plus visitors for files that something else changed. This is
// where they go; bee-art.ts is how they look. Positions are world units, speeds and distances on screen are pixels.
import type { AgentWork, ChangeItem } from '../app/types';
import { cellXY, HEX_SIZE, type HexCell, type HoneyMap } from '../panes/honeycomb-layout';
import { hash, TAU } from './ink';
import type { Doors } from './hive-shape';
import type { View } from './scene';
import { walkAt } from './walk';

const AT_FILE_MS = 45_000; // after this without a new file, an agent's bee goes round its project
const SIDE_MS = 8_000; // how long a bee stays at a file changed by a script
const WAIT_MS = 1_200; // a change waits this long for an agent to turn out to be its author
const MOST_VISITORS = 4;
const NEAR = 18; // hex radius on screen from which a bee sits on the tile instead of circling it
// Seats on a tile, clear of the name in its middle.
const SEATS = [[0.68, -0.5], [-0.68, -0.5], [0.84, 0.16], [-0.84, 0.16], [0.02, -0.82], [0.44, 0.7]];

export interface Bee {
  id: string;
  agent: AgentWork | null; // null = a visitor
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  seed: number; // 0..1, its own rhythm
  side: { rel: string; until: number } | null; // a file it helps with for a moment
  roam: { rel: string; until: number } | null;
  leaving: boolean;
  landed: boolean; // wings folded
  busy: boolean; // working on a write
  walking: boolean; // about on the cell of its file
  moving: boolean; // its legs, right now
  out: { side: -1 | 1; y: number } | null; // flying off: by which side, and at what height
  way: Array<[number, number]>; // through an entrance of the hive: the points still to pass
}

const EDGE_START = 50; // px beyond the left or right edge: fully out of sight
const EDGE_GONE = 40;
const EDGE_AIM = 120;

interface Goal {
  cell: HexCell | null;
  act: 'write' | 'read' | 'roam';
}

/** The tile for a path, or its nearest folder that is on the map. */
export function tileOf(map: HoneyMap, rel: string): HexCell | null {
  for (let at = rel; ; at = at.includes('/') ? at.slice(0, at.lastIndexOf('/')) : '') {
    const i = map.byRel.get(at);
    if (i != null) return map.cells[i];
    if (!at) return null;
  }
}

const inside = (home: string, rel: string): boolean => !home || rel === home || rel.startsWith(`${home}/`);

export class Swarm {
  readonly bees = new Map<string, Bee>();
  held: string | null = null; // this one stands still, somebody is looking at it
  private changes: Array<{ rel: string; at: number }> = [];
  private recent = new Map<string, number>(); // files agents had in hand lately
  private visits = 0;
  private entries = 0; // arrivals take turns: left, right

  /** Bees at work, without the ones flying off. */
  count(): { all: number; agents: number; ids: string[] } {
    const here = [...this.bees.values()].filter((b) => !b.leaving);
    return { all: here.length, agents: here.filter((b) => b.agent).length, ids: here.map((b) => b.id).sort() };
  }

  /** What each bee at work is doing, for the "Status now" panel. */
  working(): Array<{ id: string; agent: AgentWork | null; side: string | null }> {
    return [...this.bees.values()].filter((b) => !b.leaving).map((b) => ({ id: b.id, agent: b.agent, side: b.side?.rel ?? null }));
  }

  /** The tiles that are being worked on. A bee that goes round its project is at none. */
  places(map: HoneyMap, now: number): HexCell[] {
    return [...this.bees.values()].filter((b) => !b.leaving).flatMap((b) => {
      const rel = b.side && b.side.until > now ? b.side.rel : b.agent?.file && now - b.agent.at < AT_FILE_MS ? b.agent.file : null;
      return (rel !== null && tileOf(map, rel)) || [];
    });
  }

  /** The cells a bee is at, and whether somebody there is writing. */
  marks(map: HoneyMap, now: number): Array<{ cell: HexCell; writing: boolean }> {
    const out = new Map<HexCell, boolean>();
    for (const b of this.bees.values()) {
      if (b.leaving) continue;
      const side = b.side && b.side.until > now ? b.side.rel : null;
      const rel = side ?? (b.agent?.file && now - b.agent.at < AT_FILE_MS ? b.agent.file : null);
      const cell = rel === null ? null : tileOf(map, rel);
      if (cell) out.set(cell, !!out.get(cell) || side !== null || b.agent?.act === 'write');
    }
    return [...out].map(([cell, writing]) => ({ cell, writing }));
  }

  /** Where the bees are: at the places they work on, else where they go round. */
  area(map: HoneyMap, now: number): HexCell[] {
    const places = this.places(map, now);
    return places.length ? places : [...this.bees.values()].flatMap((b) => (!b.leaving && b.roam && tileOf(map, b.roam.rel)) || []);
  }

  /** Pictures a second the bees need now. */
  pace(): number {
    if (this.held) return this.bees.size > 1 ? 30 : 10;
    if (!this.bees.size) return this.changes.length ? 10 : 0;
    return [...this.bees.values()].every((b) => b.landed && !b.walking) ? 10 : 30;
  }

  setAgents(list: AgentWork[], now: number): void {
    const here = new Set(list.map((a) => a.id));
    for (const [id, b] of this.bees) if (b.agent && !here.has(id)) b.leaving = true;
    for (const a of list) {
      if (a.file) this.recent.set(a.file, now);
      const b = this.bees.get(a.id) ?? this.hatch(a.id);
      if (b.agent && a.file && (a.file !== b.agent.file || a.at !== b.agent.at)) b.side = null;
      b.agent = a;
      b.leaving = false;
    }
  }

  /** A file changed on disk. */
  noteChange(item: Pick<ChangeItem, 'path' | 'source'>, now: number): void {
    if (item.source !== 'live' && item.source !== 'rescan') return;
    if (this.changes.length < 12 && !this.changes.some((c) => c.rel === item.path)) this.changes.push({ rel: item.path, at: now });
  }

  private hatch(id: string): Bee {
    const b: Bee = { id, agent: null, x: NaN, y: 0, vx: 0, vy: 0, angle: 1.6, seed: hash(id, 5), side: null, roam: null, leaving: false, landed: false, busy: false, walking: false, moving: false, out: null, way: [] };
    this.bees.set(id, b);
    return b;
  }

  /** Gives every change that no agent made with an edit tool to a bee. */
  private assign(now: number): void {
    for (const [rel, at] of this.recent) if (now - at > 30_000) this.recent.delete(rel);
    this.changes = this.changes.filter((c) => {
      if (now - c.at < WAIT_MS) return true;
      if (this.recent.has(c.rel)) return false;
      const all = [...this.bees.values()];
      const free = (b: Bee): boolean => !b.side || b.side.until - now < SIDE_MS - 2_500;
      // An agent that is running a shell command in that folder most likely wrote it.
      let bee = all.find((b) => b.agent?.shell && b.agent.home !== null && inside(b.agent.home, c.rel) && free(b));
      bee ??= all.find((b) => !b.agent && (b.leaving || free(b)));
      if (!bee && all.filter((b) => !b.agent).length < MOST_VISITORS) bee = this.hatch(`visitor ${this.visits++}`);
      if (!bee) return now - c.at < 20_000;
      bee.side = { rel: c.rel, until: now + SIDE_MS };
      bee.leaving = false;
      return false;
    });
  }

  private goal(b: Bee, map: HoneyMap, now: number): Goal {
    if (b.side && b.side.until > now) return { cell: tileOf(map, b.side.rel), act: 'write' };
    b.side = null;
    const a = b.agent;
    if (!a) {
      b.leaving = true;
      return { cell: null, act: 'roam' };
    }
    if (a.file && now - a.at < AT_FILE_MS) return { cell: tileOf(map, a.file), act: a.act === 'write' ? 'write' : 'read' };
    if (!b.roam || b.roam.until < now || !map.byRel.has(b.roam.rel)) {
      const home = a.home === null ? [] : map.cells.filter((c) => inside(a.home!, c.rel));
      const from = home.length ? home : map.cells;
      b.roam = { rel: from[Math.floor(Math.random() * from.length)].rel, until: now + 5_000 + Math.random() * 4_000 };
    }
    return { cell: tileOf(map, b.roam.rel), act: 'roam' };
  }

  /** Moves every bee. `still` = reduced motion: they sit at their file and do not fly. */
  step(map: HoneyMap, view: View, w: number, h: number, now: number, dt: number, still: boolean, doors?: Doors): void {
    this.assign(now);
    const k = view.k;
    const rs = HEX_SIZE * k;
    const goals = new Map<Bee, Goal>();
    const seated = new Map<HexCell, Bee[]>();
    for (const b of [...this.bees.values()].sort((p, q) => (p.id < q.id ? -1 : 1))) {
      const g = b.leaving ? { cell: null, act: 'roam' as const } : this.goal(b, map, now);
      if (b.leaving && b.id !== this.held && (still || Number.isNaN(b.x) || Math.abs(b.x - view.x) * k > w / 2 + EDGE_GONE)) {
        this.bees.delete(b.id);
        continue;
      }
      goals.set(b, g);
      if (g.cell) (seated.get(g.cell) ?? seated.set(g.cell, []).get(g.cell)!).push(b);
    }

    for (const [b, g] of goals) {
      if (b.id === this.held && !Number.isNaN(b.x)) {
        [b.vx, b.vy, b.moving] = [0, 0, false];
        continue;
      }
      if (Number.isNaN(b.x)) {
        // Flies in from the left or right, with a sideways start so that the way bends.
        const side = this.entries++ % 2 ? 1 : -1;
        [b.x, b.y] = [view.x + (side * (w / 2 + EDGE_START)) / k, view.y + ((b.seed - 0.5) * 0.6 * h) / k];
        [b.vx, b.vy] = [(-side * 300) / k, ((b.y > view.y ? -1 : 1) * 160) / k];
        b.way = [];
        if (doors) {
          // Over the landing board and through the opening; with that entrance out of view, in at its height.
          const door = side < 0 ? doors.left : doors.right;
          if (Math.abs(door.out - view.x) * k < w / 2) {
            b.way = [[door.out, doors.y], [door.in, doors.y]];
          } else {
            b.y = view.y + Math.max(-0.3 * h, Math.min(0.3 * h, (doors.y - view.y) * k)) / k;
            b.vy = ((b.seed < 0.5 ? -1 : 1) * 160) / k;
          }
        }
      }
      if (!b.leaving) {
        if (b.out) [b.out, b.way] = [null, []];
      } else if (!b.out) {
        // Off by the nearer side; a bee near the middle goes by its own.
        const off = (b.x - view.x) * k;
        const side = Math.abs(off) > w * 0.08 ? (off > 0 ? 1 : -1) : b.seed < 0.5 ? -1 : 1;
        const bend = (b.y > view.y ? -1 : 1) * (60 + b.seed * 80);
        b.out = { side, y: view.y + Math.max(-0.4 * h, Math.min(0.4 * h, (b.y - view.y) * k + bend)) / k };
        b.vy += (Math.sign(bend) * 140) / k;
        b.way = [];
        const door = doors && (side < 0 ? doors.left : doors.right);
        if (door && Math.abs(door.out - view.x) * k < w / 2) {
          b.way = [[door.in, doors.y], [door.out, doors.y]];
          b.out.y = doors.y + bend / k;
        } else if (doors) b.out.y = view.y + Math.max(-0.3 * h, Math.min(0.3 * h, (doors.y - view.y) * k)) / k;
      }
      let [tx, ty] = b.out ? [view.x + (b.out.side * (w / 2 + EDGE_AIM)) / k, b.out.y] : [b.x, b.y];
      let [cx, cy] = [tx, ty];
      const near = rs >= NEAR && g.act !== 'roam';
      if (g.cell) {
        [cx, cy] = cellXY(g.cell);
        const all = seated.get(g.cell)!;
        const i = all.indexOf(b);
        if (near) {
          const ring = 1 + Math.floor(i / SEATS.length) * 0.5;
          const [sx, sy] = SEATS[i % SEATS.length];
          [tx, ty] = [cx + sx * ring * HEX_SIZE, cy + sy * ring * HEX_SIZE]; // where it sits with reduced motion
        } else {
          const speed = g.act === 'write' ? 2.1 : g.act === 'read' ? 1.1 : 0.8;
          const a = (still ? 0 : (now / 1000) * speed) + (i / all.length) * TAU + b.seed;
          const r = (g.act === 'write' ? Math.max(15, rs * 0.9) : Math.max(21, rs * 1.1)) + all.length;
          [tx, ty] = [cx + (Math.cos(a) * r) / k, cy + (Math.sin(a) * r * 0.8) / k];
        }
      }
      b.busy = g.act === 'write' && !b.leaving;
      if (still) b.way = [];
      const step = near && g.cell && !still && !b.way.length ? walkAt(b.seed, seated.get(g.cell)!.indexOf(b), now, g.act === 'write') : null;
      if (step) [tx, ty] = [cx + step.x * HEX_SIZE, cy + step.y * HEX_SIZE];
      // Once it is there it keeps to the path exactly; a bee already walking may be a little behind after a slow picture.
      b.walking = !!step && Math.hypot(tx - b.x, ty - b.y) * k < (b.walking ? 40 : 8);
      b.moving = b.walking && step!.moving;
      if (b.walking) {
        [b.x, b.y, b.vx, b.vy, b.landed] = [tx, ty, 0, 0, true];
        const fidget = b.busy && !b.moving ? Math.sin(now / 95) * 0.35 : 0;
        const turned = ((step!.heading + fidget - b.angle + Math.PI * 3) % TAU) - Math.PI;
        b.angle += turned * (1 - Math.exp(-dt / 90));
        continue;
      }
      if (still) {
        [b.x, b.y, b.vx, b.vy, b.landed] = [tx, ty, 0, 0, true];
        b.angle = Math.atan2(cy - ty, cx - tx);
        continue;
      }
      // Steer: fast over long ways, slowing down near the goal. A point of the way is passed without slowing.
      if (b.way.length && Math.hypot(b.way[0][0] - b.x, b.way[0][1] - b.y) * k < 26) b.way.shift();
      const via = b.way[0];
      const [dx, dy] = via ? [via[0] - b.x, via[1] - b.y] : [tx - b.x, ty - b.y];
      const far = Math.hypot(dx, dy) * k;
      const speed = (via ? 380 : Math.min(Math.max(380, far * 1.3), far / 0.22)) / k;
      const turn = 1 - Math.exp(-dt / (via ? 90 : 170));
      const len = Math.hypot(dx, dy) || 1;
      b.vx += ((dx / len) * speed - b.vx) * turn;
      b.vy += ((dy / len) * speed - b.vy) * turn;
      b.x += (b.vx * dt) / 1000;
      b.y += (b.vy * dt) / 1000;
      const going = Math.hypot(b.vx, b.vy) * k;
      b.landed = !via && near && g.act === 'read' && far < 5 && going < 12;
      const want = !via && near && far < 14 ? Math.atan2(cy - b.y, cx - b.x) :Math.atan2(b.vy, b.vx);
      const off = ((want - b.angle + Math.PI * 3) % TAU) - Math.PI;
      if (going > 6 || near) b.angle += off * (1 - Math.exp(-dt / 90));
    }
  }
}
