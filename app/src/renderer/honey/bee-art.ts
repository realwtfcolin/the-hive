// The bee, seen from above and facing right, drawn once per size and wing position. Also the dark bees that cross the old
// comb behind the map now and then.
import { TAU } from './ink';
import type { View } from './scene';
import type { Swarm } from './swarm';

type Ctx = CanvasRenderingContext2D;
const SIZES = [16, 32, 64]; // half the length of the bee in the image
const WINGS = [1.45, 1.8, 2.2, 1.8]; // angle of the front wing through one flap
const FOLDED = 2.72;
const BOX = 1.45; // half the image, in half bee lengths
const sprites = new Map<string, HTMLCanvasElement>();

function wing(g: Ctx, side: number, angle: number, blur: boolean): void {
  for (const [x, y, len, wide, a] of [[0.02, 0.17, 0.68, 0.2, angle + 0.42], [0.2, 0.2, 0.98, 0.27, angle]]) {
    g.save();
    g.translate(x, side * y);
    g.rotate(side * a);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.35, -wide, len, -wide * 0.95, len, 0);
    g.bezierCurveTo(len, wide * 0.7, len * 0.4, wide * 0.55, 0, 0);
    g.fillStyle = blur ? 'rgba(255,253,240,.6)' : 'rgba(255,253,240,.8)';
    g.fill();
    g.lineWidth = 0.035;
    g.strokeStyle = 'rgba(52,30,6,.75)';
    g.stroke();
    g.lineWidth = 0.02;
    g.strokeStyle = 'rgba(90,60,20,.45)';
    g.beginPath();
    for (const v of [-0.3, 0.1]) (g.moveTo(len * 0.1, 0), g.quadraticCurveTo(len * 0.5, wide * v * 1.6, len * 0.88, wide * v));
    g.stroke();
    g.restore();
  }
}

function paint(g: Ctx, angle: number, dark: boolean): void {
  g.lineCap = g.lineJoin = 'round';
  // legs
  g.strokeStyle = '#1c0f02';
  g.lineWidth = 0.06;
  g.beginPath();
  for (const s of [-1, 1]) for (const [x, a, b] of [[0.34, 0.5, 0.5], [0.18, 0.16, 0.56], [0.04, -0.22, 0.58]]) (g.moveTo(x, s * 0.2), g.lineTo(x + a * 0.25, s * 0.42), g.lineTo(a, s * b));
  g.stroke();
  // abdomen with stripes
  const tail = new Path2D();
  tail.moveTo(0.06, 0);
  tail.bezierCurveTo(0.04, -0.4, -0.52, -0.46, -0.98, 0);
  tail.bezierCurveTo(-0.52, 0.46, 0.04, 0.4, 0.06, 0);
  const amber = g.createLinearGradient(0, -0.36, 0, 0.36);
  for (const [t, c] of [[0, '#ffdc5e'], [0.4, '#ffb514'], [1, '#c26a02']] as const) amber.addColorStop(t, c);
  g.fillStyle = amber;
  g.fill(tail);
  g.save();
  g.clip(tail);
  g.strokeStyle = '#1f1002';
  g.lineWidth = 0.13;
  g.beginPath();
  for (const x of [-0.12, -0.38, -0.63]) (g.moveTo(x + 0.06, -0.5), g.quadraticCurveTo(x - 0.1, 0, x + 0.06, 0.5));
  g.stroke();
  g.fillStyle = '#1f1002';
  g.fillRect(-1.1, -0.5, 0.29, 1);
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.beginPath();
  g.ellipse(-0.36, -0.17, 0.36, 0.06, 0.06, 0, TAU);
  g.fill();
  g.restore();
  g.lineWidth = 0.075;
  g.strokeStyle = '#1c0f02';
  g.stroke(tail);
  // head, eyes, antennae
  g.lineWidth = 0.05;
  g.beginPath();
  for (const s of [-1, 1]) (g.moveTo(0.66, s * 0.08), g.quadraticCurveTo(0.86, s * 0.1, 0.96, s * 0.26));
  g.stroke();
  g.fillStyle = '#2a1703';
  g.beginPath();
  g.ellipse(0.6, 0, 0.17, 0.23, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#0c0600';
  for (const s of [-1, 1]) (g.beginPath(), g.ellipse(0.64, s * 0.15, 0.09, 0.075, s * 0.6, 0, TAU), g.fill());
  // furry middle
  const fur = g.createRadialGradient(0.22, -0.1, 0.02, 0.24, 0, 0.32);
  for (const [t, c] of [[0, '#ffd98a'], [0.55, '#d98a1a'], [1, '#6d3a05']] as const) fur.addColorStop(t, c);
  g.fillStyle = fur;
  g.strokeStyle = '#4a2604';
  g.lineWidth = 0.035;
  g.beginPath();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    g.moveTo(0.24 + Math.cos(a) * 0.22, Math.sin(a) * 0.22);
    g.lineTo(0.24 + Math.cos(a + 0.12) * 0.34, Math.sin(a + 0.12) * 0.34);
  }
  g.stroke();
  g.beginPath();
  g.arc(0.24, 0, 0.29, 0, TAU);
  g.fill();
  for (const s of [-1, 1]) wing(g, s, angle, angle !== FOLDED);
  if (!dark) return;
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(28,14,0,.66)';
  g.fillRect(-2, -2, 4, 4);
}

