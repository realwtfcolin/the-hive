// What was just written, and how strongly it still glows. Pure; the drawing is in glow.ts.
import type { ChangeItem } from '../app/types';
import type { HexCell, HoneyMap } from '../panes/honeycomb-layout';

export const FULL_MS = 30_000; // full strength
export const FADE_MS = 5 * 60_000; // gone after this
export const PULSE_MS = 25_000; // it breathes this long after a write, then glows steadily while it fades
export const FLASH_MS = 15_000; // a delete lights up its folder for this long

interface Mark {
  at: number;
  gone: boolean;
}
export interface Spot {
  cell: HexCell; // the file, or for a delete the folder it was in
  gone: boolean;
  v: number; // 0..1
  fresh: boolean; // still breathing
}

export function strength(age: number, gone: boolean): number {
  if (gone) return Math.max(0, Math.min(1, 1 - age / FLASH_MS));
  if (age <= FULL_MS) return 1;
  return Math.max(0, 1 - (age - FULL_MS) / (FADE_MS - FULL_MS)) ** 1.4;
}

export class Activity {
  private marks = new Map<string, Mark>();

  /** Notes a change. Only real writes count: not the list of older changes found when the app starts. */
  note(item: Pick<ChangeItem, 'kind' | 'path' | 'source'>, now: number): boolean {
    if (item.source !== 'live' && item.source !== 'rescan') return false;
    this.marks.set(item.path, { at: now, gone: item.kind === 'deleted' });
    return true;
  }

  get active(): boolean {
    return this.marks.size > 0;
  }

  /** Is anything still breathing? */
  breathing(now: number): boolean {
    for (const m of this.marks.values()) if (now - m.at < (m.gone ? FLASH_MS : PULSE_MS)) return true;
    return false;
  }

  /** Everything that glows now, strongest per cell. A file the map does not have yet waits for the next tree. */
  spots(map: HoneyMap, now: number): Spot[] {
    const best = new Map<string, Spot>();
    for (const [rel, m] of this.marks) {
      const age = now - m.at;
      const v = strength(age, m.gone);
      if (v <= 0) {
        this.marks.delete(rel);
        continue;
      }
      let at = rel;
      if (m.gone) {
        do at = at.includes('/') ? at.slice(0, at.lastIndexOf('/')) : '';
        while (at && !map.byRel.has(at));
      }
      const i = map.byRel.get(at);
      if (i == null) continue;
      const key = `${m.gone}${i}`;
      if ((best.get(key)?.v ?? 0) < v) best.set(key, { cell: map.cells[i], gone: m.gone, v, fresh: age < (m.gone ? FLASH_MS : PULSE_MS) });
    }
    return [...best.values()];
  }
}
