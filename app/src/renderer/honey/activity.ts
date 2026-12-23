// What was just written, and how strongly it still shows. Pure; the drawing is in rings.ts.
import type { ChangeItem } from '../app/types';
import type { HexCell, HoneyMap } from '../panes/honeycomb-layout';

export const SHOW_MS = 20_000; // a change shows this long after the last write, and fades at the end of it
const END_MS = 5_000;

interface Mark {
  at: number;
  gone: boolean;
}
export interface Spot {
  cell: HexCell; // the file, or for a delete the folder it was in
  gone: boolean;
  v: number; // 0..1
}

export const strength = (age: number): number => Math.max(0, Math.min(1, (SHOW_MS - age) / END_MS));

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

  /** Everything that shows now, strongest per cell. A file the map does not have yet waits for the next tree. */
  spots(map: HoneyMap, now: number): Spot[] {
    const best = new Map<string, Spot>();
    for (const [rel, m] of this.marks) {
      const age = now - m.at;
      const v = strength(age);
      if (v <= 0) {
        this.marks.delete(rel);
        continue;
      }
      let at = rel;
      if (m.gone) {
        do at = at.includes('/') ? at.slice(0, at.lastIndexOf('/')) : '';
        while (at && !map.byRel.has(at));
      }
      let i = map.byRel.get(at);
      // A file inside a folded-up folder has no tile of its own: the folder's tile shows its changes.
      for (let up = at; i == null && up.includes('/'); ) {
        up = up.slice(0, up.lastIndexOf('/'));
        const j = map.byRel.get(up);
        if (j != null && map.cells[j].kind === 'collapsed') i = j;
      }
      if (i == null) continue;
      const key = `${m.gone}${i}`;
      if ((best.get(key)?.v ?? 0) < v) best.set(key, { cell: map.cells[i], gone: m.gone, v });
    }
    return [...best.values()];
  }
}
