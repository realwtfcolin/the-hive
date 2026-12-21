// "Changed in the last 24 hours" strip: live events glow then fade; click a chip for its diff.
import { useEffect, useState } from 'react';
import type { ChangeItem } from '../app/types';
import { Icon } from '../design/icons';
import { freshness, labelOf, mergeChange } from './changes-model';
import { DiffView } from './DiffView';

export function Changed({ projectId }: { projectId: string | null }) {
  const [items, setItems] = useState<ChangeItem[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!projectId) return;
    let live = true;
    setItems([]);
    setOpen(null);
    const off = window.hive.onChange((item) => setItems((l) => mergeChange(l, item, Date.now())));
    window.hive
      .startChanges(projectId)
      .then((start) => live && setItems((l) => start.reduce((acc, c) => mergeChange(acc, c, Date.now()), l)))
      .catch(() => undefined);
    return () => {
      live = false;
      off();
    };
  }, [projectId]);

  // Re-evaluate glow and fade every second while something is glowing, otherwise every 30 s.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), items.some((c) => Date.now() - c.time < 9000) ? 1000 : 30_000);
    return () => clearInterval(id);
  }, [items]);

  const sel = items.find((c) => c.path === open) ?? null;
  return (
    <section className="changed" aria-label="Changed in the last 24 hours">
      <h2 className="section-label">
        <Icon name="clock" size={14} /> Changed in the last 24 hours{items.length ? ` (${items.length})` : ''}
      </h2>
      {items.length === 0 ? (
        <div className="changed-empty">Nothing yet. Edits Claude makes will glow here as they happen.</div>
      ) : (
        <ul className="changed-list">
          {items.slice(0, 60).map((c) => {
            const f = freshness(c, now);
            return (
              <li key={c.path}>
                <button
                  type="button"
                  className={`chg chg-${c.kind}${f.glow ? ' glow' : ''}${open === c.path ? ' open' : ''}`}
                  style={{ opacity: f.opacity }}
                  title={`${c.path} · ${labelOf(c)}`}
                  aria-pressed={open === c.path}
                  onClick={() => setOpen(open === c.path ? null : c.path)}
                >
                  <span className="chg-kind">{c.kind === 'created' ? '+' : c.kind === 'deleted' ? '−' : c.kind === 'renamed' ? '→' : '~'}</span>
                  <span className="chg-name">{c.path.split('/').pop()}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {sel && <DiffView item={sel} />}
    </section>
  );
}
