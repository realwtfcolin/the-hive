// The heat map: the same tiles in black and white, coloured from yellow over orange to red by how often they changed.
// Zoomed out a whole folder has one colour, zoomed in every file has its own.
import { HEX_SIZE, type HexCell, type HoneyMap } from '../panes/honeycomb-layout';
import { hexTrace } from './ink';
import { onScreen, TILE, type Scene, type Shot } from './scene';
import { tileOf } from './swarm';

type Ctx = CanvasRenderingContext2D;
export const FILE_TOP = 25; // this many changes in a file is as red as it gets
export const FOLDER_TOP = 200;
const STOPS = ['#ffe45c', '#ffb02e', '#ff7a1f', '#f23a22'];

/** 0 = no changes, just above 0 = one change, 1 = `top` or more. Every step is a few times more changes than the last. */
export const heatOf = (n: number, top: number): number => (n <= 0 ? 0 : Math.max(0.001, Math.min(1, Math.log(n) / Math.log(top))));

/** Yellow, orange, red for t = 0..1. */
export function heatColour(t: number): string {
  const at = Math.max(0, Math.min(1, t)) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(at));
  const [a, b] = [STOPS[i], STOPS[i + 1]].map((h) => [1, 3, 5].map((j) => parseInt(h.slice(j, j + 2), 16)));
  return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * (at - i))).join()})`;
}

export interface Heat {
  cells: Map<HexCell, number>; // changes per file; what was deleted counts for the folder it was in
  combs: number[]; // changes per folder, its own files together
}
export function spreadHeat(map: HoneyMap, counts: ReadonlyArray<readonly [string, number]>): Heat {
  const cells = new Map<HexCell, number>();
  const combs = map.combs.map(() => 0);
  for (const [rel, n] of counts) {
    const c = tileOf(map, rel);
    if (!c) continue;
    cells.set(c, (cells.get(c) ?? 0) + n);
    combs[c.comb] += n;
  }
  return { cells, combs };
}

/** Takes the colour out of a finished layer. */
export function toGrey(g: Ctx, spare: HTMLCanvasElement, light: number): void {
  const { canvas } = g;
  [spare.width, spare.height] = [canvas.width, canvas.height];
  const s = spare.getContext('2d')!;
  s.filter = `grayscale(1) brightness(${light})`;
  s.drawImage(canvas, 0, 0);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.drawImage(spare, 0, 0);
  g.restore();
}

export function drawHeat(g: Ctx, sc: Scene, s: Shot, heat: Heat): void {
  const rs = HEX_SIZE * s.view.k;
  const near = Math.max(0, Math.min(1, (rs - 13) / 8)); // 0 = one colour per folder, 1 = one per file
  const paint = (c: HexCell, t: number, a: number): void => {
    if (t <= 0 || a <= 0) return;
    const [x, y] = onScreen(s, c);
    if (x < -rs || y < -rs || x > s.w + rs || y > s.h + rs) return;
    hexTrace(g, x, y, rs * TILE, 0.06);
    g.fillStyle = heatColour(t);
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = a;
    g.fill();
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = a * 0.7;
    g.fill();
  };
  for (const c of sc.map.cells) {
    const folder = heatOf(heat.combs[c.comb], FOLDER_TOP);
    const own = c === sc.map.cells[sc.map.combs[c.comb].cells[0]] ? folder : heatOf(heat.cells.get(c) ?? 0, FILE_TOP);
    paint(c, folder, 1 - near);
    paint(c, own, near);
  }
  g.globalAlpha = 1;
}
