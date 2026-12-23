// Text on the map: file names wrapped inside their cell, folder names and project plates when zoomed out.
import type { HexCell } from '../panes/honeycomb-layout';
import type { StampKind } from './looks';
import { drawStamp } from './tile-art';

type Ctx = CanvasRenderingContext2D;
const FAMILY = "'Inter Hive', 'Segoe UI', sans-serif";
const INK = '#140b00';
const PLATE = '#120c05';

interface Lines {
  text: string[];
  fit: number; // font size factor, so a long word fits before it is cut
}
const cache = new Map<string, Lines>();
export const forgetLabels = (): void => cache.clear();

const isFolder = (c: HexCell): boolean => c.kind === 'folder' || c.kind === 'collapsed';

/** Breaks a name into lines. Measured for a cell of radius 100 with a 24 px font, so it holds at every zoom. */
function wrap(g: Ctx, cell: HexCell): Lines {
  const folder = isFolder(cell);
  const key = `${folder}${cell.name}`;
  const old = cache.get(key);
  if (old) return old;
  g.font = `${folder ? 700 : 600} 24px ${FAMILY}`;
  const width = (s: string): number => g.measureText(s.trimEnd()).width;
  const box = folder ? 132 : 122;
  const parts = (cell.name || 'vault').split(/(?<=[ _\-.])/);
  const fit = Math.max(0.76, Math.min(1, box / Math.max(...parts.map(width))));
  const max = box / fit;
  const text: string[] = [];
  let cur = '';
  for (let w of parts) {
    if (cur && width(cur + w) > max) {
      text.push(cur);
      cur = '';
    }
    while (width(cur + w) > max) {
      let n = w.length - 1;
      while (n > 1 && width(w.slice(0, n)) > max) n--;
      text.push(w.slice(0, n));
      w = w.slice(n);
    }
    cur += w;
  }
  if (cur) text.push(cur);
  const most = folder ? 2 : 3;
  if (text.length > most) {
    // Too long: keep the start and the end, because long names often differ only at the end (dates, versions).
    let tail = cell.name.replace(/\.\w{1,5}$/, '').slice(text.slice(0, most - 1).join('').length);
    while (tail.length > 1 && width(`…${tail}`) > max) tail = tail.slice(1);
    text.length = most;
    text[most - 1] = `…${tail.trimStart()}`;
  }
  const lines = { text: text.map((t) => t.trim()), fit };
  cache.set(key, lines);
  return lines;
}

export function drawLabel(g: Ctx, cell: HexCell, x: number, y: number, r: number, ink?: string): void {
  const { text, fit } = wrap(g, cell);
  const size = Math.min(19, r * 0.24) * fit;
  g.font = `${isFolder(cell) ? 700 : 600} ${size}px ${FAMILY}`;
  g.fillStyle = ink ?? INK;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const y0 = y + (isFolder(cell) ? 0 : r * -0.03) - ((text.length - 1) / 2) * size * 1.12;
  if (ink) {
    // On the heat map a tile can have any colour: the edge keeps the name readable on all of them.
    g.lineWidth = size * 0.2;
    g.lineJoin = 'round';
    g.strokeStyle = ink === INK ? 'rgba(255,240,200,.55)' : 'rgba(10,6,40,.8)';
    text.forEach((t, i) => g.strokeText(t, x, y0 + i * size * 1.12));
  }
  text.forEach((t, i) => g.fillText(t, x, y0 + i * size * 1.12));
}

export type Rect = [number, number, number, number]; // x, y, width, height
const hits = (a: Rect, b: Rect): boolean => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

/** Is this screen point on the label's own group? */
export type OnGroup = (x: number, y: number) => boolean;

/** A free place for a label centred on (x, y): there, else moved up or down only as far as needed, on its own group. */
export function freeRect(x: number, y: number, w: number, h: number, taken: Rect[], on: OnGroup): Rect | null {
  for (let d = 0; d <= 64; d += 2) {
    for (const dy of d ? [d, -d] : [0]) {
      const rect: Rect = [x - w / 2, y + dy - h / 2, w, h];
      if ((!dy || on(x, y + dy)) && !taken.some((t) => hits(t, rect))) return rect;
    }
  }
  return null;
}

/** Project name on a dark plate with its stamp. Returns the space it took. */
export function drawPlate(g: Ctx, name: string, stamp: StampKind, colour: string, x: number, y: number, taken: Rect[], on: OnGroup): Rect {
  g.font = `600 13px ${FAMILY}`;
  const w = g.measureText(name).width + 46;
  const rect: Rect = freeRect(x, y, w, 30, taken, on) ?? [x - w / 2, y - 15, w, 30];
  const mid = rect[1] + 15;
  g.beginPath();
  g.roundRect(...rect, 9);
  g.fillStyle = PLATE;
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = colour;
  g.stroke();
  drawStamp(g, stamp, rect[0] + 18, mid, 6.5, colour);
  g.fillStyle = '#ffffff';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(name, rect[0] + 33, mid + 0.5);
  return rect;
}

/** Folder name on a small dark tag in the middle of its section; skipped if no place on the section is free. */
export function drawFolderTag(g: Ctx, name: string, x: number, y: number, room: number, taken: Rect[], on: OnGroup): void {
  g.font = `600 11px ${FAMILY}`;
  let label = name;
  while (label.length > 4 && g.measureText(label).width > room) label = `${label.replace(/…$/, '').slice(0, -1)}…`;
  const rect = freeRect(x, y, g.measureText(label).width + 12, 18, taken, on);
  if (!rect) return;
  taken.push(rect);
  g.beginPath();
  g.roundRect(...rect, 5);
  g.fillStyle = 'rgba(18,12,5,.84)';
  g.fill();
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, x, rect[1] + 9.5);
}
