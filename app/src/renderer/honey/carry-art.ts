// Draws the moves of carry.ts: the bee with its stack of cells, the flip of a rename, and with reduced motion the
// highlight at both ends. With the names hidden a short trail joins the two places.
import { HEX_SIZE } from '../panes/honeycomb-layout';
import { putBee } from './bee-art';
import { flight, LIFT, type Carries, type Carry, type Spot } from './carry';
import { layersAt } from './far';
import { hexTrace } from './ink';
import type { ProjectLook } from './looks';
import { isNamed, TILE, toScreen, type Shot } from './scene';
import { putTile, tileSprite, type TileArt } from './tile-art';

type Ctx = CanvasRenderingContext2D;
export interface CellLook {
  art: TileArt;
  stamp: ProjectLook['stamp'];
}

function ring(g: Ctx, x: number, y: number, r: number): void {
  hexTrace(g, x, y, r);
  g.lineWidth = 5;
  g.strokeStyle = '#140b00';
  g.stroke();
  g.lineWidth = 2.5;
  g.strokeStyle = '#fff4cf';
  g.stroke();
}

function trail(g: Ctx, a: [number, number], b: [number, number]): void {
  g.save();
  g.lineCap = 'round';
  g.setLineDash([6, 6]);
  for (const [width, colour] of [[4, '#140b00'], [2, '#fff4cf']] as const) {
    g.lineWidth = width;
    g.strokeStyle = colour;
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.stroke();
  }
  g.restore();
}

export function drawCarries(g: Ctx, s: Shot, carries: Carries<CellLook>, now: number): void {
  if (!carries.count) return;
  const r = Math.max(HEX_SIZE * s.view.k * TILE, 6);
  const far = layersAt(s.view.k, s.home.k).files <= 0;
  const at = (p: Spot): [number, number] => toScreen(s.view, s.w, s.h, p.x, p.y);
  const cell = (c: CellLook, x: number, y: number, size: number): void => putTile(g, tileSprite(c.art, c.stamp, size * s.dpr, isNamed(s)), x, y, size);
  const stack = (c: Carry<CellLook>, x: number, y: number, size: number): void => {
    const shown = c.items.slice(0, 3);
    for (let i = shown.length - 1; i >= 0; i--) cell(shown[i].look, x - i * size * 0.18, y - i * size * 0.18, size);
  };
  g.save();
  for (const c of carries.list) {
    const p = Math.max(0, Math.min(1, (now - c.t0) / c.ms));
    const [a, b] = [at(c.from), at(c.to)];
    if (c.kind === 'still') {
      if (far) trail(g, a, b);
      g.globalAlpha = 1 - p ** 3;
      ring(g, ...a, r);
      ring(g, ...b, r);
      g.globalAlpha = 1;
    } else if (c.kind === 'flip') {
      g.save();
      g.translate(...b);
      g.scale(Math.max(0.05, Math.abs(Math.cos(p * Math.PI))), 1);
      cell(c.items[0].look, 0, 0, r);
      g.restore();
    } else {
      const f = flight(c.from, c.to, p);
      const [x, y] = at(f.bee);
      const size = Math.max(16, Math.min(24, 10 * s.view.k * 0.27));
      if (far && f.load !== 'there') trail(g, a, f.load === 'held' ? [x, y] : b);
      if (f.load === 'there') stack(c, ...a, r);
      if (f.load === 'held') {
        const up = Math.min(1, Math.max(0, (p - LIFT[0]) / (LIFT[1] - LIFT[0])));
        g.fillStyle = 'rgba(20,9,0,.3)';
        hexTrace(g, x + r * 0.35 * up, y + r * 0.45 * up, r * 0.85);
        g.fill();
        stack(c, x, y, r * (1 - 0.15 * up));
      }
      g.globalAlpha = f.fade;
      putBee(g, x, y - (f.load === 'held' ? size * 0.35 : 0), size, f.heading, Math.floor(now / 32) % 4, s.dpr);
      g.globalAlpha = 1;
    }
  }
  g.restore();
}
