// How a bee walks about on the cell of its file: back and forth along the top or the bottom of the hex, so the name in the
// middle stays free, with small pauses. Writing is brisker than reading. Pure; times are passed in.
export interface Step {
  x: number; // from the middle of the cell, in hex radii
  y: number;
  heading: number; // the way it walks
  moving: boolean;
}

const HALF = 0.5; // half the length of a lane
const PACE = { write: { period: 2_400, rest: 0.12 }, read: { period: 5_600, rest: 0.4 } };

/** `i` = which bee on this cell: even ones walk at the top, odd ones at the bottom, later pairs a little further out. */
export function walkAt(seed: number, i: number, now: number, writing: boolean): Step {
  const { period, rest } = writing ? PACE.write : PACE.read;
  const p = (now / period + seed + Math.floor(i / 2) * 0.37) % 1;
  const dir = p < 0.5 ? 1 : -1;
  const q = (p * 2) % 1;
  const u = Math.min(1, q / (1 - rest));
  const x = dir * HALF * (2 * u * u * (3 - 2 * u) - 1);
  const lane = i % 2 ? 1 : -1;
  const out = 1 + Math.floor(i / 2) * 0.4;
  const y = lane * (0.68 - 0.1 * (x / HALF) ** 2);
  const slope = (-lane * 0.2 * x) / HALF ** 2;
  return { x: x * out, y: y * out, heading: Math.atan2(slope * dir, dir), moving: q < 1 - rest };
}
