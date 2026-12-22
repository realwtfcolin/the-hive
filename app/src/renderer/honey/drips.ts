// Dripping honey: a curtain along the top edge of the map, a drop that falls from it now and then, and drips that hang
// from the underside of the sections. Everything is pre-drawn; only the falling drop moves.
import { css, hash, random, TAU, tone, toRgb } from './ink';

type Ctx = CanvasRenderingContext2D;
const DEEP = '#8a4a04';
const GOLD = '#e08f10';
const LIGHT = '#ffc84a';

interface Curtain {
  img: HTMLCanvasElement;
  w: number;
  dpr: number;
  tips: Array<[number, number]>; // ends of the longer drips
}
let curtain: Curtain | null = null;
const HEIGHT = 190;

function makeCurtain(w: number, dpr: number): Curtain {
  const img = document.createElement('canvas');
  img.width = Math.max(1, Math.round(w * dpr));
  img.height = HEIGHT * dpr;
  const g = img.getContext('2d')!;
  g.scale(dpr, dpr);
  const rand = random(2026);
  const tips: Array<[number, number]> = [];
  const shines: Array<[number, number, number]> = [];
  g.beginPath();
  g.moveTo(-10, -10);
  g.lineTo(-10, 16);
  let x = -10;
  while (x < w + 10) {
    const gap = 16 + rand() * 46;
    const width = 9 + rand() * 13;
    const sag = 10 + rand() * 12;
    const long = rand() < 0.3 ? 80 + rand() * 85 : 24 + rand() * 38;
    g.quadraticCurveTo(x + gap / 2, sag - 6, x + gap, sag + 6); // the film between two drips
    const l = x + gap;
    const neck = width * 0.3;
    g.bezierCurveTo(l + neck, sag + 10, l + neck, long * 0.6, l + neck * 0.7, long - width * 0.6);
    g.bezierCurveTo(l + neck * 0.2, long + width * 0.55, l + width + neck * 0.8, long + width * 0.55, l + width + neck * 0.3, long - width * 0.6);
    g.bezierCurveTo(l + width, long * 0.6, l + width, sag + 10, l + width + neck, sag + 6);
    if (long > 75) tips.push([l + width / 2 + neck * 0.5, long]);
    shines.push([l + neck + width * 0.22, sag + 8, long - width * 0.5]);
    x = l + width + neck;
  }
  g.lineTo(w + 40, -10);
  g.closePath();
  const f = g.createLinearGradient(0, 0, 0, HEIGHT);
  f.addColorStop(0, DEEP);
  f.addColorStop(0.18, '#b86c08');
  f.addColorStop(0.55, GOLD);
  f.addColorStop(1, LIGHT);
  g.fillStyle = f;
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(70,34,0,.75)';
  g.stroke();
  g.lineCap = 'round';
  g.lineWidth = 2.4;
  g.strokeStyle = 'rgba(255,240,190,.7)';
  for (const [sx, y0, y1] of shines) {
    g.beginPath();
    g.moveTo(sx, Math.max(y0, y1 - 34));
    g.lineTo(sx, y1);
    g.stroke();
  }
  return { img, w, dpr, tips };
}

export function drawCurtain(g: Ctx, w: number, dpr: number): void {
  if (!curtain || curtain.w !== w || curtain.dpr !== dpr) curtain = makeCurtain(w, dpr);
  g.drawImage(curtain.img, 0, 0, curtain.img.width / dpr, HEIGHT);
}

/** One drop leaving a long drip: t = 0..1 swells, lets go and falls. `turn` picks the drip. */
export function drawDrop(g: Ctx, h: number, t: number, turn: number): void {
  if (!curtain?.tips.length) return;
  const [x, y0] = curtain.tips[turn % curtain.tips.length];
  const hang = Math.min(1, t / 0.4);
  const fall = Math.max(0, (t - 0.4) / 0.6);
  const y = y0 + hang * 10 + fall * fall * (h + 60);
  const r = 3 + hang * 3.5;
  g.beginPath();
  g.moveTo(x, y - r * (2.1 + fall));
  g.quadraticCurveTo(x + r * 1.05, y - r * 0.4, x + r, y);
  g.arc(x, y, r, 0, Math.PI);
  g.quadraticCurveTo(x - r * 1.05, y - r * 0.4, x, y - r * (2.1 + fall));
  g.fillStyle = LIGHT;
  g.fill();
  g.lineWidth = 1.5;
  g.strokeStyle = 'rgba(90,46,0,.8)';
  g.stroke();
  g.beginPath();
  g.arc(x - r * 0.35, y - r * 0.1, r * 0.25, 0, TAU);
  g.fillStyle = '#fffbe8';
  g.fill();
}

// ---- Drips under the sections ----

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
