// The bees, seen from above and facing right, drawn once per kind, size and wing position. There is one model, the worker; the
// visitor and the queen are that drawing with the changes named in bee-kinds.ts. Also the dark bees that cross the old comb.
import { crownFor, kindOf, QUEEN_SIZE, QUEEN_STRETCH, type BeeKind } from './bee-kinds';
import { TAU } from './ink';
import type { Queen } from './queen';
import type { View } from './scene';
import type { Swarm } from './swarm';

type Ctx = CanvasRenderingContext2D;
const SIZES = [16, 32, 64]; // half the length of the bee in the image
const WINGS = [1.45, 1.8, 2.2, 1.8]; // angle of the front wing through one flap
const FOLDED = 2.72;
const [CROWN_BACK, CROWN_DEPTH] = [0.45, 0.27]; // along the bee; her head runs from 0.43 to 0.87
const BOX = 1.9; // half the image, in half worker lengths; the same for every kind, so their centres line up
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

function paint(g: Ctx, angle: number, kind: BeeKind, crown: number, dark: boolean, step: number): void {
  const stretch = kind === 'queen' ? QUEEN_STRETCH : 1;
  const ax = (x: number): number => 0.06 + (x - 0.06) * stretch; // the abdomen grows backwards from the fur
  g.lineCap = g.lineJoin = 'round';
  // legs
  g.strokeStyle = '#1c0f02';
  g.lineWidth = 0.06;
  g.beginPath();
  // walking: the legs swing in two threes, each leg against its neighbours
  const swing = step ? (step === 1 ? 0.13 : -0.13) : 0;
  const out = step ? 0.07 : 0; // and reach out further, so they show
  for (const s of [-1, 1]) [[0.34, 0.5, 0.5], [0.18, 0.16, 0.56], [0.04, -0.22, 0.58]].forEach(([x, a, b], i) => {
    const by = swing * s * (i % 2 ? -1 : 1);
    g.moveTo(x, s * 0.2);
    g.lineTo(x + a * 0.25 + by / 2, s * (0.42 + out));
    g.lineTo(a + by, s * (b + out));
  });
  g.stroke();
  // abdomen with stripes
  const tail = new Path2D();
  tail.moveTo(0.06, 0);
  tail.bezierCurveTo(ax(0.04), -0.4, ax(-0.52), -0.46, ax(-0.98), 0);
  tail.bezierCurveTo(ax(-0.52), 0.46, ax(0.04), 0.4, 0.06, 0);
  const amber = g.createLinearGradient(0, -0.36, 0, 0.36);
  for (const [t, c] of [[0, '#ffdc5e'], [0.4, '#ffb514'], [1, '#c26a02']] as const) amber.addColorStop(t, c);
  g.fillStyle = amber;
  g.fill(tail);
  g.save();
  g.clip(tail);
  g.strokeStyle = '#1f1002';
  g.lineWidth = 0.13;
  g.beginPath();
  for (const x of [-0.12, -0.38, -0.63]) (g.moveTo(ax(x + 0.06), -0.5), g.quadraticCurveTo(ax(x - 0.1), 0, ax(x + 0.06), 0.5));
  g.stroke();
  g.fillStyle = '#1f1002';
  g.fillRect(ax(-1.1), -0.5, 0.29 * stretch, 1);
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.beginPath();
  g.ellipse(ax(-0.36), -0.17, 0.36 * stretch, 0.06, 0.06, 0, TAU);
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
  const queen = kind === 'queen'; // her head is bigger and further out of the fur, so the crown has somewhere to sit
  g.beginPath();
  g.ellipse(queen ? 0.65 : 0.6, 0, queen ? 0.22 : 0.17, queen ? 0.27 : 0.23, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#0c0600';
  for (const s of [-1, 1]) (g.beginPath(), g.ellipse(queen ? 0.77 : 0.64, s * (queen ? 0.18 : 0.15), queen ? 0.08 : 0.09, 0.075, s * 0.6, 0, TAU), g.fill());
  // furry middle
  const fur = g.createRadialGradient(0.22, -0.1, 0.02, 0.24, 0, 0.32);
  const coat = kind === 'visitor' ? ['#fff6d2', '#ebd9a6', '#a98a4e'] : ['#ffd98a', '#d98a1a', '#6d3a05'];
  [0, 0.55, 1].forEach((t, i) => fur.addColorStop(t, coat[i]));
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
  if (crown) {
    // a flat base and three points, on top of her head, ending behind the eyes; drawn in the bee's own space, so it turns with her
    g.beginPath();
    for (const [x, y] of [[0, -0.42], [0.8, -0.5], [0.42, -0.2], [0.92, 0], [0.42, 0.2], [0.8, 0.5], [0, 0.42]]) g.lineTo(CROWN_BACK + x * CROWN_DEPTH, y * crown);
    g.closePath();
    g.fillStyle = '#fff6d2';
    g.strokeStyle = '#2a1200';
    g.lineWidth = crown * 0.14;
    g.stroke();
    g.fill();
  }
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

interface Looks { kind?: BeeKind; dark?: boolean; step?: 0 | 1 | 2; plain?: boolean } // plain = no pale edge

/** `flap` = position in the wing beat, or -1 for wings at rest. */
export function putBee(g: Ctx, x: number, y: number, size: number, angle: number, flap: number, dpr: number, { kind = 'worker', dark = false, step = 0, plain = false }: Looks = {}): void {
  const R = SIZES.find((s) => s >= size * dpr * 0.9) ?? SIZES[2];
  const crown = kind === 'queen' ? crownFor(size) : 0;
  const key = `${kind}/${R}/${flap}/${dark}/${crown}/${step}/${plain}`;
  let img = sprites.get(key);
  if (!img) {
    img = document.createElement('canvas');
    img.width = img.height = Math.ceil(2 * BOX * R);
    const c = img.getContext('2d')!;
    c.translate(img.width / 2, img.height / 2);
    c.scale(R, R);
    paint(c, flap < 0 ? FOLDED : WINGS[flap % WINGS.length], kind, crown, dark, step);
    if (!dark && !plain) img = rimmed(img, R);
    sprites.set(key, img);
  }
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.drawImage(img, -BOX * size, -BOX * size, 2 * BOX * size, 2 * BOX * size);
  g.restore();
}

const beat = (now: number, seed: number): number => Math.floor(now / 32 + seed * 4) % WINGS.length;

const sizeAt = (view: View): number => Math.max(16, Math.min(24, 10 * view.k * 0.27));

/** The egg she is laying: a small white one behind her, in a soft ring. */
function drawEgg(g: Ctx, x: number, y: number, size: number, now: number, still: boolean): void {
  const p = still ? 0.5 : (now / 2_200) % 1;
  g.strokeStyle = `rgba(255,250,225,${0.8 * (1 - p)})`;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(x, y, Math.max(5, size * (0.3 + p * 0.5)), 0, TAU);
  g.stroke();
  g.fillStyle = '#fffdf2';
  g.strokeStyle = '#6d3a05';
  g.lineWidth = 1;
  g.beginPath();
  g.ellipse(x, y, Math.max(3, size * 0.2), Math.max(4, size * 0.28), 0, 0, TAU);
  g.fill();
  g.stroke();
}

/** Above the workers. She hovers, so her shadow falls far away; while she builds a cell it is close under her. */
export function drawQueen(g: Ctx, queen: Queen, view: View, w: number, h: number, dpr: number, now: number, still: boolean): void {
  const size = sizeAt(view) * QUEEN_SIZE;
  const [x, y] = [(queen.x - view.x) * view.k + w / 2, (queen.y - view.y) * view.k + h / 2];
  if (!(x > -90 && y > -90 && x < w + 90 && y < h + 90)) return;
  const high = queen.atWork || queen.act === 'lay' || queen.act === 'walk' ? 0.15 : 0.55;
  if (queen.laying) drawEgg(g, x - Math.cos(queen.angle) * size * 1.6, y - Math.sin(queen.angle) * size * 1.6, size, now, still);
  g.fillStyle = 'rgba(20,9,0,.28)';
  g.beginPath();
  g.ellipse(x + size * high, y + size * (high + 0.1), size, size * 0.36, queen.angle, 0, TAU);
  g.fill();
  putBee(g, x, y, size, queen.angle, still ? -1 : beat(now, 0.3), dpr, { kind: 'queen' });
}

export function drawBees(g: Ctx, swarm: Swarm, view: View, w: number, h: number, dpr: number, now: number, still: boolean): void {
  const size = sizeAt(view);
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
    putBee(g, x, y + bob, size, b.angle, still || b.landed ? -1 : beat(now, b.seed), dpr, { kind: kindOf(b.agent), step: b.moving ? (Math.floor(now / (b.busy ? 80 : 140)) % 2 ? 1 : 2) : 0 });
  }
}

/** Dark, small and slow: bees far behind the map. */
export class Drifters {
  private list: Array<{ t0: number; life: number; y: number; dir: number; seed: number; size: number }> = [];
  private next = 0;
  private dir = 1;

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
    this.dir = -this.dir; // they take turns: from the left, from the right
    this.list.push({ t0: now, life: (w + 80) * (15 + Math.random() * 6), y: 50 + Math.random() * Math.max(0, h - 100), dir: this.dir, seed: Math.random(), size: 8 + Math.random() * 3 });
  }
  /** Where each one is: in from one side, out by the other. */
  spots(w: number, now: number): Array<{ x: number; y: number; angle: number; seed: number; size: number }> {
    return this.list.map((d) => {
      const at = (p: number): [number, number] => [d.dir > 0 ? p * (w + 80) - 40 : w + 40 - p * (w + 80), d.y + Math.sin(p * 9 + d.seed * TAU) * 34 + Math.sin(p * 23) * 9];
      const p = (now - d.t0) / d.life;
      const [[x, y], [nx, ny]] = [at(p), at(p + 0.004)];
      return { x, y, angle: Math.atan2(ny - y, nx - x), seed: d.seed, size: d.size };
    });
  }
  draw(g: Ctx, w: number, dpr: number, now: number): void {
    for (const d of this.spots(w, now)) {
      putBee(g, d.x, d.y, d.size, d.angle, beat(now * 0.7, d.seed), dpr, { dark: true });
    }
  }
}
