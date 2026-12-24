// User settings kept in localStorage; applied to the document root as CSS variables / a data attribute.
export interface Settings {
  fontScale: number; // 0.85 .. 1.4
  reduceMotion: boolean;
  queenMessages: boolean;
  suggestions: boolean;
  animations: 'full' | 'light' | 'off'; // the moving honey
}

const KEY = 'hive.settings';
export const DEFAULTS: Settings = { fontScale: 1, reduceMotion: false, queenMessages: true, suggestions: true, animations: 'full' };

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    const fs = typeof raw.fontScale === 'number' && raw.fontScale >= 0.85 && raw.fontScale <= 1.4 ? raw.fontScale : 1;
    return { fontScale: fs, reduceMotion: raw.reduceMotion === true, queenMessages: raw.queenMessages !== false, suggestions: raw.suggestions !== false, animations: raw.animations === 'light' || raw.animations === 'off' ? raw.animations : 'full' };
  } catch {
    return { ...DEFAULTS };
  }
}

export function applySettings(s: Settings): void {
  const root = document.documentElement;
  root.style.setProperty('--font-scale', String(s.fontScale));
  if (s.reduceMotion) root.style.setProperty('--dur', '0ms');
  else root.style.removeProperty('--dur');
  root.dataset.reduceMotion = s.reduceMotion ? 'true' : 'false';
  root.dataset.queenMessages = s.queenMessages ? 'true' : 'false';
  root.dataset.suggestions = s.suggestions ? 'true' : 'false';
  root.dataset.animations = s.animations;
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable: the setting still applies for this session */
  }
  applySettings(s);
}
