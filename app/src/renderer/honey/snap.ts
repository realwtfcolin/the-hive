// Snap to action: which view shows every place that is being worked on, and when the map may move to it.
import { cellXY, HEX_SIZE, type Box, type HexCell } from '../panes/honeycomb-layout';
import { fitView, zoomRange } from './limits';
import type { View } from './scene';

export const SNAP_EVERY_MS = 2_000;
const ROOM = 80; // px kept free around the places
const CLOSEST = 6; // zoom for one or two tiles: near enough to read, with their neighbours in view

/** The view that shows all these tiles, inside the zoom limits of the map. */
export function fitPlaces(cells: HexCell[], bounds: Box, w: number, h: number): View {
  const at = cells.map((c) => cellXY(c));
  const box: Box = {
    x0: Math.min(...at.map((p) => p[0])) - HEX_SIZE, x1: Math.max(...at.map((p) => p[0])) + HEX_SIZE,
    y0: Math.min(...at.map((p) => p[1])) - HEX_SIZE, y1: Math.max(...at.map((p) => p[1])) + HEX_SIZE,
  };
  const v = fitView(box, Math.max(w / 2, w - ROOM * 2), Math.max(h / 2, h - ROOM * 2), 1);
  const [lo, hi] = zoomRange(bounds, w, h);
  return { ...v, k: Math.max(lo, Math.min(hi, CLOSEST, v.k)) };
}

export class Follower {
  private key = '';
  private at = -Infinity;

  /** Forget the last move, so that the next look moves at once. */
  reset(): void {
    this.key = '';
    this.at = -Infinity;
  }

  /** The view to move to, or null: nothing going on, nothing new, or moved too short a time ago. */
  next(cells: HexCell[], bounds: Box, w: number, h: number, now: number): View | null {
    if (!cells.length || !w || !h || now - this.at < SNAP_EVERY_MS) return null;
    const key = `${w}x${h} ${[...new Set(cells.map((c) => `${c.q},${c.r}`))].sort().join(' ')}`;
    if (key === this.key) return null;
    [this.key, this.at] = [key, now];
    return fitPlaces(cells, bounds, w, h);
  }
}

const KEY = 'hive.snap';
export const savedSnap = (): boolean => {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
};
export const saveSnap = (on: boolean): void => {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* storage unavailable: it still works for this session */
  }
};
