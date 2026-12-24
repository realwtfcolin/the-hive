// V1.8.2 living honey, the timing: where the drips are and where each drop is in its turn. No drawing and no DOM.
// It runs in fixed steps from one seed, so any moment can be worked out again (notes/Art Brief.md).
import { random } from './ink';

export interface Drip {
  x: number; // left edge of the neck
  width: number;
  length: number; // below the lip
  long: boolean;
}
export type Size = 0 | 1 | 2; // small, medium, large
export type Phase = 'rest' | 'swell' | 'stretch' | 'break' | 'recoil';
export interface Site {
  drip: number;
  phase: Phase;
  from: number; // s
  lasts: number;
  size: Size;
  radius: number;
  thread: number;
  sink: number;
  rand: () => number;
}
export interface Drop {
  site: number;
  born: number;
  size: Size;
  radius: number;
  below: number; // how far under the drip's end it parted
  gone: number; // the share of the height at which it starts to fade
}

export const STEP = 0.05;
export const BREAK_S = 0.12;
export const RECOIL_S = 1.2;
export const GAP_S = 0.7; // at least this between two breaks
export const MAX_AIR = 3;
export const MAX_GROWING = 4;
export const SPLASH_S = 0.9;

const between = (r: () => number, a: number, b: number): number => a + r() * (b - a);

/** Drips from the left with a fixed seed: a wider map adds some at the right and leaves the others alone. */
export function layDrips(w: number): Drip[] {
  const rand = random(2026);
  const list: Drip[] = [];
  for (let x = -10 + between(rand, 16, 60); x < w + 10; ) {
    const width = between(rand, 9, 24);
    const long = rand() < 1 / 3;
    list.push({ x, width, long, length: long ? between(rand, 60, 105) : between(rand, 20, 45) });
    x += width + between(rand, 16, 60);
  }
  return list;
}

/** One drop site about every 110 px, always at the end of a drip. */
export function pickSites(drips: Drip[]): number[] {
  const picked: number[] = [];
  for (let slot = 0, i = 0; i < drips.length; slot++) {
    const at = slot * 110 + 20 + random(slot * 71 + 5)() * 60;
    while (i < drips.length && drips[i].x < at) i++;
    if (i < drips.length) picked.push(i++);
  }
  return picked;
}

/** Distance fallen after `s` seconds. */
export const fallen = (s: number): number => 40 * s + 450 * s * s;

export class Drops {
  t = 0;
  sites: Site[];
  air: Drop[] = [];
  private lastBreak = -GAP_S;

  constructor(readonly drips: Drip[], public height: number) {
    this.sites = pickSites(drips).map((drip, i) => {
      const rand = random(i * 3571 + 17);
      return { drip, phase: 'rest', from: 0, lasts: between(rand, 4.5, 40), size: 0, radius: 0, thread: 0, sink: 0, rand };
    });
    this.sites.forEach((_, i) => this.choose(i));
    // one is already well on its way: it lets go after 2 to 4 seconds
    const first = this.sites[Math.min(1, this.sites.length - 1)];
    if (!first) return;
    const at = between(random(99), 2, 3.8);
    Object.assign(first, { phase: 'stretch', lasts: 2, from: at - 2 });
  }

  /** Every number of a turn, picked anew. Never the size of a neighbor. */
  private choose(i: number): void {
    const s = this.sites[i];
    const taken = [this.sites[i - 1]?.size, this.sites[i + 1]?.size];
    const shares = [0.5, 0.35, 0.15].map((v, n) => (taken.includes(n as Size) ? 0 : v));
    let v = s.rand() * (shares[0] + shares[1] + shares[2]);
    s.size = (v < shares[0] ? 0 : (v -= shares[0]) < shares[1] ? 1 : 2) as Size;
    s.radius = between(s.rand, [3, 5, 8][s.size], [4, 7, 10][s.size]);
    s.thread = between(s.rand, [10, 25, 45][s.size], [20, 40, 70][s.size]);
    s.sink = between(s.rand, 6, 12);
  }

  private go(s: Site, phase: Phase, lasts: number): void {
    Object.assign(s, { phase, lasts, from: this.t });
  }

  private growing = (s: Site | undefined): boolean => !!s && (s.phase === 'swell' || s.phase === 'stretch');

  private step(): void {
    this.t += STEP;
    this.air = this.air.filter((d) => {
      const s = this.t - d.born;
      const y = this.drips[this.sites[d.site].drip].length + d.below + fallen(s);
      if (d.size === 2) return y < this.height - 12 || s < Math.sqrt(this.height / 450) + SPLASH_S;
      return y < this.height * (d.gone + 0.25);
    });
    this.sites.forEach((s, i) => {
      if (this.t - s.from < s.lasts) return;
      if (s.phase === 'rest') {
        if (this.sites.filter(this.growing).length < MAX_GROWING && !this.growing(this.sites[i - 1]) && !this.growing(this.sites[i + 1])) this.go(s, 'swell', between(s.rand, 5, 10));
      } else if (s.phase === 'swell') this.go(s, 'stretch', between(s.rand, 1.6, 3));
      else if (s.phase === 'stretch') {
        if (this.t - this.lastBreak < GAP_S || this.air.length + this.sites.filter((q) => q.phase === 'break').length >= MAX_AIR) return; // it keeps stretching
        this.lastBreak = this.t;
        this.go(s, 'break', BREAK_S);
      } else if (s.phase === 'break') {
        this.air.push({ site: i, born: this.t, size: s.size, radius: s.radius, below: s.sink + s.thread, gone: [0.35, 0.65, 1][s.size] });
        this.go(s, 'recoil', RECOIL_S);
      } else {
        this.choose(i);
        this.go(s, 'rest', between(s.rand, 12, 40));
      }
    });
  }

  /** Forward to the moment `t`. */
  to(t: number): void {
    while (this.t + STEP <= t) this.step();
  }
}

/** How far a drip has jumped up `s` seconds after it let go: up, two swings, rest. */
export const recoil = (s: number, size: Size): number =>
  s >= RECOIL_S ? 0 : -(size === 0 ? 2 : 5) * (1 - s / RECOIL_S) * Math.cos((s / RECOIL_S) * Math.PI * 4);
