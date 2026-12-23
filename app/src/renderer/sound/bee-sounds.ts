// Which bee sound to play when. One of each kind at most, however many bees: it sounds when the action starts and again
// now and then while it lasts. No audio here.
export type BeeSound = 'bee-build' | 'bee-view' | 'bee-edit';

export const REPEAT_MS: Record<BeeSound, number> = { 'bee-build': 2_600, 'bee-view': 6_000, 'bee-edit': 3_500 };
export const GAP_MS = 1_500; // between two of one kind, also when the action stops and starts again

export interface Doing {
  building: boolean; // the queen is at a new cell
  marks: ReadonlyArray<{ writing: boolean }>; // the cells the bees are at
}

export function beeSounds(): (now: number, doing: Doing) => BeeSound[] {
  const last = new Map<BeeSound, number>();
  let going = new Set<BeeSound>();
  return (now, { building, marks }) => {
    const active = new Set<BeeSound>();
    if (building) active.add('bee-build');
    if (marks.some((m) => !m.writing)) active.add('bee-view');
    if (marks.some((m) => m.writing)) active.add('bee-edit');
    const due = [...active].filter((s) => {
      const since = now - (last.get(s) ?? -Infinity);
      return since >= (going.has(s) ? REPEAT_MS[s] : GAP_MS);
    });
    for (const s of due) last.set(s, now);
    // A start held back by the gap stays a start, so it sounds as soon as the gap is over.
    going = new Set([...active].filter((s) => going.has(s) || due.includes(s)));
    return due;
  };
}
