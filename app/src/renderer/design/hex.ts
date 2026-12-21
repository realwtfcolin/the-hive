// Hex motif geometry, shared by the shell (R5) and the graph (R6). Pointy-top hexagons.

/** Corner points of a pointy-top hexagon of circumradius r centred at (cx, cy). */
export function hexPoints(cx: number, cy: number, r: number): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

export const hexPath = (cx: number, cy: number, r: number): string =>
  hexPoints(cx, cy, r).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('') + 'Z';

/** CSS clip-path for a pointy-top hex filling its box. */
export const HEX_CLIP = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';

/** Centre of cell (q, r) in axial coordinates for hexagons of circumradius size. */
export function axialToPixel(q: number, r: number, size: number): [number, number] {
  return [size * Math.sqrt(3) * (q + r / 2), size * 1.5 * r];
}

/** Spiral of axial cells around the origin: ring 0, ring 1, ... used to pack cells into a honeycomb cluster. */
export function hexSpiral(count: number): Array<[number, number]> {
  const out: Array<[number, number]> = [[0, 0]];
  const dirs: Array<[number, number]> = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  for (let ring = 1; out.length < count; ring++) {
    let q = -ring;
    let r = ring;
    for (const [dq, dr] of dirs) {
      for (let s = 0; s < ring && out.length < count; s++) {
        out.push([q, r]);
        q += dq;
        r += dr;
      }
    }
  }
  return out.slice(0, count);
}

/** Tileable honeycomb line pattern as an SVG data URI (CSP allows data: images). */
export function honeycombDataUri(size: number, stroke: string, opacity: number): string {
  const w = Math.sqrt(3) * size;
  const h = 3 * size;
  const cells = [hexPath(w / 2, size, size), hexPath(0, size * 2.5, size), hexPath(w, size * 2.5, size)];
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w.toFixed(2)}" height="${h}">` +
    `<path d="${cells.join('')}" fill="none" stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="1"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
