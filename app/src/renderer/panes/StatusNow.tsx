// "Status now", above the preview: a card for every working bee. A click moves the map to its file.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../design/icons';
import { putBee } from '../honey/bee-art';
import type { BeeKind } from '../honey/bee-kinds';
import { lookForRel } from '../honey/looks';
import { reducedMotion } from '../honey/painter';
import { byWork, midCut, statusRows, type StatusRow, type WorkingBee } from './status-list';

const PIC = 40;
const FADE_MS = 180; // --dur

function BeePicture({ kind }: { kind: BeeKind }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dpr = window.devicePixelRatio || 1;
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, PIC, PIC);
    putBee(g, PIC / 2, PIC / 2, kind === 'queen' ? 16.6 : 18, 0, -1, dpr, { kind }); // her longer body in the same 40 px
  }, [kind, dpr]);
  return <canvas ref={ref} width={PIC * dpr} height={PIC * dpr} aria-hidden="true" />;
}

/** The rows, plus those that just ended for as long as they fade out. */
function useFading(rows: StatusRow[]): Array<StatusRow & { gone: boolean }> {
  const [ended, setEnded] = useState<StatusRow[]>([]);
  const before = useRef(rows);
  const timers = useRef(new Set<number>());
  useLayoutEffect(() => {
    const left = before.current.filter((p) => !rows.some((r) => r.id === p.id));
    before.current = rows;
    if (!left.length || reducedMotion()) return;
    setEnded((e) => [...e.filter((p) => !left.includes(p)), ...left]);
    const t = window.setTimeout(() => {
      timers.current.delete(t);
      setEnded((e) => e.filter((p) => !left.includes(p)));
    }, FADE_MS);
    timers.current.add(t);
  }, [rows]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  const back = ended.filter((p) => !rows.some((r) => r.id === p.id));
  return [...rows.map((r) => ({ ...r, gone: false })), ...back.map((r) => ({ ...r, gone: true }))].sort(byWork);
}

function Card({ row, onGo }: { row: StatusRow & { gone: boolean }; onGo: (rel: string) => void }) {
  const [head, tail] = midCut(row.file);
  const none = !row.rel;
  return (
    <li className={row.gone ? 'is-gone' : undefined}>
      <button type="button" className="status-card" data-sound="open" aria-disabled={none || undefined} title={row.rel ?? 'No file on the map'} onClick={() => row.rel && !row.gone && onGo(row.rel)}>
        <BeePicture kind={row.kind} />
        <span className="status-text">
          <span className="status-line"><b>{row.title}</b> <span className="status-time">{row.time}</span></span>
          <span className={`status-file${none ? ' is-none' : ''}`}><span>{head}</span>{tail && <span>{tail}</span>}</span>
          <span className="status-line status-what">
            <i style={{ background: lookForRel(row.rel ?? '').shallow }} />
            <span className="status-project">{row.project}</span> · {row.wrote && <Icon name="pencil" size={12} strokeWidth={2} />}<span>{row.now}</span>
          </span>
        </span>
      </button>
    </li>
  );
}

export function StatusNow({ bees, onGo, top }: { bees: WorkingBee[]; onGo: (rel: string) => void; top?: ReactNode }) {
  const [tick, setTick] = useState(0);
  const any = bees.length > 0;
  useEffect(() => {
    if (!any) return;
    const t = window.setInterval(() => setTick((n) => n + 1), 5_000); // the time at work
    return () => clearInterval(t);
  }, [any]);
  const rows = useMemo(() => statusRows(bees, Date.now()), [bees, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useFading(rows);
  return (
    <section className="status-now" aria-label="Status now">
      <h2 className="section-label">Status now {any && <span title={`${rows.length} working`}>{rows.length}</span>}</h2>
      <div className="status-scroll">
        {top}
        {shown.length ? (
          <ul>{shown.map((r) => <Card key={r.id} row={r} onGo={onGo} />)}</ul>
        ) : (
          <p className="status-empty"><BeePicture kind="queen" /> The queen is waiting for the next task.</p>
        )}
      </div>
    </section>
  );
}
