// Which bee is which, and what each is called. All three are the worker's drawing (bee-art.ts) with small changes: a visitor
// (a file changed and no known agent did it) has cream fur, the queen (the Assistant) is larger, longer and crowned.
import type { AgentWork } from '../app/types';

export type BeeKind = 'worker' | 'visitor' | 'queen';

export const kindOf = (agent: AgentWork | null): BeeKind => (agent ? 'worker' : 'visitor');

export const QUEEN_SIZE = 1.35; // times a worker
export const QUEEN_STRETCH = 1.15; // her abdomen

/** Width of the crown in units (half a bee's length), so that it is never under 9 px on screen. */
export const crownFor = (size: number): number => Math.max(0.5, Math.ceil(90 / size) / 10);

export const BEE_NAMES = ['Forager bee', 'Guard bee', 'House bee'] as const;
const names = new Map<string, string>();

/** A name picked at random the first time, and the same for that bee from then on. The queen is not one of these. */
export function beeName(id: string, random: () => number = Math.random): string {
  let name = names.get(id);
  if (!name) names.set(id, (name = BEE_NAMES[Math.min(BEE_NAMES.length - 1, Math.floor(random() * BEE_NAMES.length))]));
  return name;
}
