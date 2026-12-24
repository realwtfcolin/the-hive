// V1.8.3: the three dividers. While one is dragged only CSS variables change (no React render, and the map is stretched,
// not redrawn); the size is remembered when it is let go. Arrow keys move it, Shift in bigger steps, double click resets.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { LIMITS, limit, loadSizes, saveSizes, type SizeKey, type Sizes } from './layout-sizes';

const VARS: Record<SizeKey, string> = { side: '--side-w', right: '--right-w', status: '--status-h' };
const LABELS: Record<SizeKey, string> = { side: 'Width of the left pane', right: 'Width of the right pane', status: 'Height of Status now' };
const PANE: Record<SizeKey, string> = { side: '.side', right: '.right', status: '.status-now' };
const css = (key: SizeKey, v: number): string => (key === 'status' ? `${(v * 100).toFixed(2)}%` : `${v}px`);

const done = (): void => {
  delete document.documentElement.dataset.resizing;
  window.dispatchEvent(new Event('hive:resized'));
};

export function useLayoutSizes(shell: RefObject<HTMLDivElement | null>) {
  const [sizes, setSizes] = useState<Sizes>(loadSizes);
  const now = useRef(sizes);
  now.current = sizes;

  /** Puts the sizes on the shell, kept inside what this window has room for. */
  const apply = useCallback(
    (s: Sizes) => {
      const el = shell.current;
      if (!el) return;
      const width = window.innerWidth;
      const side = s.side === null ? null : limit('side', s.side, width, s.right ?? LIMITS.right[0]);
      const right = s.right === null ? null : limit('right', s.right, width, side ?? LIMITS.side[0]);
      for (const [key, v] of [['side', side], ['right', right], ['status', s.status]] as const) {
        if (v === null) el.style.removeProperty(VARS[key]);
        else el.style.setProperty(VARS[key], css(key, v));
      }
      el.toggleAttribute('data-split', s.status !== null); // an attribute: React rewrites className
    },
    [shell],
  );
  useEffect(() => {
    apply(sizes);
    const again = (): void => apply(now.current);
    window.addEventListener('resize', again);
    return () => window.removeEventListener('resize', again);
  }, [sizes, apply]);

  const commit = useCallback((next: Sizes) => {
    saveSizes(next);
    now.current = next;
    setSizes(next);
  }, []);
  return { sizes, now, apply, commit };
}

export function Divider({ which, shell, layout }: { which: SizeKey; shell: RefObject<HTMLDivElement | null>; layout: ReturnType<typeof useLayoutSizes> }) {
  const drag = useRef<{ from: number; size: number; last: number | null } | null>(null);
  const flat = which === 'status';
  const size = (): number => {
    const el = shell.current!;
    const pane = el.querySelector<HTMLElement>(PANE[which])!;
    return flat ? pane.offsetHeight / Math.max(1, el.querySelector<HTMLElement>('.right')!.offsetHeight) : pane.offsetWidth;
  };
  const fit = (want: number): number => {
    const other = which === 'side' ? '.right' : '.side';
    return limit(which, want, window.innerWidth, flat ? 0 : shell.current!.querySelector<HTMLElement>(other)!.offsetWidth);
  };
  const set = (v: number | null): void => {
    const next = { ...layout.now.current, [which]: v };
    layout.apply(next);
    layout.commit(next);
  };
  const end = (): void => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (d.last !== null) layout.commit({ ...layout.now.current, [which]: d.last });
    done();
  };
  useEffect(() => end, []); // eslint-disable-line react-hooks/exhaustive-deps
  const value = layout.sizes[which];
  // A focusable separator must always tell its value: at the usual size it is measured once the panes are there.
  const [usual, setUsual] = useState(LIMITS[which][0]);
  useEffect(() => {
    if (value === null && shell.current) setUsual(size());
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = flat ? Math.round((value ?? usual) * 100) : Math.round(value ?? usual);
  return (
    <div
      className={`split split-${which}`}
      role="separator"
      tabIndex={0}
      aria-label={LABELS[which]}
      aria-orientation={flat ? 'horizontal' : 'vertical'}
      aria-valuemin={flat ? LIMITS[which][0] * 100 : LIMITS[which][0]}
      aria-valuemax={flat ? LIMITS[which][1] * 100 : LIMITS[which][1]}
      aria-valuenow={shown}
      title="Drag to resize; double click for the usual size"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { from: flat ? e.clientY : e.clientX, size: size(), last: null };
        document.documentElement.dataset.resizing = which;
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const moved = (flat ? e.clientY : e.clientX) - d.from;
        const column = flat ? shell.current!.querySelector<HTMLElement>('.right')!.offsetHeight : 1;
        d.last = fit(d.size + (which === 'right' ? -moved : moved) / column);
        layout.apply({ ...layout.now.current, [which]: d.last });
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onDoubleClick={() => set(null)}
      onKeyDown={(e) => {
        const [less, more] = flat ? ['ArrowUp', 'ArrowDown'] : which === 'side' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
        const step = (flat ? 0.03 : 12) * (e.shiftKey ? 4 : 1);
        if (e.key === less || e.key === more) set(fit(size() + (e.key === more ? step : -step)));
        else if (e.key === 'Home' || e.key === 'End') set(fit(LIMITS[which][e.key === 'Home' ? 0 : 1]));
        else if (e.key === 'Enter') set(null);
        else return;
        e.preventDefault();
        window.dispatchEvent(new Event('hive:resized'));
      }}
    />
  );
}
