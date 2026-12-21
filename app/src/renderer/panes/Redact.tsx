// Shared state and the <Redact> component. Hidden secrets are replaced by a mask in the DOM text (not only blurred by CSS).
// Per-file choices persist in localStorage; "reveal all" lasts for the session only.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { isSensitivePath, mask, segments } from './sensitive';

/** 'blur' = hide the whole file; 'show' = trust this file (detector off); absent = automatic. */
export type FileMode = 'blur' | 'show';
const KEY = 'hive.sensitive.v1';

function load(): Record<string, FileMode> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, FileMode>;
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

interface Ctx {
  revealAll: boolean;
  setRevealAll: (v: boolean) => void;
  modeOf: (fileKey: string) => FileMode | undefined;
  setMode: (fileKey: string, m: FileMode | undefined) => void;
}
const C = createContext<Ctx>({ revealAll: false, setRevealAll: () => {}, modeOf: () => undefined, setMode: () => {} });
export const useSensitive = (): Ctx => useContext(C);

export function SensitiveProvider({ children }: { children: ReactNode }) {
  const [revealAll, setRevealAll] = useState(false);
  const [modes, setModes] = useState<Record<string, FileMode>>(load);
  const setMode = useCallback((k: string, m: FileMode | undefined) => {
    setModes((prev) => {
      const next = { ...prev };
      if (m) next[k] = m;
      else delete next[k];
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable: the choice lasts for this session */
      }
      return next;
    });
  }, []);
  const value = useMemo<Ctx>(() => ({ revealAll, setRevealAll, modeOf: (k) => modes[k], setMode }), [revealAll, modes, setMode]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

/** Effective state for a file: should its text be fully hidden, detector-only, or shown as is. */
export function useFileState(fileKey: string): { all: boolean; detect: boolean } {
  const { revealAll, modeOf } = useSensitive();
  if (revealAll) return { all: false, detect: false };
  const m = modeOf(fileKey);
  if (m === 'blur') return { all: true, detect: true };
  if (m === 'show') return { all: false, detect: false };
  return { all: isSensitivePath(fileKey), detect: true };
}

/** Text that hides any secret in it. Use for every surface that shows note text (preview, graph labels, search, diffs, snapshots). */
export function Redact({ text, fileKey }: { text: string; fileKey: string }) {
  const { all, detect } = useFileState(fileKey);
  if (!detect) return <>{text}</>;
  return (
    <>
      {segments(text, all).map((s, i) =>
        s.secret ? (
          <span key={i} className="sens" data-sensitive="hidden" title="Hidden: possible secret">{mask(s.text)}</span>
        ) : (
          s.text
        ),
      )}
    </>
  );
}
