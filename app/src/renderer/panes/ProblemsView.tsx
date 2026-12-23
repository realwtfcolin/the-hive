// Broken links, orphan notes and unreadable frontmatter, and a button that asks the Debugger to fix them. Asking adds a
// line per ten problems to the queue note, after a confirm that shows exactly those lines; it starts nothing.
import { useCallback, useEffect, useState } from 'react';
import type { ProblemItem } from '../app/types';
import { useOnRefresh } from '../app/refresh';
import { Icon, type IconName } from '../design/icons';
import { play } from '../sound/sound';
import { ConfirmTasks } from './ConfirmTasks';

const GROUPS: Array<[ProblemItem['kind'], string, IconName, string]> = [
  ['link', 'Broken links', 'link', 'The note points to a note that does not exist.'],
  ['orphan', 'Orphan notes', 'note', 'No note links to them and they link to none.'],
  ['frontmatter', 'Unreadable frontmatter', 'settings', 'The block at the top of the note has a mistake.'],
];

export function ProblemsView({ projectId, onOpen }: { projectId: string | null; onOpen: (rel: string) => void }) {
  const [data, setData] = useState<{ items: ProblemItem[]; most: number; canQueue: boolean } | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [ask, setAsk] = useState<{ keys: string[]; lines: string[] } | null>(null);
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
    if (r.ok && r.lines) return setAsk({ keys, lines: r.lines });
    setSaid(r.error ?? 'That did not work.');
    play('error');
    void load();
  };
  const queue = async (): Promise<void> => {
    const { keys, lines } = ask!;
    setAsk(null);
    const r = await window.hive.queueFix(projectId!, keys, lines);
    setSaid(r.ok ? `Added ${lines.length === 1 ? 'one task' : `${lines.length} tasks`} to the queue for the Debugger. Nothing runs until the queue is run.` : r.error ?? 'That did not work.');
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
  const free = items.filter((i) => data!.canQueue && !i.queued && !i.blocked);
  const setAll = (list: ProblemItem[], on: boolean): void =>
    setPicked((old) => {
      const next = new Set(old);
      for (const i of list) on ? next.add(i.key) : next.delete(i.key);
      return next;
    });
  const tasks = data ? Math.ceil(picked.size / data.most) : 0;
  const chosen = items.filter((i) => picked.has(i.key)).map((i) => i.key); // in the order of the list
  return (
    <section className="panel-view" aria-label="Problems">
      <header className="panel-head">
        <h2>Problems <span className="muted">{data ? items.length : ''}</span></h2>
      </header>
      <p className="panel-said" role="status">{said}</p>
      {!data && <p className="muted">Looking through the notes…</p>}
      {data && !items.length && <p className="panel-none">No problems. Every link works.</p>}
      {GROUPS.map(([kind, title, icon, why]) => {
        const mine = items.filter((i) => i.kind === kind);
        if (!mine.length) return null;
        const open = mine.filter((i) => free.includes(i));
        const on = open.filter((i) => picked.has(i.key)).length;
        return (
          <section key={kind} className="panel-group" aria-label={title}>
            <div className="panel-group-head">
              <h3><Icon name={icon} size={15} /> {title} <span className="muted">{mine.length}</span></h3>
              {open.length > 0 && (
                <label>
                  <input type="checkbox" aria-label={`Select all: ${title.toLowerCase()}`} checked={on === open.length} ref={(el) => void (el && (el.indeterminate = on > 0 && on < open.length))} onChange={() => setAll(open, on < open.length)} />
                  Select all
                </label>
              )}
            </div>
            <p className="muted">{why}</p>
            <ul>
              {mine.map((p) => {
                const name = p.rel.slice(p.rel.lastIndexOf('/') + 1);
                const folder = p.rel.slice(0, Math.max(0, p.rel.lastIndexOf('/')));
                const off = !data!.canQueue || p.queued || p.blocked;
                return (
                  <li key={p.key} className={picked.has(p.key) ? 'is-picked' : ''}>
                    <input type="checkbox" aria-label={`Pick ${title.toLowerCase()}: ${p.rel}${p.target ? `, ${p.target}` : ''}`} checked={picked.has(p.key)} disabled={off} onChange={() => toggle(p.key)} />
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
      {free.length > 0 && (
        <footer className="pick-bar">
          <span>{picked.size ? <><b>{picked.size}</b> selected, {tasks === 1 ? 'one Debugger task' : `${tasks} Debugger tasks`}</> : 'Nothing selected'}</span>
          <button type="button" className="chip" onClick={() => (picked.size ? setPicked(new Set()) : setAll(free, true))}>{picked.size ? 'Clear' : `Select all ${free.length}`}</button>
          <button type="button" className="chip is-active" data-sound="none" disabled={!picked.size} onClick={() => void plan(chosen)}>{picked.size ? `Queue fixes for ${picked.size}` : 'Queue fixes'}</button>
        </footer>
      )}
      {ask && <ConfirmTasks lines={ask.lines} problems={ask.keys.length} onYes={() => void queue()} onNo={() => setAsk(null)} />}
    </section>
  );
}
