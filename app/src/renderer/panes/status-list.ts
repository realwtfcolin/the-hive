// What the "Status now" panel says about each working bee. Pure; built from the facts the bees already carry.
import type { AgentWork } from '../app/types';
import { beeName, kindOf, type BeeKind } from '../honey/bee-kinds';
import { doing, projectOf } from './BeeCard';

export interface WorkingBee {
  id: string;
  agent: AgentWork | null; // null = a visitor
  side: string | null; // a changed file it is at, which no agent named
}

export interface StatusRow {
  id: string;
  kind: BeeKind;
  title: string;
  time: string; // '' = not known
  since: number;
  rel: string | null; // the file in the vault; null = none
  file: string; // its name
  project: string;
  now: string;
  wrote: boolean;
}

/** Short, for a narrow column: 12 min, 1 h 5 min. */
export function shortTime(ms: number, longer = false): string {
  const min = Math.floor(ms / 60_000);
  const plus = longer ? '+' : '';
  return min < 1 ? (longer ? '1+ min' : '< 1 min') : min < 60 ? `${min}${plus} min` : `${Math.floor(min / 60)} h ${min % 60}${plus} min`;
}

/** Longest at work first, visitors last. */
export const byWork = (a: StatusRow, b: StatusRow): number =>
  Number(a.kind === 'visitor') - Number(b.kind === 'visitor') || (a.since || Infinity) - (b.since || Infinity) || (a.id < b.id ? -1 : 1);

export function statusRows(bees: WorkingBee[], now: number): StatusRow[] {
  return bees
    .map(({ id, agent: a, side }): StatusRow => {
      const rel = side ?? a?.file ?? null;
      const word = a ? doing(a, now) : 'Changed';
      return {
        id, rel, kind: kindOf(a), title: beeName(id), since: a?.since ?? 0,
        time: a?.since ? shortTime(now - a.since, a.longer) : '',
        file: rel ? rel.slice(rel.lastIndexOf('/') + 1) : 'No file in the vault',
        project: projectOf(rel ?? a?.home ?? null), now: word, wrote: word === 'Writing' || word === 'Changed',
      };
    })
    .sort(byWork);
}

/** A name in two parts: the first may be cut short, the end always shows. */
export function midCut(name: string): [string, string] {
  const end = Math.max(0, name.length - 9);
  return name.length < 16 ? [name, ''] : [name.slice(0, end), name.slice(end)];
}
