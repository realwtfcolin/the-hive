// V1.6.6: what the queen does while nothing is being worked on. She lives at the core of the hive: mostly laying on the
// cells there, walking or hovering around them, and only now and then flying out to look at another part. Pure.
import { cellXY, HEX_SIZE, type HexCell, type HoneyMap } from '../panes/honeycomb-layout';
import { hash, TAU } from './ink';

export type Act = 'lay' | 'walk' | 'hover' | 'out' | 'back';
const PLAN: ReadonlyArray<readonly [Act, number]> = [
  ['lay', 18_000], ['walk', 10_000], ['lay', 14_000], ['hover', 7_000], ['lay', 12_000], ['out', 6_000], ['back', 4_000],
];
export const CYCLE_MS = PLAN.reduce((n, p) => n + p[1], 0);

const cores = new WeakMap<HoneyMap, HexCell[]>();
/** The cells at the middle of the hive, the middle one first. */
export function coreCells(map: HoneyMap): HexCell[] {
  let core = cores.get(map);
  if (!core) {
    const at = map.cells.map((c) => cellXY(c));
    const mx = at.reduce((n, p) => n + p[0], 0) / at.length;
    const my = at.reduce((n, p) => n + p[1], 0) / at.length;
    const far = (c: HexCell): number => Math.hypot(cellXY(c)[0] - mx, cellXY(c)[1] - my);
    core = [...map.cells].sort((a, b) => far(a) - far(b)).slice(0, 7);
    cores.set(map, core);
  }
  return core;
}

/** What she does `t` ms after the work stopped, and where (world units). */
export function idleAt(map: HoneyMap, t: number): { act: Act; x: number; y: number } {
  const cycle = Math.floor(t / CYCLE_MS);
  let left = t % CYCLE_MS;
  let i = 0;
  while (left >= PLAN[i][1]) left -= PLAN[i++][1];
  const [act, ms] = PLAN[i];
  const core = coreCells(map);
  if (!core.length) return { act, x: 0, y: 0 };
  const [cx, cy] = cellXY(core[0]);
  if (act === 'walk') {
    const a = (left / ms) * TAU;
    return { act, x: cx + Math.cos(a) * HEX_SIZE * 2.2, y: cy + Math.sin(a) * HEX_SIZE * 2.2 };
  }
  if (act === 'hover') return { act, x: cx + Math.sin(left / 900) * HEX_SIZE * 0.7, y: cy + Math.sin(left / 1300) * HEX_SIZE * 0.5 };
  const to = act === 'lay' ? core[(cycle * 3 + i) % core.length] : act === 'out' ? map.cells[Math.floor(hash(`${cycle}`, 7) * map.cells.length)] : core[0];
  const [x, y] = cellXY(to);
  return { act, x, y };
}
