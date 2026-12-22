// Files changed in the last seconds, for the file tree.
import { useEffect, useState } from 'react';
import { SHOW_MS } from '../honey/activity';

export function useRecent(): ReadonlySet<string> {
  const [recent, setRecent] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const at = new Map<string, number>();
    let timer = 0;
    const update = (): void => {
      timer = 0;
      const now = Date.now();
      for (const [rel, t] of at) if (now - t >= SHOW_MS) at.delete(rel);
      setRecent((old) => (old.size === at.size && [...at.keys()].every((k) => old.has(k)) ? old : new Set(at.keys())));
      if (at.size) timer = window.setTimeout(update, 1_000);
    };
    const off = window.hive.onChange((item) => {
      if (item.source !== 'live' && item.source !== 'rescan') return;
      at.set(item.path, Date.now());
      clearTimeout(timer);
      timer = window.setTimeout(update, 120); // a burst of changes is one update
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);
  return recent;
}

/** The rows to mark: the file itself, or the nearest folder above it that is showing. */
export function markedRows(recent: ReadonlySet<string>, shown: { has: (key: string) => boolean }): Set<string> {
  const out = new Set<string>();
  for (const rel of recent) {
    let at = rel;
    while (at && !shown.has(at)) at = at.includes('/') ? at.slice(0, at.lastIndexOf('/')) : '';
    if (at) out.add(at);
  }
  return out;
}