/** A thin pale edge, so a yellow bee stands out on yellow tiles. */
function rimmed(bee: HTMLCanvasElement, R: number): HTMLCanvasElement {
  const img = document.createElement('canvas');
  img.width = img.height = bee.width;
  const g = img.getContext('2d')!;
  g.shadowColor = '#fffbe8';
  g.shadowBlur = R * 0.13;
  for (let i = 0; i < 3; i++) g.drawImage(bee, 0, 0);
  g.shadowBlur = 0;
  g.globalCompositeOperation = 'destination-over';
  g.drawImage(bee, 0, 0);
  return img;
}

/** `flap` = position in the wing beat, or -1 for folded wings. */
export function putBee(g: Ctx, x: number, y: number, size: number, angle: number, flap: number, dpr: number, dark = false): void {
  const R = SIZES.find((s) => s >= size * dpr * 0.9) ?? SIZES[2];
  const key = `${R}/${flap}/${dark}`;
  let img = sprites.get(key);
  if (!img) {
    img = document.createElement('canvas');
    img.width = img.height = Math.ceil(2 * BOX * R);
    const c = img.getContext('2d')!;
    c.translate(img.width / 2, img.height / 2);
    c.scale(R, R);
    paint(c, flap < 0 ? FOLDED : WINGS[flap % WINGS.length], dark);
    if (!dark) img = rimmed(img, R);
    sprites.set(key, img);
  }
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.drawImage(img, -BOX * size, -BOX * size, 2 * BOX * size, 2 * BOX * size);
  g.restore();
}

const beat = (now: number, seed: number): number => Math.floor(now / 32 + seed * 4) % WINGS.length;

export function drawBees(g: Ctx, swarm: Swarm, view: View, w: number, h: number, dpr: number, now: number, still: boolean): void {
  const size = Math.max(16, Math.min(24, 10 * view.k * 0.27));
  for (const b of swarm.bees.values()) {
    const x = (b.x - view.x) * view.k + w / 2;
    const y = (b.y - view.y) * view.k + h / 2;
    if (!(x > -60 && y > -60 && x < w + 60 && y < h + 60)) continue;
    const high = b.landed ? 0.12 : b.busy ? 0.3 : 0.6; // the shadow falls further away the higher it flies
    const bob = still || b.landed ? 0 : Math.sin(now / 210 + b.seed * TAU) * size * 0.12;
    g.fillStyle = `rgba(20,9,0,${0.42 - high * 0.25})`;
    g.beginPath();
    g.ellipse(x + size * high, y + size * (high + 0.1), size * 0.86, size * 0.36, b.angle, 0, TAU);
    g.fill();
    putBee(g, x, y + bob, size, b.angle, still || b.landed ? -1 : beat(now, b.seed), dpr);
  }
}

/** Dark, small and slow: bees far behind the map. */
export class Drifters {
  private list: Array<{ t0: number; life: number; y: number; dir: number; seed: number; size: number }> = [];
  private next = 0;

  get flying(): boolean {
    return this.list.length > 0;
  }
  clear(): void {
    this.list = [];
  }
  step(now: number, w: number, h: number): void {
    this.list = this.list.filter((d) => now - d.t0 < d.life);
    if (!this.next) this.next = now + 4_000;
    if (now < this.next) return;
    this.next = now + 14_000 + Math.random() * 16_000;
    this.list.push({ t0: now, life: (w + 80) * (15 + Math.random() * 6), y: h * (0.12 + Math.random() * 0.76), dir: Math.random() < 0.5 ? -1 : 1, seed: Math.random(), size: 8 + Math.random() * 3 });
  }
  draw(g: Ctx, w: number, dpr: number, now: number): void {
    for (const d of this.list) {
      const at = (p: number): [number, number] => [d.dir > 0 ? p * (w + 80) - 40 : w + 40 - p * (w + 80), d.y + Math.sin(p * 9 + d.seed * TAU) * 34 + Math.sin(p * 23) * 9];
      const p = (now - d.t0) / d.life;
      const [[x, y], [nx, ny]] = [at(p), at(p + 0.004)];
      putBee(g, x, y, d.size, Math.atan2(ny - y, nx - x), beat(now * 0.7, d.seed), dpr, true);
    }
  }
}
