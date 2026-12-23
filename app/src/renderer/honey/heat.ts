// The heat map: the same tiles as a thermal camera would see them. No changes = cold blue, then magenta, orange, yellow and
// nearly white by how often they changed; the hive behind them is colder still.
// Zoomed out a whole folder has one colour, zoomed in every file has its own.
import { HEX_SIZE, type HexCell, type HoneyMap } from '../panes/honeycomb-layout';
import { hexTrace } from './ink';
import { alphaOf, onScreen, pickedProject, TILE, type Scene, type Shot } from './scene';
import { tileOf } from './swarm';

type Ctx = CanvasRenderingContext2D;
export const FILE_TOP = 25; // this many changes in a file is as hot as it gets
export const FOLDER_TOP = 200;
export const COLD = '#3c3fae'; // mirrored in design/tokens.css, where the contrast check reads them
export const STOPS = ['#b81aa6', '#ef3b5d', '#ff9320', '#ffe14d', '#fff6bf'];
const DEEP = '#4a36c0'; // the old comb and the honey behind the tiles
type Rgb = [number, number, number];
const rgb = (h: string): Rgb => [1, 3, 5].map((j) => parseInt(h.slice(j, j + 2), 16)) as Rgb;
const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, j) => Math.round(v + (b[j] - v) * t)) as Rgb;
const css = (c: Rgb): string => `rgb(${c.join()})`;

/** 0 = no changes, just above 0 = one change, 1 = `top` or more. Every step is a few times more changes than the last. */
export const heatOf = (n: number, top: number): number => (n <= 0 ? 0 : Math.max(0.001, Math.min(1, Math.log(n) / Math.log(top))));

/** Magenta to nearly white for t = 0..1. */
function warmth(t: number): Rgb {
  const at = Math.max(0, Math.min(1, t)) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(at));
  return mix(rgb(STOPS[i]), rgb(STOPS[i + 1]), at - i);
}
export const heatColour = (t: number): string => css(warmth(t));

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

/** Gives a finished layer new colours: its light and dark stay, its hues come from `colours`, which has to fill the layer. */
function recolour(g: Ctx, spare: HTMLCanvasElement, light: number, colours: () => void): void {
  const { canvas } = g;
  [spare.width, spare.height] = [canvas.width, canvas.height];
  const s = spare.getContext('2d')!;
  s.filter = `grayscale(1) brightness(${light})`;
  s.drawImage(canvas, 0, 0);
  g.globalAlpha = 1;
  colours();
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.drawImage(spare, 0, 0);
  g.globalCompositeOperation = 'destination-in'; // what was see-through is so again
  g.drawImage(spare, 0, 0);
  g.restore();
}
const flat = (g: Ctx, s: Shot, colour: string): void => {
  g.fillStyle = colour;
  g.fillRect(0, 0, s.w, s.h);
};

/** Share of each file's own colour in its tile: 0 = one colour per folder (far out), 1 = one per file (close up). */
const nearness = (s: Shot): number => Math.max(0, Math.min(1, (HEX_SIZE * s.view.k - 13) / 8));
function colourOf(c: HexCell, sc: Scene, heat: Heat, near: number): Rgb {
  const { combs, cells } = sc.map;
  const warm = (t: number): Rgb => (t > 0 ? warmth(t) : rgb(COLD));
  const folder = warm(heatOf(heat.combs[c.comb], FOLDER_TOP));
  return near === 0 || c === cells[combs[c.comb].cells[0]] ? folder : mix(folder, warm(heatOf(heat.cells.get(c) ?? 0, FILE_TOP)), near);
}

/** Dark or white, whichever reads better on that tile. */
export function inkOn(c: Rgb): string {
  const [r, g, b] = c.map((v) => ((v * 0.92) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.19 ? '#140b00' : '#ffffff';
}
export const inkFor = (sc: Scene, heat: Heat) => (c: HexCell): string => inkOn(colourOf(c, sc, heat, 1));

/** Turns the three finished layers into the thermal picture. */
export function toThermal(back: Ctx, tiles: Ctx, text: Ctx, spare: HTMLCanvasElement, sc: Scene, s: Shot, heat: Heat): void {
  recolour(back, spare, 0.95, () => flat(back, s, DEEP));
  recolour(text, spare, 1, () => flat(text, s, '#ece8ff'));
  const rs = HEX_SIZE * s.view.k;
  const near = nearness(s);
  const cold = css(rgb(COLD));
  const warm: Array<[HexCell, number, number, string]> = [];
  if (s.grow === Infinity) {
    for (const c of sc.map.cells) {
      const [x, y] = onScreen(s, c);
      if (x < -rs || y < -rs || x > s.w + rs || y > s.h + rs) continue;
      const colour = css(colourOf(c, sc, heat, near));
      if (colour !== cold) warm.push([c, x, y, colour]);
    }
  }
  const fill = ([, x, y, colour]: (typeof warm)[number]): void => {
    hexTrace(tiles, x, y, rs * TILE + 0.5, 0.06);
    tiles.fillStyle = colour;
    tiles.fill();
  };
  recolour(tiles, spare, 1.18, () => {
    flat(tiles, s, cold);
    warm.forEach(fill);
  });
  const project = pickedProject(sc, s);
  for (const w of warm) {
    tiles.globalAlpha = 0.34 * alphaOf(w[0], s, project) ** 2; // warm tiles shine through their own pattern
    fill(w);
  }
  tiles.globalAlpha = 1;
}
