// Squarified treemap layout. Pure: rect areas are proportional to item sizes (before padding).
export interface TItem {
  key: string;
  size: number;
}
export interface TRect {
  key: string;
  size: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

function worst(row: number[], side: number): number {
  const s = row.reduce((a, b) => a + b, 0);
  const max = Math.max(...row);
  const min = Math.min(...row);
  return Math.max((side * side * max) / (s * s), (s * s) / (side * side * min));
}

/** Lays items (size > 0) into the w x h box. Total rect area equals w*h; each area = size / total * w*h. */
export function layoutTreemap(items: TItem[], w: number, h: number): TRect[] {
  const list = items.filter((i) => i.size > 0).sort((a, b) => b.size - a.size);
  const total = list.reduce((a, i) => a + i.size, 0);
  if (!list.length || w <= 0 || h <= 0 || total <= 0) return [];
  const scale = (w * h) / total;
  const out: TRect[] = [];
  let x = 0;
  let y = 0;
  let bw = w;
  let bh = h;
  let i = 0;
  while (i < list.length) {
    const side = Math.min(bw, bh);
    const row: number[] = [];
    let j = i;
    while (j < list.length) {
      const next = [...row, list[j].size * scale];
      if (row.length && worst(next, side) > worst(row, side)) break;
      row.push(list[j].size * scale);
      j++;
    }
    const rowArea = row.reduce((a, b) => a + b, 0);
    if (bw >= bh) {
      const colW = rowArea / bh;
      let cy = y;
      for (let k = 0; k < row.length; k++) {
        const rh = row[k] / colW;
        out.push({ key: list[i + k].key, size: list[i + k].size, x, y: cy, w: colW, h: rh });
        cy += rh;
      }
      x += colW;
      bw -= colW;
    } else {
      const rowH = rowArea / bw;
      let cx = x;
      for (let k = 0; k < row.length; k++) {
        const rw = row[k] / rowH;
        out.push({ key: list[i + k].key, size: list[i + k].size, x: cx, y, w: rw, h: rowH });
        cx += rw;
      }
      y += rowH;
      bh -= rowH;
    }
    i = j;
  }
  return out;
}

/** Hex-styled cell: a rectangle with the left and right corners cut to a point (flat-top hexagon feel). */
export function hexRectPath(r: { x: number; y: number; w: number; h: number }, inset = 1): string {
  const x = r.x + inset;
  const y = r.y + inset;
  const w = Math.max(0, r.w - inset * 2);
  const h = Math.max(0, r.h - inset * 2);
  const c = Math.min(h / 2, w / 4, 14);
  return `M${x + c},${y} L${x + w - c},${y} L${x + w},${y + h / 2} L${x + w - c},${y + h} L${x + c},${y + h} L${x},${y + h / 2} Z`;
}

/** Top folders by total size (files directly under the root grouped by their first path part). */
export function groupByTopFolder(files: Array<{ rel: string; size: number }>): TItem[] {
  const m = new Map<string, number>();
  for (const f of files) {
    const i = f.rel.indexOf('/');
    const key = i < 0 ? f.rel : f.rel.slice(0, i) + '/';
    m.set(key, (m.get(key) ?? 0) + f.size);
  }
  return [...m].map(([key, size]) => ({ key, size }));
}
