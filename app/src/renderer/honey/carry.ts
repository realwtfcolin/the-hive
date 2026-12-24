// Moved files being carried to their new cell (V1.7.2). Pure (times are passed in); the drawing is in carry-art.ts.
// A move is planned once both ends are known: where the old cell was (kept when it leaves the map) and where the new one is.
export const CARRY_MS = 2_600;
export const FLIP_MS = 600;
export const STILL_MS = 1_800; // reduced motion: only a highlight at both ends
export const LIFT = [0.27, 0.36] as const; // shares of CARRY_MS: she reaches the old cell, then has it in the air
export const SET = 0.84; // it lies in its new place
const WAIT_MS = 8_000;
const BEES = 3;

export interface Spot {
  x: number; // world units
  y: number;
}
export interface Place<L> extends Spot {
  look: L;
}
export interface Carried<L> {
  from: string;
  to: string;
  look: L;
  exact: boolean; // the new file has its own cell (not inside a folded folder)
}
export interface Carry<L> {
  kind: 'fly' | 'flip' | 'still';
  t0: number;
  ms: number;
  from: Spot;
  to: Spot;
  items: Array<Carried<L>>;
}
export type Find<L> = (rel: string) => (Place<L> & { exact: boolean }) | null;

interface Ready<L> extends Carried<L> {
  a: Spot;
  b: Spot;
}

const dirOf = (rel: string): string[] => rel.split('/').slice(0, -1);
const mean = (at: Spot[]): Spot => ({ x: at.reduce((n, p) => n + p.x, 0) / at.length, y: at.reduce((n, p) => n + p.y, 0) / at.length });

/** The two folders that differ: a moved folder gives the same pair for everything inside it. */
function route(from: string, to: string): string {
  const [a, b] = [dirOf(from), dirOf(to)];
  while (a.length && b.length && a[a.length - 1] === b[b.length - 1]) (a.pop(), b.pop());
  return `${a.join('/')}>${b.join('/')}`;
}

export class Carries<L> {
  private waiting: Array<{ from: string; to: string; at: number }> = [];
  private readonly gone = new Map<string, Place<L> & { at: number }>();
  private readonly fresh = new Map<string, number>(); // folder cells that have only just come into the map
  list: Array<Carry<L>> = [];

  /** A folder cell has come into the map: it stays empty while what is moving into it is on the way. */
  opened(folder: string, now: number): void {
    this.fresh.set(folder, now);
  }

  get count(): number {
    return this.list.length;
  }

  note(from: string, to: string, now: number): void {
    // Moved on before the map ever showed the middle place: one move from the first to the last.
    const first = this.waiting.find((w) => w.to === from && !this.gone.has(from));
    if (first) this.waiting.splice(this.waiting.indexOf(first), 1);
    const start = first?.from ?? from;
    if (start !== to) this.waiting.push({ from: start, to, at: now });
  }

  /** A cell has left the map. */
  lost(rel: string, was: Place<L>, now: number): void {
    this.gone.set(rel, { ...was, at: now });
  }

