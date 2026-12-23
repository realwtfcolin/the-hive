// V1.7.0: the queen's suggestion, a larger bubble beside her that stays until it is handled. While bees work, or when there
// is no room clear of the labels, it folds to a small marker on her. All of them are in a list, reachable by keyboard.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Painter } from '../honey/painter';
import { useOnRefresh } from '../app/refresh';
import { play } from '../sound/sound';
import { ConfirmTasks } from './ConfirmTasks';
import { choose, dismiss, later, loadAnswers, saveAnswers, type Answers, type SuggestItem } from './suggest-state';

const AGAIN_MS = 60_000; // at most this often after changes
const PIN_MS = 120;

interface Props {
  projectId: string | null;
  painter: () => Painter | null;
  onShow: (rel: string) => void;
}

export function QueenSuggests({ projectId, painter, onShow }: Props) {
  const [items, setItems] = useState<SuggestItem[]>([]);
  const [canQueue, setCanQueue] = useState(false);
  const [answers, setAnswers] = useState(loadAnswers);
  const [ask, setAsk] = useState<{ item: SuggestItem; lines: string[] } | null>(null);
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(() => document.documentElement.dataset.suggestions !== 'false');
  const [folded, setFolded] = useState(true);
  const [said, setSaid] = useState('');
  const card = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDialogElement>(null);
  const read = useRef(0);

  const load = useCallback(async () => {
    if (!projectId) return;
    read.current = Date.now();
    try {
      const d = await window.hive.suggestions(projectId);
      setItems(d.items);
      setCanQueue(d.canQueue);
    } catch {
      setItems([]); // not the vault, or unreadable right now
    }
  }, [projectId]);
  useOnRefresh(load);
  useEffect(() => {
    void load();
    let timer = 0;
    const soon = (): void => {
      timer ||= window.setTimeout(() => ((timer = 0), void load()), Math.max(2_000, read.current + AGAIN_MS - Date.now()));
    };
    const offs = [window.hive.onChange(soon), window.hive.onTreeChange(soon)];
    return () => {
      clearTimeout(timer);
      offs.forEach((off) => off());
    };
  }, [load]);
  useEffect(() => {
    const look = new MutationObserver(() => setOn(document.documentElement.dataset.suggestions !== 'false'));
    look.observe(document.documentElement, { attributeFilter: ['data-suggestions'] });
    return () => look.disconnect();
  }, []);

  const { waiting, queued } = choose(items, answers, Date.now());
  const first = waiting[0];
  const live = on && waiting.length + queued.length > 0;

  // Keep the bubble and the marker by her.
  useEffect(() => {
    if (!live) return;
    const pin = (): void => {
      const p = painter();
      if (!p) return;
      const el = card.current;
      const at = p.perch(el?.offsetWidth ?? 0, el?.offsetHeight ?? 0);
      const fold = !el || at.busy || !at.spot;
      setFolded(fold);
      p.covered = fold ? null : [at.spot![0], at.spot![1], el.offsetWidth, el.offsetHeight];
      if (el && at.spot) el.style.transform = `translate(${Math.round(at.spot[0])}px, ${Math.round(at.spot[1])}px)`;
      // She is off screen: the marker waits low on the left.
      const [x, y] = at.queen ?? [24, p.h - 96];
      if (mark.current) mark.current.style.transform = `translate(${Math.round(x + (at.queen ? 12 : 0))}px, ${Math.round(y - (at.queen ? 34 : 0))}px)`;
    };
    pin();
    const timer = window.setInterval(pin, PIN_MS);
    return () => {
      clearInterval(timer);
      const p = painter();
      if (p) p.covered = null;
    };
  }, [live, painter, first?.key]);

  useEffect(() => {
    if (open && !ask) list.current?.showModal();
  }, [open, ask]);

  const answer = (next: Answers): void => {
    setAnswers(next);
    saveAnswers(next);
  };
  const send = async (item: SuggestItem): Promise<void> => {
    const r = await window.hive.planSuggestion(projectId!, item.key);
    if (r.ok && r.lines) return setAsk({ item, lines: r.lines });
    setSaid(r.error ?? 'That did not work.');
    play('error');
    void load();
  };
  const confirm = async (): Promise<void> => {
    const { item, lines } = ask!;
    setAsk(null);
    const r = await window.hive.queueSuggestion(projectId!, item.key, lines);
    setSaid(r.ok ? `Added to the queue for the ${item.role}. Nothing runs until the queue is run.` : r.error ?? 'That did not work.');
    play(r.ok ? 'success' : 'error');
    if (r.ok) setItems((all) => all.map((i) => (i.key === item.key ? { ...i, queued: true } : i)));
    void load();
  };
  const buttons = (item: SuggestItem) => (
    <div className="says-row">
      {item.queued ? <span className="panel-tag">Queued</span> : canQueue && <button type="button" className="chip is-active" data-sound="none" onClick={() => void send(item)}>Send to dashboard</button>}
      {!item.rel.startsWith('~') && <button type="button" className="chip" onClick={() => (setOpen(false), onShow(item.rel))}>Show me</button>}
      <button type="button" className="chip" onClick={() => answer(later(answers, item.key, Date.now()))}>Later</button>
      <button type="button" className="chip" onClick={() => answer(dismiss(answers, item.key))}>Dismiss</button>
    </div>
  );

  if (!live) return null;
  return (
    <>
      <div ref={card} className={`queen-says${folded || !first ? ' is-folded' : ''}`} role="group" aria-label="The queen suggests">
        {first && (
          <>
            <p><b>{first.noticed.replace(/`/g, '')}</b> {first.why}</p>
            {buttons(first)}
            <button type="button" className="says-all" onClick={() => setOpen(true)}>All suggestions ({waiting.length})</button>
          </>
        )}
      </div>
      <button ref={mark} type="button" className={`queen-mark${folded || !first ? '' : ' is-folded'}`} aria-label={`The queen's suggestions: ${waiting.length} waiting`} onClick={() => setOpen(true)}>
        {waiting.length || '✓'}
      </button>
      <p className="says-said" role="status">{said}</p>
      {open && !ask && (
        <dialog ref={list} className="confirm says-list" aria-label="The queen's suggestions" onCancel={() => setOpen(false)} onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}>
          <h2>The queen&apos;s suggestions</h2>
          {!waiting.length && <p>Nothing is waiting.</p>}
          <ul>
            {[...waiting, ...queued].map((i) => (
              <li key={i.key}>
                <p><b>{i.noticed.replace(/`/g, '')}</b> {i.why}</p>
                {buttons(i)}
              </li>
            ))}
          </ul>
          <div className="confirm-row">
            <button type="button" className="chip" onClick={() => setOpen(false)}>Close</button>
          </div>
        </dialog>
      )}
      {ask && <ConfirmTasks lines={ask.lines} problems={1} role={ask.item.role} onYes={() => void confirm()} onNo={() => setAsk(null)} />}
    </>
  );
}
