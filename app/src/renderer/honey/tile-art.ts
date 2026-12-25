// Honey-cell tile art (V1.1.0). Every tile is drawn once per colour, kind and size, then stamped onto the map with
// drawImage, so 2,000 tiles cost 2,000 image copies and no gradients.
import { at, bevel, css, hexTrace, LITE, random, S3, shade, sideLight, TAU, tone, toRgb, type Rgb } from './ink';
import { drawMark, drawPattern, languageOf, typeOf, type FileType } from './file-types';
import { decorate, detailFor } from './tile-details';
import { drawWash, variantFor, vary } from './variety';
import type { StampKind } from './looks';

export type TileKind = 'file' | 'folder';
/** Everything that decides how a tile is drawn, next to its project's stamp. */
export interface TileArt {
  fill: string;
  kind: TileKind;
  type: FileType;
  detail: number; // extra honey, see tile-details.ts
  variant: number; // shade and gradient, see variety.ts
  lang?: string; // the language label of a code file
}
/** The art of the tile for a path; `fill` = its project's yellow at its depth. */
export function artFor(rel: string, kind: TileKind, fill: string): TileArt {
  const variant = variantFor(rel);
  const file = kind === 'file';
  return { fill: vary(fill, variant), kind, type: file ? typeOf(rel) : 'other', detail: file ? detailFor(rel) : 0, variant, lang: file ? languageOf(rel) : '' };
}
/** A plain tile, for the legend. */
export const plainArt = (fill: string, kind: TileKind, type: FileType = 'other'): TileArt => ({ fill, kind, type, detail: 0, variant: 0 });

export interface Sprite {
  img: HTMLCanvasElement;
  R: number; // hexagon radius inside the image
}
type Ctx = CanvasRenderingContext2D;

/** The project's stamp: the second cue next to its yellow. */
export function drawStamp(g: Ctx, kind: StampKind, x: number, y: number, s: number, colour: string): void {
  const line = (...p: number[][]): void => p.forEach(([a, b], i) => (i ? g.lineTo(a * s, b * s) : g.moveTo(a * s, b * s)));
  g.save();
  g.translate(x, y);
  g.fillStyle = g.strokeStyle = colour;
  g.lineWidth = s * 0.34;
  g.lineJoin = g.lineCap = 'round';
  g.beginPath();
  if (kind === 'hex') hexTrace(g, 0, 0, s * 0.9);
  else if (kind === 'ring') g.arc(0, 0, s * 0.72, 0, TAU);
  else if (kind === 'block') g.rect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4);
  else if (kind === 'bars') for (const u of [-0.7, 0, 0.7]) line([u, 0.8], [u, -0.8 + Math.abs(u)]);
  else if (kind === 'cross') (line([-0.8, 0], [0.8, 0]), line([0, -0.8], [0, 0.8]));
  else if (kind === 'chevron') line([-0.8, 0.5], [0, -0.5], [0.8, 0.5]);
  else if (kind === 'spark') {
    g.lineWidth = s * 0.27;
    for (let i = 0; i < 4; i++) {
      const [c, d] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
      line([c, d], [-c, -d]);
    }
  } else if (kind === 'nodes') {
    g.lineWidth = s * 0.24;
    line([-0.8, 0.6], [0, -0.6], [0.8, 0.6]);
  }
  if (kind !== 'play' && kind !== 'drop') g.stroke();
  g.beginPath();
  if (kind === 'play') line([-0.6, -0.85], [0.95, 0], [-0.6, 0.85]);
  if (kind === 'drop') (g.arc(0, s * 0.25, s * 0.62, -0.5, Math.PI + 0.5), g.lineTo(0, -s));
  if (kind === 'nodes') for (const [a, b] of [[-0.8, 0.6], [0, -0.6], [0.8, 0.6]]) (g.moveTo(a * s, b * s), g.arc(a * s, b * s, s * 0.36, 0, TAU));
  g.fill();
  g.restore();
}

