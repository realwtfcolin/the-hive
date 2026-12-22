// One shared refresh (top-bar button, F5, Ctrl+R), as in the Network Dashboard: every view that shows data registers how to read
// it again and updates in place, so the open view, the selection and the zoom stay. It only reads.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { play } from '../sound/sound';

export interface RefreshState { phase: 'idle' | 'running' | 'done' | 'error'; error: string }
let state: RefreshState = { phase: 'idle', error: '' };
const subs = new Set<() => void>();
const set = (s: RefreshState): void => {
  state = s;
  subs.forEach((f) => f());
};
const loaders = new Set<() => Promise<unknown>>();
let flight: Promise<void> | null = null; // a second call while one runs joins it
let clear = 0;
const MIN_MS = 700; // the icon spins long enough to be seen

/** Read this again on refresh; a rejected promise shows as a failed refresh. */
export function useOnRefresh(load: () => Promise<unknown>): void {
  const now = useRef(load);
  now.current = load;
  useEffect(() => {
    const f = (): Promise<unknown> => now.current();
    loaders.add(f);
    return () => void loaders.delete(f);
  }, []);
}

export function refreshAll(): Promise<void> {
  return (flight ??= (async () => {
    window.clearTimeout(clear);
    set({ phase: 'running', error: '' });
    const [results] = await Promise.all([
      Promise.allSettled([...loaders].map((f) => Promise.resolve().then(f))),
      new Promise((r) => setTimeout(r, MIN_MS)),
    ]);
    const failed = results.filter((r) => r.status === 'rejected').length;
    set(failed ? { phase: 'error', error: `Refresh failed for ${failed} part${failed === 1 ? '' : 's'}` } : { phase: 'done', error: '' });
    play(failed ? 'error' : 'success');
    clear = window.setTimeout(() => state.phase === 'done' && set({ phase: 'idle', error: '' }), 3500); // errors stay until the next try
    flight = null;
  })());
}

const subscribe = (f: () => void): (() => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export const useRefresh = (): RefreshState => useSyncExternalStore(subscribe, () => state);
