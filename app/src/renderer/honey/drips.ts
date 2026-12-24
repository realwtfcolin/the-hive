// The still drips that hang from the underside of the sections. They are part of the tiles; the moving honey along the
// top edge is in honey-layer.ts.
import { css, hash, tone, toRgb } from './ink';

type Ctx = CanvasRenderingContext2D;

export interface Drip {
  length: number; // in cell radii
  width: number;
  side: number; // shift from the bottom corner, in cell radii
}
/** The drip hanging from a cell with nothing below it, or null: about a third of them have one. */
export function dripFor(rel: string): Drip | null {
  if (hash(rel, 21) > 0.36) return null;
  const v = hash(rel, 22);
  return { length: 0.7 + v * v * 2.1, width: 0.26 + hash(rel, 23) * 0.16, side: hash(rel, 24) * 0.5 - 0.25 };
}

const drips = new Map<string, HTMLCanvasElement>();
function dripImage(fill: string): HTMLCanvasElement {
  let img = drips.get(fill);
  if (img) return img;
  img = document.createElement('canvas');
  [img.width, img.height] = [48, 192];
  const g = img.getContext('2d')!;
  const c = toRgb(fill);
  const f = g.createLinearGradient(0, 0, 0, 192);
  f.addColorStop(0, css(tone(c, -0.45)));
  f.addColorStop(0.6, css(tone(c, -0.12)));
  f.addColorStop(1, css(tone(c, 0.3)));
  g.beginPath();
  g.moveTo(2, 0);
  g.bezierCurveTo(16, 30, 15, 90, 11, 158);
  g.bezierCurveTo(6, 196, 42, 196, 37, 158);
  g.bezierCurveTo(33, 90, 32, 30, 46, 0);
  g.closePath();
  g.fillStyle = f;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = css(tone(c, -0.65), 0.8);
  g.stroke();
  g.lineCap = 'round';
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(255,250,225,.75)';
  g.beginPath();
  g.moveTo(19, 120);
  g.lineTo(18, 164);
  g.stroke();
  drips.set(fill, img);
  return img;
}

/** Drawn behind the tiles, from inside the cell at (x, y) downwards. */
export function drawDrip(g: Ctx, d: Drip, fill: string, x: number, y: number, r: number): void {
  const w = d.width * 2 * r;
  g.drawImage(dripImage(fill), x + d.side * r - w / 2, y + r * 0.6, w, r * (0.4 + d.length));
}