  /** Starts every move whose two ends are known. True if something new is under way. */
  plan(now: number, find: Find<L>, still: boolean): boolean {
    for (const [rel, g] of this.gone) if (now - g.at > WAIT_MS) this.gone.delete(rel);
    const ready: Array<Ready<L>> = [];
    let redirected = false;
    this.waiting = this.waiting.filter((w) => {
      const [a, b] = [this.gone.get(w.from), find(w.to)];
      if (!a || !b) return now - w.at <= WAIT_MS;
      this.gone.delete(w.from);
      const item = { from: w.from, to: w.to, look: a.look, exact: b.exact };
      if (!still && this.redirect(item, b, now)) return (redirected = true), false;
      ready.push({ ...item, a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y } });
      return false;
    });
    if (!ready.length) return redirected;
    const add = (kind: Carry<L>['kind'], items: Array<Ready<L>>): void => {
      this.list.push({ kind, t0: now, ms: kind === 'fly' ? CARRY_MS : kind === 'flip' ? FLIP_MS : STILL_MS, from: mean(items.map((i) => i.a)), to: mean(items.map((i) => i.b)), items: items.map(({ from, to, look, exact }) => ({ from, to, look, exact })) });
    };
    const flights = new Map<string, Array<Ready<L>>>();
    for (const r of ready) {
      const inPlace = dirOf(r.from).join('/') === dirOf(r.to).join('/');
      if (still || inPlace) add(still ? 'still' : 'flip', [r]);
      else {
        const key = route(r.from, r.to);
        const g = flights.get(key);
        if (g) g.push(r);
        else flights.set(key, [r]);
      }
    }
    // A few bees at most: the smallest loads share the last one.
    const loads = [...flights.values()].sort((a, b) => b.length - a.length);
    if (loads.length > BEES) loads.splice(BEES - 1, loads.length, loads.slice(BEES - 1).flat());
    for (const load of loads) add('fly', load);
    return true;
  }

  /** Moved again while still being carried: the same bee goes on to the newest place with it. */
  private redirect(item: Carried<L>, to: Spot, now: number): boolean {
    for (const c of this.list) {
      const p = (now - c.t0) / c.ms;
      const i = c.items.findIndex((x) => x.to === item.from);
      if (c.kind !== 'fly' || p >= SET || i < 0) continue;
      const [old] = c.items.splice(i, 1);
      if (!c.items.length) this.list.splice(this.list.indexOf(c), 1);
      const held = p >= LIFT[1];
      this.list.push({ kind: 'fly', ms: CARRY_MS, t0: held ? now - CARRY_MS * LIFT[1] : c.t0, from: held ? flight(c.from, c.to, p).bee : c.from, to: { x: to.x, y: to.y }, items: [{ ...item, from: old.from }] });
      return true;
    }
    return false;
  }

  step(now: number): void {
    this.list = this.list.filter((c) => now - c.t0 < c.ms);
  }

  clear(): void {
    this.list = [];
    this.waiting = [];
    this.gone.clear();
    this.fresh.clear();
  }

  /** Was this cell picked up? Then it must not also fade out where it was. */
  takes(rel: string): boolean {
    return this.list.some((c) => c.kind !== 'still' && c.items.some((i) => i.from === rel));
  }

  /** New cells that are still on their way: the map leaves them empty. */
  hidden(now: number): string[] {
    const coming = this.waiting.filter((w) => now - w.at <= WAIT_MS).map((w) => w.to); // the old tile is still on the map
    const files = coming.concat(this.list.flatMap((c) => (c.kind === 'still' || (c.kind === 'fly' && now - c.t0 >= c.ms * SET) ? [] : c.items.filter((i) => i.exact).map((i) => i.to))));
    for (const [folder, at] of this.fresh) if (now - at > WAIT_MS) this.fresh.delete(folder);
    return files.concat([...this.fresh.keys()].filter((f) => files.some((to) => to.startsWith(`${f}/`))));
  }

  /** Both ends of every move, for snap to action. */
  ends(): Spot[] {
    return this.list.flatMap((c) => [c.from, c.to]);
  }
}

const ease = (p: number): number => {
  const t = Math.max(0, Math.min(1, p));
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
};
const between = (a: Spot, b: Spot, t: number): Spot => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Where the bee of a flight is, and where the cells are: 'there' = still in the old place, 'held', or 'down'. */
export function flight(from: Spot, to: Spot, p: number): { bee: Spot; load: 'there' | 'held' | 'down'; heading: number; fade: number } {
  const start = { x: from.x - 50, y: from.y - 70 };
  const away = { x: to.x + 45, y: to.y - 60 };
  const aim = (a: Spot, b: Spot): number => Math.atan2(b.y - a.y, b.x - a.x);
  if (p < LIFT[0]) return { bee: between(start, from, ease(p / LIFT[0])), load: 'there', heading: aim(start, from), fade: 1 };
  if (p < LIFT[1]) return { bee: from, load: 'held', heading: aim(from, to), fade: 1 };
  if (p < SET) return { bee: between(from, to, ease((p - LIFT[1]) / (SET - LIFT[1]))), load: 'held', heading: aim(from, to), fade: 1 };
  const t = Math.min(1, (p - SET) / (1 - SET));
  return { bee: between(to, away, t * t), load: 'down', heading: aim(to, away), fade: 1 - t };
}
