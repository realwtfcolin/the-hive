// Shared drawing helpers: honey colours, hexagon paths and repeatable random numbers.
import { hexPoints } from '../design/hex';

type Ctx = CanvasRenderingContext2D;
export type Rgb = [number, number, number];

export const TAU = Math.PI * 2;
export const S3 = Math.sqrt(3);
export const LITE: Rgb = [255, 248, 220];
const DARK: Rgb = [44, 22, 0];
export const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
/** Lighter (t > 0, towards wax white) or darker (t < 0, towards burnt honey). */
export const tone = (c: Rgb, t: number): Rgb => c.map((v, i) => v + ((t > 0 ? LITE : DARK)[i] - v) * Math.abs(t)) as Rgb;
export const css = (c: Rgb, a = 1): string => `rgba(${c.map(Math.round).join()},${a})`;
export const shade = (hex: string, t: number, a = 1): string => css(tone(toRgb(hex), t), a);

const V = hexPoints(0, 0, 1);
export const at = (i: number, r: number): [number, number] => [V[i % 6][0] * r, V[i % 6][1] * r];
/** How much side i faces the light (upper left), -1..1. */
export const sideLight = (i: number): number => {
  const a = ((60 * i - 60) * Math.PI) / 180;
  return -Math.cos(a) * 0.5 - Math.sin(a) * 0.866;
};

/** Pointy-top hexagon path, corners rounded by `round` (share of the radius). */
export function hexTrace(g: Ctx, x: number, y: number, r: number, round = 0): void {
  g.beginPath();
  g.moveTo(x + ((V[5][0] + V[0][0]) / 2) * r, y + ((V[5][1] + V[0][1]) / 2) * r);
  for (let i = 0; i < 6; i++) {
    const [ax, ay] = at(i, r);
    const [bx, by] = at(i + 1, r);
    if (round) g.arcTo(x + ax, y + ay, x + bx, y + by, r * round);
    else g.lineTo(x + ax, y + ay);
  }
  g.closePath();
}

/** Six bevelled sides between two radii. */
export function bevel(g: Ctx, outer: number, inner: number, fill: (side: number) => string): void {
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    for (const [x, y] of [at(i, outer), at(i + 1, outer), at(i + 1, inner), at(i, inner)]) g.lineTo(x, y);
    g.closePath();
    g.fillStyle = g.strokeStyle = fill(i);
    g.lineWidth = 0.7;
    g.fill();
    g.stroke();
  }
}

/** Small repeatable random numbers, so a tile looks the same every time it is drawn. */
export const random = (seed: number) => (): number => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** A repeatable number from a file path, 0..1: a tile keeps its look and place in every session. */
export function hash(text: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let n = 0; n < text.length; n++) h = Math.imul(h ^ text.charCodeAt(n), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
