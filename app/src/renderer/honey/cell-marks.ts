// The cell a bee is at, for as long as it is there. Read: a thin frame and a calm light sweeping across. Written: honey
// filling it from the bottom and a thick double frame that pulses. Told apart by movement and shape, not only colour.
import { HEX_SIZE, type HexCell } from '../panes/honeycomb-layout';
import { hash, hexTrace } from './ink';
import { onScreen, TILE, type Shot } from './scene';

type Ctx = CanvasRenderingContext2D;
const SWEEP_MS = 2_800;
const PULSE_MS = 900;
const FILL_MS = 2_400;

function frame(g: Ctx, x: number, y: number, r: number, colour: string, width: number): void {
  hexTrace(g, x, y, r);
  g.lineJoin = 'round';
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.stroke();
}

function viewed(g: Ctx, x: number, y: number, r: number, p: number): void {
  g.save();
  hexTrace(g, x, y, r);
  g.clip();
  const at = x - r * 2 + p * r * 4;
  const light = g.createLinearGradient(at - r * 0.6, y - r * 0.3, at + r * 0.6, y + r * 0.3);
  for (const [t, a] of [[0, 0], [0.5, 0.75], [1, 0]]) light.addColorStop(t, `rgba(255,255,255,${a})`);
  g.fillStyle = light;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
  frame(g, x, y, r, '#0d3b66', Math.max(3, r * 0.1));
  frame(g, x, y, r, '#cfeaff', Math.max(1.5, r * 0.05));
}

/** `rise` = how full, 0..1; `beat` = the pulse, 0..1. */
function edited(g: Ctx, x: number, y: number, r: number, rise: number, beat: number, wave: number): void {
  g.save();
  hexTrace(g, x, y, r);
  g.clip();
  const top = y + r - rise * r * 2;
  g.beginPath();
  g.moveTo(x - r, y + r);
  for (let i = 0; i <= 8; i++) g.lineTo(x - r + (i / 4) * r, top + Math.sin(i * 1.4 + wave) * r * 0.07);
  g.lineTo(x + r, y + r);
  g.closePath();
  g.fillStyle = 'rgba(232,126,0,.55)';
  g.fill();
  g.restore();
  frame(g, x, y, r + beat * r * 0.14, '#3d1600', Math.max(5, r * 0.2));
  frame(g, x, y, r + beat * r * 0.14, '#ff8a00', Math.max(3, r * 0.12));
  frame(g, x, y, r * 0.84, '#fff1c2', Math.max(1.5, r * 0.06));
}

export function drawMarks(g: Ctx, s: Shot, marks: Array<{ cell: HexCell; writing: boolean }>, now: number, still: boolean): void {
  if (s.grow < Infinity) return;
  const rs = HEX_SIZE * s.view.k;
  const r = Math.max(rs * TILE, 6);
  for (const { cell, writing } of marks) {
    if (s.building?.has(cell.rel)) continue;
    const [x, y] = onScreen(s, cell);
    if (x < -rs * 2 || y < -rs * 2 || x > s.w + rs * 2 || y > s.h + rs * 2) continue;
    const seed = hash(cell.rel, 7);
    if (!writing) viewed(g, x, y, r, still ? 0.5 : (now / SWEEP_MS + seed) % 1);
    else if (still) edited(g, x, y, r, 0.5, 0, 0);
    else edited(g, x, y, r, 0.15 + 0.7 * ((now / FILL_MS + seed) % 1), (Math.sin((now / PULSE_MS) * Math.PI * 2) + 1) / 2, now / 260);
  }
}
