// Broken links, orphan notes and unreadable frontmatter, and a button that asks the Debugger to fix them. Asking adds one line
// to the queue note, after a confirm that shows exactly that line; it starts nothing.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProblemItem } from '../app/types';
import { useOnRefresh } from '../app/refresh';
import { Icon, type IconName } from '../design/icons';
import { play, useDialogSound } from '../sound/sound';

const GROUPS: Array<[ProblemItem['kind'], string, IconName, string]> = [
  ['link', 'Broken links', 'link', 'The note points to a note that does not exist.'],
  ['orphan', 'Orphan notes', 'note', 'No note links to them and they link to none.'],
  ['frontmatter', 'Unreadable frontmatter', 'settings', 'The block at the top of the note has a mistake.'],
];

export function ProblemsView({ projectId, onOpen }: { projectId: string | null; onOpen: (rel: string) => void }) {
  const [data, setData] = useState<{ items: ProblemItem[]; most: number; canQueue: boolean } | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [ask, setAsk] = useState<{ keys: string[]; line: string } | null>(null);
  const [said, setSaid] = useState('');

  const read = useCallback(async () => {
    if (!projectId) return;
    const d = await window.hive.problems(projectId);
    setData(d);
    const open = new Set(d.items.filter((i) => !i.queued && !i.blocked).map((i) => i.key));
    setPicked((old) => new Set([...old].filter((k) => open.has(k))));
  }, [projectId]);
  const load = useCallback(() => read().catch(() => setSaid('The notes could not be read.')), [read]);
  useOnRefresh(read);
  useEffect(() => {
    void load();
    let timer = 0;
    const later = (): void => {
      clearTimeout(timer);
      timer = window.setTimeout(() => void load(), 1_200);
    };
    const offs = [window.hive.onChange(later), window.hive.onTreeChange(later)];
    return () => {
      clearTimeout(timer);
      offs.forEach((off) => off());
    };
  }, [load]);

  const plan = async (keys: string[]): Promise<void> => {
    const r = await window.hive.planFix(projectId!, keys);
    if (r.ok && r.line) return setAsk({ keys, line: r.line });
    setSaid(r.error ?? 'That did not work.');
    play('error');
    void load();
  };
  const queue = async (): Promise<void> => {
    const { keys, line } = ask!;
    setAsk(null);
    const r = await window.hive.queueFix(projectId!, keys, line);
    setSaid(r.ok ? 'Added to the queue for the Debugger. Nothing runs until the queue is run.' : r.error ?? 'That did not work.');
    play(r.ok ? 'success' : 'error');
    if (r.ok) setPicked(new Set());
    void load();
  };
  const toggle = (key: string): void =>
    setPicked((old) => {
      const next = new Set(old);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const items = data?.items ?? [];
  const full = !!data && picked.size >= data.most;
  return (
    <section className="panel-view" aria-label="Problems">
      <header className="panel-head">
        <h2>Problems <span className="muted">{data ? items.length : ''}</span></h2>
        {data?.canQueue && items.length > 0 && (
          <button type="button" className="chip is-active" data-sound="none" disabled={!picked.size} onClick={() => void plan([...picked])}>
            {picked.size ? `Queue one fix for ${picked.size}` : 'Pick problems to queue a fix'}
          </button>
        )}
      </header>
      <p className="panel-said" role="status">{said || (full ? `One task takes up to ${data!.most} problems.` : '')}</p>
      {!data && <p className="muted">Looking through the notes…</p>}
      {data && !items.length && <p className="panel-none">No problems. Every link works.</p>}
      {GROUPS.map(([kind, title, icon, why]) => {
        const mine = items.filter((i) => i.kind === kind);
        if (!mine.length) return null;
        return (
          <section key={kind} className="panel-group" aria-label={title}>
            <h3><Icon name={icon} size={15} /> {title} <span className="muted">{mine.length}</span></h3>
            <p className="muted">{why}</p>
            <ul>
              {mine.map((p) => {
                const name = p.rel.slice(p.rel.lastIndexOf('/') + 1);
                const folder = p.rel.slice(0, Math.max(0, p.rel.lastIndexOf('/')));
                const off = !data!.canQueue || p.queued || p.blocked;
                return (
                  <li key={p.key} className={picked.has(p.key) ? 'is-picked' : ''}>
                    <input type="checkbox" aria-label={`Pick ${title.toLowerCase()}: ${p.rel}${p.target ? `, ${p.target}` : ''}`} checked={picked.has(p.key)} disabled={off || (full && !picked.has(p.key))} onChange={() => toggle(p.key)} />
                    <button type="button" className="panel-open" title={p.rel} onClick={() => onOpen(p.rel)}>
                      <b>{name}</b>
                      <span className="muted">{p.target ? `${p.line ? `Line ${p.line}, ` : ''}to "${p.target}"${folder ? ` · ${folder}` : ''}` : p.rel}</span>
                    </button>
                    {p.queued ? <span className="panel-tag">In the queue</span> : p.blocked ? <span className="panel-tag" title="The file name has characters that cannot be written to the queue safely">Fix by hand</span> : data!.canQueue && (
                      <button type="button" className="chip" data-sound="none" aria-label={`Queue a fix for ${p.rel}`} onClick={() => void plan([p.key])}>Queue fix</button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {ask && <Confirm line={ask.line} onYes={() => void queue()} onNo={() => setAsk(null)} />}
    </section>
  );
}

function Confirm({ line, onYes, onNo }: { line: string; onYes: () => void; onNo: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useDialogSound();
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    box.current?.showModal(); // keeps the keyboard inside, Escape = no
    return () => back?.focus();
  }, []);
  return (
    <dialog ref={box} className="confirm" aria-label="Add a task for the Debugger" onCancel={onNo} onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}>
      <h2>Add this task for the Debugger?</h2>
      <p>This line is added to <b>Claude/notes/Tasks.md</b>. It runs the next time the queue is run, also by Auto run.</p>
      <pre>{line}</pre>
      <div className="confirm-row">
        <button type="button" className="chip" data-sound="none" onClick={onNo}>Cancel</button>
        <button type="button" className="chip is-active" data-sound="none" onClick={onYes}>Add to queue</button>
      </div>
    </dialog>
  );
}