function honeyPool(g: Ctx, R: number, c: Rgb, rand: () => number, fine: boolean): void {
  const f = g.createRadialGradient(R * 0.18, R * 0.3, R * 0.05, 0, 0, R * 0.85); // light pools at the bottom
  f.addColorStop(0, css(tone(c, 0.34)));
  f.addColorStop(0.55, css(tone(c, 0.1)));
  f.addColorStop(1, css(tone(c, -0.2)));
  g.fillStyle = f;
  g.fillRect(-R, -R, 2 * R, 2 * R);
  if (!fine) return;
  g.lineWidth = R * 0.02;
  g.strokeStyle = css(tone(c, -0.5), 0.3);
  for (const i of [1, 3, 5]) {
    // the three-sided base of a real cell, seen through the honey
    g.beginPath();
    g.moveTo(...at(i, R * 0.46));
    g.lineTo(...at(i, R * 0.76));
    g.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const a = 0.5 + rand() * 2.1;
    const r = R * (0.5 + rand() * 0.14);
    g.beginPath();
    g.arc(Math.cos(a) * r, Math.sin(a) * r, R * (0.016 + rand() * 0.03), 0, TAU);
    g.fillStyle = css(LITE, 0.4);
    g.fill();
    g.lineWidth = R * 0.008;
    g.strokeStyle = css(tone(c, -0.5), 0.55);
    g.stroke();
  }
  g.lineCap = 'round';
  g.lineWidth = R * 0.055;
  g.strokeStyle = g.fillStyle = 'rgba(255,255,255,.72)'; // wet highlight
  g.beginPath();
  g.moveTo(-R * 0.55, R * 0.1);
  g.lineTo(-R * 0.55, -R * 0.25);
  g.quadraticCurveTo(-R * 0.54, -R * 0.33, -R * 0.46, -R * 0.37);
  g.lineTo(-R * 0.3, -R * 0.46);
  g.stroke();
  g.beginPath();
  g.arc(-R * 0.545, R * 0.22, R * 0.028, 0, TAU);
  g.fill();
}

function miniComb(g: Ctx, R: number, c: Rgb, rand: () => number, fine: boolean): void {
  g.fillStyle = css(tone(c, -0.62));
  g.fillRect(-R, -R, 2 * R, 2 * R);
  const s = R * (fine ? 0.17 : 0.27);
  for (let q = -6; q <= 6; q++) {
    for (let r = -6; r <= 6; r++) {
      const x = s * S3 * (q + r / 2);
      const y = s * 1.5 * r;
      if (Math.hypot(x, y) > R * 0.95) continue;
      hexTrace(g, x, y, s * 0.84, 0.1);
      g.fillStyle = css(tone(c, rand() * 0.5 - 0.22));
      g.fill();
      if (!fine) continue;
      g.beginPath();
      g.arc(x - s * 0.25, y - s * 0.3, s * 0.16, 0, TAU);
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.fill();
    }
  }
}

