// Pure helpers for the Changed strip: merge by path, keep 24 h, glow then fade by age.
import type { ChangeItem } from '../app/types';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const GLOW_MS = 8_000;

/** Adds an item (newest per path wins), drops anything older than 24 h, newest first. */
export function mergeChange(list: ChangeItem[], item: ChangeItem, now: number): ChangeItem[] {
  const next = [item, ...list.filter((c) => c.path !== item.path)];
  return next.filter((c) => now - c.time <= DAY_MS).sort((a, b) => b.time - a.time);
}

/** 1 while glowing, then eases from 0.85 down to 0.35 over the 24 h. */
export function freshness(item: ChangeItem, now: number): { glow: boolean; opacity: number } {
  const age = Math.max(0, now - item.time);
  if (age <= GLOW_MS) return { glow: true, opacity: 1 };
  const t = Math.min(1, age / DAY_MS);
  return { glow: false, opacity: 0.85 - 0.5 * t };
}

export function labelOf(item: ChangeItem): string {
  if (item.source === 'mtime') return 'changed (file time), no diff available';
  if (item.kind === 'modified' && !item.diffAvailable) return 'modified, no diff available';
  return item.kind;
}
