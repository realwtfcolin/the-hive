// A file was changed: its border runs outwards from the tile and fades, again and again for a short while. Zoomed out, the
// border of its folder does the same. With reduced motion the border just stays lit for that time.
import { HEX_SIZE, type HoneyMap } from '../panes/honeycomb-layout';
import type { Spot } from './activity';
import { hash, hexTrace } from './ink';
import { onScreen, sectionOutline, TILE, toScreen, type Scene, type Shot } from './scene';

type Ctx = CanvasRenderingContext2D;
const EVERY_MS = 1_700;
const DARK = '#2a1200';
const LIGHT = '#fff6d2';

const paths = new WeakMap<HoneyMap, Map<number, Path2D>>();
function combPath(m: HoneyMap, comb: number): Path2D {
  const mine = paths.get(m) ?? paths.set(m, new Map()).get(m)!;
  return mine.get(comb) ?? mine.set(comb, sectionOutline(m, comb)).get(comb)!;
}

/** The border of a folder, `out` pixels further out than it is. */
function folderRing(g: Ctx, sc: Scene, s: Shot, comb: number, out: number, a: number, width: number): void {
  const b = sc.place.combs[comb];
  const [cx, cy] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  const half = (Math.max(b.x1 - b.x0, b.y1 - b.y0) / 2) * s.view.k;
  const k = s.view.k * (1 + out / Math.max(8, half));
  const [x, y] = toScreen(s.view, s.w, s.h, cx, cy);
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.translate(-cx, -cy);
  g.lineCap = 'round';
  for (const [colour, w] of [[DARK, width + 3], [LIGHT, width]] as const) {
    g.globalAlpha = a * (colour === DARK ? 0.4 : 1);
    g.strokeStyle = colour;
    g.lineWidth = w / k;
    g.stroke(combPath(sc.map, comb));
  }
  g.restore();
}
function tileRing(g: Ctx, x: number, y: number, r: number, a: number, width: number): void {
  hexTrace(g, x, y, r, 0.06);
  for (const [colour, w] of [[DARK, width + 3], [LIGHT, width]] as const) {
    g.globalAlpha = a * (colour === DARK ? 0.4 : 1);
    g.strokeStyle = colour;
    g.lineWidth = w;
    g.stroke();
  }
}

export function drawRings(g: Ctx, sc: Scene, s: Shot, spots: Spot[], now: number, still: boolean): void {
  if (s.grow < Infinity) return;
  const rs = HEX_SIZE * s.view.k;
  const near = Math.max(0, Math.min(1, (rs - 14) / 10)); // 0 = far out, 1 = close enough to see single files
  /** Two borders on their way out, half a beat apart: how far (0..1) and how strong. */
  const beats = (key: string): Array<[number, number]> =>
    [0, 0.5].map((d) => {
      const p = (now / EVERY_MS + hash(key, 3) + d) % 1;
      return [1 - (1 - p) ** 1.6, (1 - p) ** 0.55];
    });

  const folders = new Map<number, number>();
  for (const p of spots) {
    const v = p.v * (p.gone ? 1 : 1 - near);
    if (v > (folders.get(p.cell.comb) ?? 0)) folders.set(p.cell.comb, v);
  }
  for (const [comb, v] of folders) {
    folderRing(g, sc, s, comb, 0, v, 2.5);
    if (!still) for (const [out, a] of beats(sc.map.combs[comb].rel)) folderRing(g, sc, s, comb, out * 34, a * v, 5 - out * 2.5);
  }
  for (const p of spots) {
    if (p.gone) continue;
    const [x, y] = onScreen(s, p.cell);
    if (x < -rs * 2 || y < -rs * 2 || x > s.w + rs * 2 || y > s.h + rs * 2) continue;
    const r = Math.max(rs * TILE, 5);
    tileRing(g, x, y, r, p.v, 2.5);
    if (!still) for (const [out, a] of beats(p.cell.rel)) tileRing(g, x, y, r + out * Math.max(20, rs * 0.75), a * p.v, 5 - out * 2.5);
  }
  g.globalAlpha = 1;
}
