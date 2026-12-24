// Which new files the queen builds a cell for, and how far each cell is. Pure (times are passed in); the drawing is in
// build-art.ts. A cell is built when a file was announced as created AND a cell for it appeared on the map: files there
// at start are never announced, and a moved or renamed file is announced as renamed.
import type { ChangeItem } from '../app/types';

export const FLIGHT_MS = [500, 1_200] as const;
export const WALLS_MS = 1_200;
export const HONEY_MS = 400;
export const WAIT_MS = 3_000; // a cell she has not reached by then builds itself
export const HOLD_MS = 6_000; // a file with a twin: the old one may still go (the watcher waits 5 s for that)
const PAIR_MS = 10_000; // the announcement and the new cell must come this close together
const BURST = 3;
const ALL_MS = 2_500;
const STAGGER_MS = 60;
const REACH = 70; // world units: cells this near to each other are one group
export const SPIN = [1.5, 10] as const; // rad/s when she arrives and when the cell is done; slow enough not to flicker

export interface NewCell {
  rel: string;
  folder: boolean;
  x: number; // world units
  y: number;
}
interface Site extends NewCell {
  made: number;
  start: number | null; // when its walls begin
}
/** Where the queen is wanted. */
export interface Job {
  id: number;
  x: number;
  y: number;
  flown: number; // 0..1, eased
  turned: number; // radians she has spun since she arrived
  speed: number; // rad/s, rising with the build
  cells: number;
}
interface Visit {
  id: number;
  x: number;
  y: number;
  left: number;
  arrive: number;
  done: number; // when the last of her cells is full
  rels: string[];
}

const ease = (p: number): number => 1 - (1 - p) ** 3;

/** The largest set of cells that hang together. */
function largest(sites: Site[]): Site[] {
  const rest = new Set(sites);
  let best: Site[] = [];
  while (rest.size) {
    const group = [rest.values().next().value!];
    rest.delete(group[0]);
    for (let i = 0; i < group.length; i++) {
      for (const s of rest) if (Math.hypot(s.x - group[i].x, s.y - group[i].y) <= REACH) (group.push(s), rest.delete(s));
    }
    if (group.length > best.length) best = group;
  }
  return best;
}

export class Builds {
  private readonly announced = new Map<string, number>();
  private readonly held = new Set<string>(); // announced with a twin
  private readonly fresh = new Map<string, NewCell & { at: number }>();
  private readonly sites = new Map<string, Site>();
  private visit: Visit | null = null;
  private visits = 0;

  get count(): number {
    return this.sites.size;
  }
  get rels(): string[] {
    return [...this.sites.keys()];
  }
  /** The cells she is at or on her way to. */
  get visiting(): string[] {
    return this.visit?.rels.filter((r) => this.sites.has(r)) ?? [];
  }

  clear(): void {
    this.sites.clear();
    this.announced.clear();
    this.held.clear();
    this.fresh.clear();
    this.visit = null;
  }

  note(item: Pick<ChangeItem, 'kind' | 'path' | 'from' | 'source' | 'twin'>, now: number): void {
    if (item.source !== 'live' && item.source !== 'rescan') return;
    if (item.kind === 'created') {
      this.announced.set(item.path, now);
      if (item.twin) this.held.add(item.path);
      else this.held.delete(item.path);
      this.match(now);
    } else if (item.kind !== 'modified') {
      for (const rel of [item.path, item.from]) if (rel) (this.announced.delete(rel), this.sites.delete(rel));
    }
  }

  /** Cells that the map did not have before. */
  appeared(cells: NewCell[], now: number): void {
    for (const c of cells) this.fresh.set(c.rel, { ...c, at: now });
    this.match(now);
  }

  private match(now: number): void {
    for (const [rel, at] of this.announced) if (now - at > PAIR_MS) this.announced.delete(rel);
    for (const [rel, c] of this.fresh) {
      if (now - c.at > PAIR_MS) {
        this.fresh.delete(rel);
        continue;
      }
      // A new folder has no event of its own: a new file inside it speaks for it.
      const said = c.folder ? [...this.announced.keys()].some((a) => a === rel || a.startsWith(`${rel}/`)) : this.announced.has(rel);
      if (!said) continue;
      this.fresh.delete(rel);
      this.sites.set(rel, { rel, folder: c.folder, x: c.x, y: c.y, made: now + (this.held.delete(rel) ? HOLD_MS : 0), start: null }); // `made` = from when she may go
    }
  }

  /** Moves the work on and says where the queen should be. `from` = where she is, `k` = px per world unit. */
  step(now: number, from: { x: number; y: number }, k: number): Job | null {
    for (const [rel, s] of this.sites) if (s.start !== null && now >= s.start + WALLS_MS + HONEY_MS) this.sites.delete(rel);
    if (this.visit && !this.visit.rels.some((r) => this.sites.has(r))) this.visit = null;
    const waiting = [...this.sites.values()].filter((s) => s.start === null && now >= s.made);
    if (!this.visit && waiting.length) this.visit = this.plan(waiting, now, from, k);
    for (const s of waiting) if (s.start === null && now - s.made >= WAIT_MS) s.start = now;
    const v = this.visit;
    if (!v) return null;
    const flown = v.arrive > v.left ? ease(Math.max(0, Math.min(1, (now - v.left) / (v.arrive - v.left)))) : 1;
    const long = Math.max(1, v.done - v.arrive);
    const t = Math.max(0, Math.min(long, now - v.arrive));
    const speed = SPIN[0] + ((SPIN[1] - SPIN[0]) * t) / long;
    const turned = (((SPIN[0] + speed) / 2) * t) / 1000; // the speed rises evenly, so the mean of both ends
    return { id: v.id, x: v.x, y: v.y, flown, turned, speed, cells: this.sites.size };
  }

  private plan(waiting: Site[], now: number, from: { x: number; y: number }, k: number): Visit {
    const far = (s: { x: number; y: number }): number => Math.hypot(s.x - from.x, s.y - from.y) || 0;
    const burst = waiting.length >= BURST;
    const group = burst ? largest(waiting) : [waiting.reduce((a, b) => (far(b) < far(a) ? b : a))];
    const x = group.reduce((n, s) => n + s.x, 0) / group.length;
    const y = group.reduce((n, s) => n + s.y, 0) / group.length;
    const flight = Math.max(FLIGHT_MS[0], Math.min(FLIGHT_MS[1], FLIGHT_MS[0] + far({ x, y }) * k));
    const arrive = now + flight;
    if (burst) {
      const step = Math.min(STAGGER_MS, (ALL_MS - WALLS_MS - HONEY_MS) / Math.max(1, waiting.length - 1));
      group.forEach((s, i) => (s.start = arrive + i * step));
      waiting.filter((s) => !group.includes(s)).forEach((s, i) => (s.start = now + i * step)); // without her
    } else group[0].start = Math.min(arrive, group[0].made + WAIT_MS); // she may be late
    const done = Math.max(...group.map((s) => s.start!)) + WALLS_MS + HONEY_MS;
    return { id: ++this.visits, x, y, left: now, arrive, done, rels: group.map((s) => s.rel) };
  }

  /** How far a cell is: walls drawn (0..6 edges) and honey in it (0..1). Null = an ordinary tile. */
  progress(rel: string, now: number): { walls: number; honey: number } | null {
    const s = this.sites.get(rel);
    if (!s) return null;
    const t = s.start === null ? 0 : Math.max(0, now - s.start);
    return { walls: Math.min(6, (t / WALLS_MS) * 6), honey: Math.max(0, Math.min(1, (t - WALLS_MS) / HONEY_MS)) };
  }
}
