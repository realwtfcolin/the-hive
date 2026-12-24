// V1.8.3: what the sidebar's "Needs you" card tells the small marker on the map, and the marker's click back to the card.
import { useSyncExternalStore } from 'react';

export const NEEDS_YOU = 'hive:needs-you';

let mark: { waiting: number; live: boolean } = { waiting: 0, live: false };
const listeners = new Set<() => void>();

export function setMark(waiting: number, live: boolean): void {
  if (mark.waiting === waiting && mark.live === live) return;
  mark = { waiting, live };
  listeners.forEach((l) => l());
}
export const getMark = (): { waiting: number; live: boolean } => mark;
export const useMark = (): { waiting: number; live: boolean } =>
  useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), getMark);
