// Ctrl+K search: full-text results with filters and sort, plus a duplicates tab with side-by-side compare.
// Every piece of note text (snippets, compare panes) goes through <Redact>.
import { useEffect, useRef, useState } from 'react';
import type { DuplicatePair, SearchFilters, SearchHit } from '../app/types';
import { useDialogSound } from '../sound/sound';
import { Redact } from './Redact';

interface Props {
  projectId: string | null;
  onOpen: (rel: string) => void;
  onClose: () => void;
}

const DAY = 24 * 60 * 60 * 1000;
const TYPES = ['', 'user', 'feedback', 'project', 'reference', 'md', 'json'];

export function SearchPalette({ projectId, onOpen, onClose }: Props) {
  const [tab, setTab] = useState<'search' | 'dupes'>('search');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [recent, setRecent] = useState(false);
  const [orphans, setOrphans] = useState(false);
  const [sens, setSens] = useState(false);
  const [sort, setSort] = useState('relevance');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [status, setStatus] = useState('Indexing…');
  const [pairs, setPairs] = useState<DuplicatePair[] | null>(null);
  const [compare, setCompare] = useState<{ a: string; b: string; ta: string; tb: string } | null>(null);
  const [ready, setReady] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useDialogSound();

  useEffect(() => {
    input.current?.focus();
    if (!projectId) return;
    let live = true;
    window.hive.buildSearch(projectId).then((r) => {
      if (!live) return;
      setReady(true);
      setStatus(`${r.files.toLocaleString()} files indexed · ${r.orphans} orphan notes`);
    }).catch((e: unknown) => live && setStatus(`Index failed: ${String(e)}`));
    return () => { live = false; };
  }, [projectId]);

  useEffect(() => {
    if (!projectId || !ready) return;
    const filters: SearchFilters = {
      ...(type ? { type } : {}),
      ...(recent ? { changedWithinMs: DAY } : {}),
      ...(orphans ? { orphansOnly: true } : {}),
      ...(sens ? { sensitiveOnly: true } : {}),
    };
    let live = true;
    window.hive.search(projectId, q, filters, sort).then((r) => live && setHits(r)).catch(() => live && setHits([]));
    return () => { live = false; };
  }, [projectId, ready, q, type, recent, orphans, sens, sort]);

  useEffect(() => {
    if (tab !== 'dupes' || !projectId || !ready || pairs) return;
    window.hive.duplicates(projectId).then(setPairs).catch(() => setPairs([]));
  }, [tab, projectId, ready, pairs]);

  const open = (rel: string): void => { onOpen(rel); onClose(); };

  const showCompare = async (p: DuplicatePair): Promise<void> => {
    if (!projectId) return;
    const [x, y] = await Promise.all([window.hive.readPreview(projectId, p.a), window.hive.readPreview(projectId, p.b)]);
    setCompare({ a: p.a, b: p.b, ta: x.raw, tb: y.raw });
  };

  return (
    <div className="palette-back" onMouseDown={onClose}>
      <div className="palette" role="dialog" aria-label="Search" onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <div className="palette-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'search'} onClick={() => setTab('search')}>Search</button>
          <button type="button" role="tab" aria-selected={tab === 'dupes'} onClick={() => setTab('dupes')}>Duplicates</button>
          <span className="muted palette-status">{status}</span>
        </div>

        {tab === 'search' && (
          <>
            <input ref={input} className="palette-input" value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="Search names and text…" aria-label="Search query" />
            <div className="palette-filters">
              <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type filter">
                {TYPES.map((t) => <option key={t} value={t}>{t || 'any type'}</option>)}
              </select>
              <button type="button" className={`chip${recent ? ' is-active' : ''}`} aria-pressed={recent} onClick={() => setRecent(!recent)}>Changed 24h</button>
              <button type="button" className={`chip${orphans ? ' is-active' : ''}`} aria-pressed={orphans} onClick={() => setOrphans(!orphans)}>Orphans</button>
              <button type="button" className={`chip${sens ? ' is-active' : ''}`} aria-pressed={sens} onClick={() => setSens(!sens)}>Sensitive</button>
              <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
                <option value="relevance">relevance</option><option value="name">name</option>
                <option value="modified">modified</option><option value="size">size</option>
              </select>
            </div>
            <ul className="palette-list">
              {hits.map((h) => (
                <li key={h.rel}>
                  <button type="button" onClick={() => open(h.rel)}>
                    <b><Redact text={h.rel} fileKey={h.rel} /></b>
                    {h.snippet && <span className="muted"><Redact text={h.snippet} fileKey={h.rel} /></span>}
                  </button>
                </li>
              ))}
              {ready && hits.length === 0 && <li className="muted palette-empty">No matches</li>}
            </ul>
          </>
        )}

        {tab === 'dupes' && !compare && (
          <ul className="palette-list">
            {!pairs && <li className="muted palette-empty">Looking for duplicates…</li>}
            {pairs?.length === 0 && <li className="muted palette-empty">No duplicates found</li>}
            {pairs?.map((p) => (
              <li key={p.a + p.b}>
                <button type="button" onClick={() => void showCompare(p)}>
                  <b>{p.a}</b><span className="muted">{p.b} · {p.kind === 'exact' ? 'identical' : `${Math.round(p.similarity * 100)}% similar`}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {tab === 'dupes' && compare && (
          <div className="compare">
            <button type="button" className="chip" onClick={() => setCompare(null)}>Back</button>
            {[{ rel: compare.a, t: compare.ta }, { rel: compare.b, t: compare.tb }].map((s) => (
              <section key={s.rel}>
                <h3 className="section-label">{s.rel}</h3>
                <pre><Redact text={s.t} fileKey={s.rel} /></pre>
                <button type="button" className="chip" onClick={() => open(s.rel)}>Open</button>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
