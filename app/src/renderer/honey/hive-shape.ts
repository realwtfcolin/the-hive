// V1.9.0: the size and shape of the hive that the honeycomb hangs in (notes/Art Brief.md). Pure numbers, no drawing.
// World coordinates, y down. u = (x - cx) / a, v = (y - cy) / b.
import { HEX_SIZE, type Box } from '../panes/honeycomb-layout';

export interface Hive { cx: number; cy: number; a: number; b: number }

const P = 2.5; // the soft barrel
const BULGE = 0.06; // fuller at the bottom
const ROOM = 3 * HEX_SIZE; // the tile itself and two radii of room
const LEAST = 14 * HEX_SIZE;
const STEP = 1.03;
const [SLIM, BROAD] = [0.68, 0.82]; // width to height: always taller than wide (V1.10.0)
const AROUND = Array.from({ length: 12 }, (_, i) => [Math.cos((i * Math.PI) / 6) * ROOM, Math.sin((i * Math.PI) / 6) * ROOM] as const);

export const thickness = (h: Hive): number => 0.13 * Math.min(h.a, h.b);

export function inCavity(h: Hive, x: number, y: number): boolean {
  const v = (y - h.cy) / h.b;
  return Math.abs((x - h.cx) / h.a / (1 + BULGE * v)) ** P + Math.abs(v) ** P <= 1;
}

/** A point of the outline with half-axes (a, b), at an angle: 0 = right, a quarter turn = bottom. */
export function rimPoint(h: Hive, a: number, b: number, angle: number): [number, number] {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const v = Math.sign(s) * Math.abs(s) ** (2 / P);
  return [h.cx + a * Math.sign(c) * Math.abs(c) ** (2 / P) * (1 + BULGE * v), h.cy + b * v];
}

/** v of the ceiling (-1 at the middle) above the place u. */
export function ceilingAt(u: number): number {
  let v = -1;
  for (let i = 0; i < 3; i++) v = -(Math.max(0, 1 - Math.abs(u / (1 + BULGE * v)) ** P) ** (1 / P));
  return v;
}

/** The smallest hive round tiles with these centres. */
export function hiveFor(centres: ReadonlyArray<readonly [number, number]>): Hive {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of centres) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  if (!centres.length) [x0, y0, x1, y1] = [0, 0, 0, 0];
  const ratio = Math.max(SLIM, Math.min(BROAD,(x1 - x0 + Math.sqrt(3) * HEX_SIZE) / (y1 - y0 + 2 * HEX_SIZE)));
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const at = (b: number): Hive => ({ cx: mx, cy: my - 0.03 * b, a: b * ratio, b });
  const holds = (h: Hive): boolean =>
    centres.every(([x, y]) => AROUND.every(([dx, dy]) => {
      const v = (y + dy - h.cy) / h.b;
      return v >= -0.86 && v <= 0.92 && inCavity(h, x + dx, y + dy);
    }));
  let [lo, hi] = [LEAST, LEAST];
  while (!holds(at(hi))) [lo, hi] = [hi, hi * 2];
  for (let i = 0; i < 24 && hi - lo > 0.5; i++) {
    const mid = (lo + hi) / 2;
    if (holds(at(mid))) hi = mid;
    else lo = mid;
  }
  return at(hi);
}

/** Grows in steps of 3% and shrinks only when two steps too big, so one file rarely changes it. */
export function nextHive(centres: ReadonlyArray<readonly [number, number]>, prev: Hive | null): Hive {
  const need = hiveFor(centres);
  const stepped = STEP ** Math.ceil(Math.log(need.b) / Math.log(STEP) - 1e-9);
  const keep = prev && prev.b >= need.b && prev.b <= stepped * STEP * 1.0001;
  const b = keep ? prev.b : stepped;
  const ratio = need.a / need.b;
  // The bigger hive holds them for any width to height ratio near the old one; a new ratio is taken only when it still fits.
  const next = { cx: need.cx, cy: need.cy + 0.03 * need.b - 0.03 * b, a: b * ratio, b };
  return centres.every(([x, y]) => inCavity(next, x, y)) ? next : need;
}

/** The shell, both landing boards, the branch and the mount. */
export function hiveBox(h: Hive): Box {
  const t = thickness(h);
  const half = Math.max((h.a + t) * 1.07, h.a + t + 0.13 * h.a);
  return { x0: h.cx - half, x1: h.cx + half, y0: h.cy - (h.b + t) - 0.16 * h.b, y1: h.cy + h.b + t + 0.07 * h.b };
}

export interface Door { out: number; in: number } // x of the landing board's end and of the inner end of the opening
export interface Doors { y: number; left: Door; right: Door }

export function doorsOf(h: Hive): Doors {
  const out = (h.a + thickness(h)) * 1.007 + 0.12 * h.a;
  return { y: h.cy + 0.12 * h.b, left: { out: h.cx - out, in: h.cx - h.a * 0.93 }, right: { out: h.cx + out, in: h.cx + h.a * 0.93 } };
}

export const mixHive = (p: Hive, q: Hive, t: number): Hive => ({
  cx: p.cx + (q.cx - p.cx) * t,
  cy: p.cy + (q.cy - p.cy) * t,
  a: p.a + (q.a - p.a) * t,
  b: p.b + (q.b - p.b) * t,
});
