// V1.8.3: the sizes Colin drags: the width of the left and right pane, and the share of "Status now" above the preview.
// The limits are pure and tested; null = the built-in size.
export interface Sizes {
  side: number | null;
  right: number | null;
  status: number | null; // share of the right column, 0..1
}

export type SizeKey = keyof Sizes;

export const LIMITS: Record<SizeKey, [number, number]> = { side: [200, 440], right: [250, 540], status: [0.15, 0.75] };
export const MIN_MAP = 420; // the middle never gets narrower than this
const GAPS = 48;
const KEY = 'hive.layout';

export const defaults = (): Sizes => ({ side: null, right: null, status: null });

const between = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** A wanted size, kept inside its limits; a pane also leaves room for the map beside the other pane. */
export function limit(key: SizeKey, want: number, window: number, other = 0): number {
  const [lo, hi] = LIMITS[key];
  if (key === 'status') return between(want, lo, hi);
  return Math.round(between(want, lo, Math.max(lo, Math.min(hi, window - other - MIN_MAP - GAPS))));
}

export function loadSizes(): Sizes {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    const take = (k: SizeKey): number | null => {
      const v = raw[k];
      return typeof v === 'number' && Number.isFinite(v) ? between(v, ...LIMITS[k]) : null;
    };
    return { side: take('side'), right: take('right'), status: take('status') };
  } catch {
    return defaults();
  }
}

export function saveSizes(s: Sizes): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable: the sizes hold for this session */
  }
}
