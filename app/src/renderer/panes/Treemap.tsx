// Size-weighted, hex-styled treemap of the top folders / files. Rect areas are proportional to size.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FileInfo } from '../app/types';
import { groupByTopFolder, hexRectPath, layoutTreemap } from './treemap-layout';

const SPECTRUM = ['var(--amber)', 'var(--cyan)', 'var(--violet)', 'var(--magenta)', 'var(--lime)', 'var(--sky)', 'var(--coral)', 'var(--mint)'];
const fmt = (n: number): string => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} B`);

export function Treemap({ projectId }: { projectId: string | null }) {
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [box, setBox] = useState({ w: 600, h: 400 });
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!projectId) return;
    let live = true;
    window.hive.fileSizes(projectId).then((f) => live && setFiles(f)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [projectId]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: Math.max(100, el.clientWidth), h: Math.max(100, el.clientHeight) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rects = useMemo(() => layoutTreemap(groupByTopFolder(files), box.w, box.h), [files, box]);
  return (
    <section className="stage treemap" aria-label="Treemap by size" ref={ref}>
      {rects.length === 0 ? (
        <p className="stage-note">No files to size.</p>
      ) : (
        <svg width={box.w} height={box.h} role="img" aria-label="Folders sized by total bytes">
          {rects.map((r, i) => (
            <g key={r.key} style={{ color: SPECTRUM[i % SPECTRUM.length] }}>
              <title>{`${r.key} · ${fmt(r.size)}`}</title>
              <path d={hexRectPath(r, 2)} fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.2} />
              {r.w > 60 && r.h > 24 && (
                <text x={r.x + r.w / 2} y={r.y + r.h / 2 + 3} textAnchor="middle" className="cell-label">
                  {r.key.length > r.w / 7 ? `${r.key.slice(0, Math.max(3, Math.floor(r.w / 7) - 1))}…` : r.key}
                </text>
              )}
            </g>
          ))}
        </svg>
      )}
    </section>
  );
}