function paint(g: Ctx, R: number, { fill, kind, type, detail, variant, lang }: TileArt, stamp: StampKind, named: boolean): void {
  const c = toRgb(fill);
  const fine = R > 20;
  const rand = random(kind === 'folder' ? 131 : 97);
  const wax = tone(c, 0.38);
  hexTrace(g, 0, 0, R, 0.09);
  g.fillStyle = css(tone(c, -0.72));
  g.fill();
  g.save();
  hexTrace(g, 0, 0, R * 0.965, 0.09);
  g.clip();
  bevel(g, R * 1.02, R * 0.83, (i) => css(tone(wax, sideLight(i) * 0.3 - 0.06))); // raised wax rim
  bevel(g, R * 0.84, R * 0.745, (i) => css(tone(c, -0.42 - sideLight(i) * 0.2))); // wall going down
  g.restore();
  if (fine) {
    g.lineWidth = R * 0.022;
    g.lineCap = 'round';
    g.strokeStyle = css(LITE, 0.65);
    g.beginPath();
    g.moveTo(...at(4, R * 0.9));
    g.lineTo(...at(5, R * 0.9));
    g.lineTo(...at(6, R * 0.9));
    g.stroke();
  }
  g.save();
  hexTrace(g, 0, 0, R * 0.755, 0.12);
  g.clip();
  if (kind === 'file') honeyPool(g, R, c, rand, fine);
  else miniComb(g, R, c, rand, fine);
  drawWash(g, R, c, variant);
  if (kind === 'file') drawPattern(g, R, c, type, !named);
  g.restore();
  if (!fine) return;
  if (detail) decorate(g, R, c, detail);
  if (kind === 'file' && named) drawMark(g, R, c, type, lang);
  let y = -R * 0.53;
  if (kind === 'folder') {
    g.beginPath();
    g.roundRect(-R * 0.755, -R * 0.27, R * 1.51, R * 0.54, R * 0.1); // name plate
    g.fillStyle = css(tone(c, 0.68));
    g.fill();
    g.lineWidth = R * 0.04;
    g.strokeStyle = css(tone(c, -0.62));
    g.stroke();
    y = -R * 0.5;
    hexTrace(g, 0, y, R * 0.2, 0.12);
    g.fill();
  }
  drawStamp(g, stamp, 0, y, R * 0.1, css(tone(c, -0.88), 0.86));
}

const SIZES = [12, 24, 48, 96, 192];
const MOST_PIXELS = 24_000_000; // about 100 MB of sprites; the ones not used for longest go first
const sprites = new Map<string, Sprite>();
let pixels = 0;

/** The pre-drawn tile whose radius suits `px` device pixels. `named` = it is big enough to carry its name. */
export function tileSprite(art: TileArt, stamp: StampKind, px: number, named = false): Sprite {
  const R = SIZES.find((s) => s >= px * 0.9) ?? SIZES[SIZES.length - 1];
  const key = `${art.fill}${stamp}${art.kind}${art.type}${art.variant}${R > 20 ? art.detail : 0}${named}${named ? art.lang ?? '' : ''}/${R}`;
  let s = sprites.get(key);
  if (s) sprites.delete(key); // put back at the end: used just now
  else {
    const img = document.createElement('canvas');
    img.width = img.height = 2 * R + 4;
    const g = img.getContext('2d')!;
    g.translate(R + 2, R + 2);
    paint(g, R, art, stamp, named);
    s = { img, R };
    pixels += img.width ** 2;
  }
  sprites.set(key, s);
  for (const [k, old] of sprites) {
    if (pixels <= MOST_PIXELS) break;
    sprites.delete(k);
    pixels -= old.img.width ** 2;
  }
  return s;
}

/** Draws a tile of radius r centred at (x, y). */
export function putTile(g: Ctx, s: Sprite, x: number, y: number, r: number): void {
  const w = (s.img.width * r) / s.R;
  g.drawImage(s.img, x - w / 2, y - w / 2, w, w);
}

/** Hover: a lighter wave of honey inside the cell. `v` is its strength, 0..1. */
export function drawSlosh(g: Ctx, x: number, y: number, r: number, v: number, now: number, fill: string): void {
  g.save();
  g.translate(x, y);
  hexTrace(g, 0, 0, r * 0.75, 0.12);
  g.clip();
  g.beginPath();
  g.moveTo(-r, r);
  for (let i = -10; i <= 10; i++) {
    const u = i / 10;
    g.lineTo(u * r, r * (0.34 - 0.12 * v) + Math.sin(u * 4 + now / 260) * r * 0.05 * v + Math.sin(u * 7 - now / 190) * r * 0.02 * v);
  }
  g.lineTo(r, r);
  g.closePath();
  g.fillStyle = shade(fill, 0.55, 0.5 * v);
  g.fill();
  g.restore();
}
