// What Colin answered to the queen's suggestions: "Later" hides one for a day, "Dismiss" until it changes (its key then
// changes too). Kept in localStorage; the choosing is pure.
export interface SuggestItem {
  key: string;
  kind: 'issue' | 'optimization' | 'idea';
  rel: string;
  noticed: string;
  why: string;
  role: 'Debugger' | 'Vault Librarian';
  queued: boolean;
}
export interface Answers {
  later: Record<string, number>; // key -> hidden until
  dismissed: string[];
}

export const DAY_MS = 86_400_000;
export const WAITING = 4; // never more than a few
const KEY = 'hive.suggestions';
const KEPT = 500;

export const none = (): Answers => ({ later: {}, dismissed: [] });
export const later = (a: Answers, key: string, now: number): Answers => ({ ...a, later: { ...a.later, [key]: now + DAY_MS } });
export const dismiss = (a: Answers, key: string): Answers => ({ ...a, dismissed: [...a.dismissed.filter((k) => k !== key), key].slice(-KEPT) });

/** `waiting`: the few to show, most useful first. `queued`: already sent, they do not wait any more. */
export function choose(items: SuggestItem[], a: Answers, now: number): { waiting: SuggestItem[]; queued: SuggestItem[] } {
  const shown = items.filter((i) => !a.dismissed.includes(i.key) && !(a.later[i.key] > now));
  return { waiting: shown.filter((i) => !i.queued).slice(0, WAITING), queued: shown.filter((i) => i.queued).slice(0, WAITING) };
}

export function loadAnswers(): Answers {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Answers>;
    return { later: raw.later && typeof raw.later === 'object' ? raw.later : {}, dismissed: Array.isArray(raw.dismissed) ? raw.dismissed : [] };
  } catch {
    return none();
  }
}

export function saveAnswers(a: Answers, now = Date.now()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...a, later: Object.fromEntries(Object.entries(a.later).filter(([, until]) => until > now)) }));
  } catch {
    /* storage unavailable: the answer still holds for this session */
  }
}
