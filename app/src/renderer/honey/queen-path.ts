// V1.8.4: the closed path the queen flies while bees work: a circle round one place, a figure eight round two,
// a trefoil round three, a four-leaf clover round the four busiest of more. Pure.
import { cellXY, HEX_SIZE, type HexCell } from '../panes/honeycomb-layout';
import { TAU } from './ink';

export const MERGE = 90; // px on screen: bees closer than this are at one place
const BESIDE = 75; // px outside a place
const CLEAR = 70; // px the crossing keeps from every place
const LEAF = 90; // samples a leaf is drawn with
export const STEPS = 240; // samples of the finished path, evenly spaced along it

type P = [number, number];
export interface Place { x: number; y: number; hw: number; hh: number; n: number } // px (world * k)
export interface Shape { pts: P[]; length: number; middle: P; places: Place[] } // world units

/** The places worked on, one per cluster of bees, the busiest first. */
export function placesOf(cells: HexCell[], k: number): Place[] {
  const groups: P[][] = [];
  const mean = (g: P[]): P => [g.reduce((n, p) => n + p[0], 0) / g.length, g.reduce((n, p) => n + p[1], 0) / g.length];
  for (const [x, y] of cells.map((c): P => { const [a, b] = cellXY(c); return [a * k, b * k]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    const near = groups.find((g) => Math.hypot(mean(g)[0] - x, mean(g)[1] - y) < MERGE);
    if (near) near.push([x, y]);
    else groups.push([[x, y]]);
  }
  return groups.map((g) => {
    const xs = g.map((p) => p[0]);
    const ys = g.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: (x1 - x0) / 2 + HEX_SIZE * k, hh: (y1 - y0) / 2 + HEX_SIZE * k, n: g.length };
  }).sort((a, b) => b.n - a.n);
}

/** `cells` = one entry per bee at work, not empty. */
export function queenShape(cells: HexCell[], k: number): Shape {
  const all = placesOf(cells, k);
  const places = all.slice(0, 4);
  let [cx, cy] = [places.reduce((n, p) => n + p.x, 0) / places.length, places.reduce((n, p) => n + p.y, 0) / places.length];
  let raw: P[];
  if (places.length === 1) {
    const { hw, hh } = places[0];
    // Wide enough to pass outside the corners of the place, so she stays off the names inside it.
    const [rx, ry] = [Math.max(hw + BESIDE, hw * 1.42), Math.max(hh + BESIDE, hh * 1.42)];
    raw = Array.from({ length: LEAF * 2 }, (_, i): P => [cx + Math.cos((i / (LEAF * 2)) * TAU) * rx, cy + Math.sin((i / (LEAF * 2)) * TAU) * ry]);
  } else {
    // the crossing must not lie on a place (three in a row): step aside, across the line of the first two
    const side = Math.atan2(places[1].y - places[0].y, places[1].x - places[0].x) + Math.PI / 2;
    for (let i = 0; i < 6 && places.some((p) => Math.hypot(p.x - cx, p.y - cy) < Math.min(CLEAR, MERGE / 2)); i++) [cx, cy] = [cx + Math.cos(side) * 30, cy + Math.sin(side) * 30];
    const leaves = places.map((p) => {
      const [dist, to] = [Math.hypot(p.x - cx, p.y - cy), Math.atan2(p.y - cy, p.x - cx)];
      const around = Math.hypot(p.hw, p.hh) * 0.6;
      return { dist, to, tip: dist + Math.max(BESIDE, dist * 0.42) + around, wide: Math.max(55, dist * 0.4) + around };
    }).sort((a, b) => a.to - b.to);
    for (const p of all.slice(4)) { // the others sit inside her reach
      const [dist, to] = [Math.hypot(p.x - cx, p.y - cy), Math.atan2(p.y - cy, p.x - cx)];
      const turn = (a: number): number => Math.abs(Math.atan2(Math.sin(a - to), Math.cos(a - to)));
      const leaf = leaves.reduce((a, b) => (turn(b.to) < turn(a.to) ? b : a));
      leaf.tip = Math.max(leaf.tip, dist + BESIDE);
    }
    raw = leaves.flatMap(({ to, tip, wide }, n) => {
      const [dx, dy] = [Math.cos(to), Math.sin(to)];
      const hand = leaves.length === 2 && n === 1 ? -1 : 1; // the figure eight crosses over
      return Array.from({ length: LEAF }, (_, i): P => {
        const u = i / LEAF;
        const [out, across] = [Math.sin(Math.PI * u) * tip, -Math.sin(TAU * u) * wide * hand];
        return [cx + dx * out - dy * across, cy + dy * out + dx * across];
      });
    });
    raw = smooth(smooth(raw));
  }
  const { pts, length } = even(raw.map(([x, y]): P => [x / k, y / k]));
  return { pts, length, middle: [cx / k, cy / k], places };
}

/** Rounds the turns where one leaf leads into the next. */
function smooth(pts: P[]): P[] {
  const [half, n] = [6, pts.length];
  return pts.map((_, i): P => {
    let [x, y] = [0, 0];
    for (let j = -half; j <= half; j++) {
      const p = pts[(i + j + n) % n];
      [x, y] = [x + p[0], y + p[1]];
    }
    return [x / (half * 2 + 1), y / (half * 2 + 1)];
  });
}

/** The same closed line in STEPS points an equal way apart, so her speed is steady. */
function even(raw: P[]): { pts: P[]; length: number } {
  const at = [0];
  for (let i = 1; i <= raw.length; i++) {
    const [a, b] = [raw[i - 1], raw[i % raw.length]];
    at.push(at[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = at[raw.length];
  let i = 0;
  const pts = Array.from({ length: STEPS }, (_, s): P => {
    const d = (s / STEPS) * length;
    while (at[i + 1] < d) i++;
    const [a, b, t] = [raw[i], raw[(i + 1) % raw.length], (d - at[i]) / (at[i + 1] - at[i] || 1)];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
  return { pts, length };
}

/** `n` cells far apart from each other. */
export function spread(cells: HexCell[], n: number): HexCell[] {
  const out = cells.slice(0, 1);
  const gap = (c: HexCell): number => Math.min(...out.map((o) => Math.hypot(cellXY(o)[0] - cellXY(c)[0], cellXY(o)[1] - cellXY(c)[1])));
  while (out.length && out.length < Math.min(n, cells.length)) out.push(cells.reduce((a, b) => (gap(b) > gap(a) ? b : a)));
  return out;
}

/** For the ui-smoke: the whole path as one dashed line, with a ring on every place it goes round. */
export function drawPath(g: CanvasRenderingContext2D, cells: HexCell[], view: { x: number; y: number; k: number }, w: number, h: number): void {
  const { pts, places } = queenShape(cells, view.k);
  const at = (x: number, y: number): P => [(x - view.x) * view.k + w / 2, (y - view.y) * view.k + h / 2];
  g.save();
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2;
  g.setLineDash([8, 5]);
  g.beginPath();
  for (const p of pts) g.lineTo(...at(...p));
  g.closePath();
  g.stroke();
  g.setLineDash([]);
  for (const p of places) {
    g.beginPath();
    g.arc(...at(p.x / view.k, p.y / view.k), 8, 0, TAU);
    g.stroke();
  }
  g.restore();
}

/** Where `phase`(0..1 round the path) is, and the way it goes there. */
export function along({ pts }: Shape, phase: number): { x: number; y: number; angle: number } {
  const f = (((phase % 1) + 1) % 1) * pts.length;
  const i = Math.floor(f) % pts.length;
  const [a, b, t] = [pts[i], pts[(i + 1) % pts.length], f - Math.floor(f)];
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}
