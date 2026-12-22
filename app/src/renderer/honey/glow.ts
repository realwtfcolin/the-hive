// The glow of activity: where files are being written right now. Zoomed in, each file glows; zoomed out, its whole project
// section does. Asked for by Colin (2026-12-22); it is the one place where The Hive uses a glow.
import { HEX_SIZE, type HoneyMap } from '../panes/honeycomb-layout';
import type { Spot } from './activity';
import { hexTrace } from './ink';
import { kindOf, onScreen, sectionOutline, strokeWorld, TILE, type Scene, type Shot } from './scene';
import { putTile, tileSprite } from './tile-art';

type Ctx = CanvasRenderingContext2D;
let halo: HTMLCanvasElement | null = null;

function haloImage(): HTMLCanvasElement {
  if (halo) return halo;
  halo = document.createElement('canvas');
  halo.width = halo.height = 256;
  const g = halo.getContext('2d')!;
  const f = g.createRadialGradient(128, 128, 30, 128, 128, 126);
  f.addColorStop(0, 'rgba(255,236,150,1)');
  f.addColorStop(0.36, 'rgba(255,150,10,.92)');
  f.addColorStop(0.66, 'rgba(255,96,0,.42)');
  f.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = f;
  g.fillRect(0, 0, 256, 256);
  return halo;
}

const paths = new WeakMap<HoneyMap, Map<number, Path2D>>();
function combPath(m: HoneyMap, comb: number): Path2D {
  const mine = paths.get(m) ?? paths.set(m, new Map()).get(m)!;
  return mine.get(comb) ?? mine.set(comb, sectionOutline(m, comb)).get(comb)!;
}

/** Light around an outline: soft and wide first, then a bright core. */
function lit(g: Ctx, s: Shot, path: Path2D, a: number, wide: number): void {
  for (const [w, colour, k] of [[1, '#ff7a00', 0.16], [0.68, '#ff8c0a', 0.24], [0.4, '#ffa21e', 0.42]] as const) {
    g.globalAlpha = a * k;
    strokeWorld(g, s, path, colour, wide * w);
  }
  g.globalAlpha = a;
  strokeWorld(g, s, path, '#fff3c4', 3);
}

/** `breath` = 0..1, the slow pulse; pass 1 for a steady glow. */
export function drawGlow(g: Ctx, sc: Scene, s: Shot, spots: Spot[], breath: number): void {
  if (!spots.length || s.grow < Infinity) return;
  const rs = HEX_SIZE * s.view.k;
  const r = rs * TILE;
  const near = Math.max(0, Math.min(1, (rs - 14) / 10)); // 0 = far out, 1 = close enough to see single files
  const power = (p: Spot): number => p.v * (p.fresh ? 0.55 + 0.45 * breath : 1);

  if (near < 1) {
    const projects = new Map<number, number>();
    for (const p of spots) projects.set(p.cell.project, Math.max(projects.get(p.cell.project) ?? 0, power(p)));
    for (const [i, v] of projects) lit(g, s, sc.outlines[i], v * (1 - near), 34);
  }
  const folders = new Map<number, number>();
  for (const p of spots) if (p.gone || near < 1) folders.set(p.cell.comb, Math.max(folders.get(p.cell.comb) ?? 0, power(p) * (p.gone ? 1 : 1 - near)));
  for (const [comb, v] of folders) lit(g, s, combPath(sc.map, comb), v, 12 + 16 * near);

  const seen = spots.map((p) => ({ p, at: onScreen(s, p.cell) })).filter(({ at: [x, y] }) => x > -rs * 3 && y > -rs * 3 && x < s.w + rs * 3 && y < s.h + rs * 3);
  const size = Math.max(r * 4.3, 30);
  for (const { p, at: [x, y] } of seen) {
    g.globalAlpha = Math.min(1, power(p) * 0.95);
    g.drawImage(haloImage(), x - size / 2, y - size / 2, size, size);
  }
  for (const { p, at: [x, y] } of seen) {
    const t = sc.tiles.get(p.cell);
    if (!t) continue;
    const v = power(p);
    g.globalAlpha = 1;
    putTile(g, tileSprite(t.fill, sc.looks[p.cell.project].stamp, kindOf(p.cell), r * s.dpr, t.detail), x, y, r);
    hexTrace(g, x, y, r * 0.97);
    g.globalAlpha = v * 0.42;
    g.fillStyle = '#fff2b8';
    g.fill();
    g.globalAlpha = v;
    g.lineWidth = Math.min(3, Math.max(1.5, rs * 0.12));
    g.strokeStyle = '#fffbe0';
    g.stroke();
  }
  g.globalAlpha = 1;
}
