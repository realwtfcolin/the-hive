// Small differences between the tiles of one project: shade, warmth and the way the light runs through the honey. The file
// path picks them, so a tile looks the same in every session. Small enough that a project keeps its own yellow.
import { hash, LITE, tone, toRgb, type Rgb } from './ink';

type Ctx = CanvasRenderingContext2D;
interface Variant {
  tone: number; // lighter or darker
  warm: number; // towards orange (> 0) or lemon (< 0)
  angle: number; // where the light comes from in the gradient
}
export const VARIANTS: readonly Variant[] = [
  { tone: 0, warm: 0, angle: -2.2 },
  { tone: 0.13, warm: -0.05, angle: -0.7 },
  { tone: -0.09, warm: 0.03, angle: 2.4 },
  { tone: 0.02, warm: 0.12, angle: 0.9 },
  { tone: 0.06, warm: -0.12, angle: -1.6 },
  { tone: -0.05, warm: 0.09, angle: 3.1 },
];
export const variantFor = (rel: string): number => Math.floor(hash(rel, 91) * VARIANTS.length);

const ORANGE: Rgb = [246, 128, 10];
const LEMON: Rgb = [255, 240, 70];
const blend = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => v + (b[i] - v) * t) as Rgb;
const warmer = (c: Rgb, w: number): Rgb => blend(c, w > 0 ? ORANGE : LEMON, Math.abs(w));

export function vary(fill: string, variant: number): string {
  const v = VARIANTS[variant];
  return '#' + tone(warmer(toRgb(fill), v.warm), v.tone).map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');
}

/** The gradient across a tile, on top of its honey. */
export function drawWash(g: Ctx, R: number, c: Rgb, variant: number): void {
  const a = VARIANTS[variant].angle;
  const [x, y] = [Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8];
  const f = g.createLinearGradient(x, y, -x, -y);
  const [light, deep] = [blend(c, LITE, 0.62), warmer(tone(c, -0.12), 0.3)].map((v) => v.map(Math.round).join());
  f.addColorStop(0, `rgba(${light},.5)`);
  f.addColorStop(0.5, `rgba(${light},0)`);
  f.addColorStop(0.5, `rgba(${deep},0)`);
  f.addColorStop(1, `rgba(${deep},.55)`);
  g.fillStyle = f;
  g.fillRect(-R, -R, 2 * R, 2 * R);
}
