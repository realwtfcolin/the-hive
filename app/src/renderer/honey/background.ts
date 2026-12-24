// The hive behind the map: golden-brown light and an old comb whose cells are empty, full of honey or capped with wax.
// It moves slower than the tiles, so it sits deeper. The moving honey lies on its own layer above it (honey-layer.ts).
import { bevel, hexTrace, random, sideLight, TAU } from './ink';

const R = 46; // cell radius on screen
const NX = 8;
const NY = 6;
const SCALE = 2; // the pattern is drawn at twice its size, so it stays sharp on dense screens
const W = Math.round(Math.sqrt(3) * R * NX);
const H = 1.5 * R * NY;
type Ctx = CanvasRenderingContext2D;
let pattern: HTMLCanvasElement | null = null;

function honeyCell(g: Ctx, level: number): void {
  g.save();
  hexTrace(g, 0, 0, R * 0.77, 0.1);
  g.clip();
  const top = R * (0.77 - 1.54 * level);
  const f = g.createLinearGradient(0, top, 0, R * 0.8);
  f.addColorStop(0, 'rgba(226,146,22,.62)');
  f.addColorStop(0.35, 'rgba(178,98,8,.6)');
  f.addColorStop(1, 'rgba(238,166,40,.5)');
  g.fillStyle = f;
  g.beginPath();
  g.moveTo(-R, R);
  g.lineTo(-R, top);
  g.quadraticCurveTo(0, top + R * 0.16, R, top);
  g.lineTo(R, R);
  g.fill();
  g.lineCap = 'round';
  g.lineWidth = 2.4;
  g.strokeStyle = 'rgba(255,226,150,.5)';
  g.beginPath();
  g.moveTo(-R * 0.6, top + R * 0.12);
  g.quadraticCurveTo(0, top + R * 0.2, R * 0.6, top + R * 0.12);
  g.stroke();
  if (level > 0.8) {
    g.beginPath();
    g.moveTo(-R * 0.52, R * 0.12);
    g.lineTo(-R * 0.52, -R * 0.24);
    g.lineTo(-R * 0.26, -R * 0.4);
    g.stroke();
  }
  g.restore();
}

function waxCell(g: Ctx, rand: () => number): void {
  g.save();
  hexTrace(g, 0, 0, R * 0.84, 0.24);
  g.clip();
  const f = g.createRadialGradient(-R * 0.25, -R * 0.3, 2, 0, 0, R * 0.9);
  f.addColorStop(0, 'rgba(214,160,72,.62)');
  f.addColorStop(1, 'rgba(120,76,20,.6)');
  g.fillStyle = f;
  g.fillRect(-R, -R, 2 * R, 2 * R);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = rand() < 0.5 ? 'rgba(255,232,170,.16)' : 'rgba(40,20,0,.2)';
    g.beginPath();
    g.arc((rand() * 2 - 1) * R, (rand() * 2 - 1) * R, 0.6 + rand() * 1.6, 0, TAU);
    g.fill();
  }
  g.restore();
}

function combPattern(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W * SCALE;
  c.height = H * SCALE;
  const g = c.getContext('2d')!;
  g.scale(SCALE, SCALE);
  for (let j = -1; j <= NY + 1; j++) {
    for (let i = -1; i <= NX + 1; i++) {
      const n = ((i + NX) % NX) + ((j + NY) % NY) * NX;
      const rand = random(n * 977 + 11); // the same for cells that repeat across the pattern's edges
      const v = rand();
      g.save();
      g.translate(((i + (((j % 2) + 2) % 2) / 2) * W) / NX, j * 1.5 * R);
      bevel(g, R * 1.01, R * 0.89, (k) => `rgba(204,146,46,${0.26 + sideLight(k) * 0.16})`);
      bevel(g, R * 0.9, R * 0.76, (k) => `rgba(12,6,0,${0.36 + sideLight(k) * 0.2})`);
      hexTrace(g, 0, 0, R * 0.77, 0.08);
      g.fillStyle = `rgba(12,6,0,${0.2 + rand() * 0.24})`;
      g.fill();
      if (v > 0.8) honeyCell(g, 0.95);
      else if (v > 0.62) honeyCell(g, 0.3 + rand() * 0.35);
      else if (v > 0.46) waxCell(g, rand);
      g.restore();
    }
  }
  return c;
}

export interface CombView { w: number; h: number; dx: number; dy: number; zoom: number }
export interface HoneyCell { col: number; row: number; x: number; y: number; r: number; level: number }
const combScale = (zoom: number): number => Math.max(0.6, 1 + Math.log(Math.max(0.1, zoom)) * 0.16);

/** The comb cells with honey in them that are on screen (the pattern repeats; same numbers as combPattern). */
export function honeyCells({ w, h, dx, dy, zoom }: CombView): HoneyCell[] {
  const s = combScale(zoom);
  const [ox, oy, cw, ch] = [w / 2 - dx * 0.5, h / 2 - dy * 0.5, (W / NX) * s, 1.5 * R * s];
  const cells: HoneyCell[] = [];
  for (let row = Math.floor(-oy / ch); row <= Math.ceil((h - oy) / ch); row++) {
    for (let col = Math.floor(-ox / cw) - 1; col <= Math.ceil((w - ox) / cw); col++) {
      const rand = random((((col % NX) + NX) % NX + (((row % NY) + NY) % NY) * NX) * 977 + 11);
      const v = rand();
      if (v <= 0.62) continue;
      cells.push({ col, row, x: ox + (col + (((row % 2) + 2) % 2) / 2) * cw, y: oy + row * ch, r: R * s, level: v > 0.8 ? 0.95 : 0.3 + rand() * 0.35 });
    }
  }
  return cells;
}

/** (dx, dy) = how far the map is panned, in px at the whole-vault zoom; zoom = zoom relative to the whole vault. */
export function drawBackground(g: Ctx, w: number, h: number, dx: number, dy: number, zoom: number): void {
  const light = (stops: Array<[number, string]>): void => {
    const f = g.createRadialGradient(w * 0.45, h * 0.35, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    for (const [at, colour] of stops) f.addColorStop(at, colour);
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
  };
  light([[0, '#6a470d'], [0.55, '#3f280a'], [1, '#1a1004']]);
  pattern ??= combPattern();
  const p = g.createPattern(pattern, 'repeat')!;
  const z = combScale(zoom) / SCALE;
  p.setTransform(new DOMMatrix().translate(w / 2 - dx * 0.5, h / 2 - dy * 0.5).scale(z));
  g.fillStyle = p;
  g.fillRect(0, 0, w, h);
  light([[0, 'rgba(26,16,4,.12)'], [0.6, 'rgba(26,16,4,.38)'], [1, 'rgba(14,8,2,.72)']]); // the edges fall into shadow, tiles stay in front
}
