// V1.8.3: the small marker on the queen. The painter moves it in the same frame as her; a click goes to the sidebar card.
import { useEffect, useRef } from 'react';
import type { Painter } from '../honey/painter';
import { NEEDS_YOU, useMark } from './suggest-bridge';

export function QueenMark({ painter }: { painter: () => Painter | null }) {
  const { waiting, live } = useMark();
  const ref = useRef<HTMLButtonElement>(null);
  const over = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const p = painter();
    if (!p || !live) return;
    p.marker = ref.current;
    p.markerOver = over.current;
    p.repaint();
    return () => void (p.marker = p.markerOver = null);
  }, [live, painter]);
  if (!live) return null;
  return (
    <>
      <button ref={ref} type="button" className="queen-mark" aria-label={`The queen's suggestions: ${waiting} waiting`} onClick={() => window.dispatchEvent(new Event(NEEDS_YOU))}>
        {waiting || '✓'}
      </button>
      <canvas ref={over} className="queen-over" aria-hidden="true" />
    </>
  );
}
