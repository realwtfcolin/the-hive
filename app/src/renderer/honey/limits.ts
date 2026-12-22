// How far the map can be zoomed and moved. The limits come from the size of the whole structure and of the window, so they
// follow both.
import type { Box } from '../panes/honeycomb-layout';
import type { View } from './scene';

const FIT = 0.92; // share of the window the whole structure fills
const OUT = 0.82; // the furthest zoom out, as a share of the fitted view
const MOST = 11; // the furthest zoom in: a tile about 220 px wide

/** The view that shows a box, `pad` = the share of the window it may fill. */
export function fitView(b: Box, w: number, h: number, pad = FIT): View {
  const k = Math.min(w / Math.max(1, b.x1 - b.x0), h / Math.max(1, b.y1 - b.y0)) * pad;
  return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, k: Math.max(0.01, Math.min(MOST, k)) };
}

export function zoomRange(all: Box, w: number, h: number): [number, number] {
  return [fitView(all, w, h).k * OUT, MOST];
}

/** The nearest view inside the limits. Zoomed out, the whole structure stays on screen; zoomed in, its edge can come to
 * near the middle of the window, so tiles at the edge can still be centred. */
export function clampView(v: View, all: Box, w: number, h: number): View {
  if (!w || !h) return v;
  const [lo, hi] = zoomRange(all, w, h);
  const k = Math.max(lo, Math.min(hi, v.k));
  const near = Math.max(0, Math.min(1, (k / (lo / OUT) - 1) / 1.5));
  const room = 0.02 + 0.4 * near; // empty space allowed past an edge, as a share of the window
  const axis = (at: number, a: number, b: number, size: number): number => {
    const [p, q] = [a + (0.5 - room) * size, b - (0.5 - room) * size];
    return Math.max(Math.min(p, q), Math.min(Math.max(p, q), at));
  };
  return { k, x: axis(v.x, all.x0, all.x1, w / k), y: axis(v.y, all.y0, all.y1, h / k) };
}
