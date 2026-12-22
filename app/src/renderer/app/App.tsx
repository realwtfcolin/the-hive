// Shell layout: toolbar on top; tree (left), Changed strip + stage (centre), preview (right).
import { useCallback, useEffect, useState } from 'react';
import { Changed } from '../panes/Changed';
import { ErrorBoundary } from '../panes/ErrorBoundary';
import { SettingsDialog } from '../panes/Settings';
import { Preview } from '../panes/Preview';
import { SensitiveProvider } from '../panes/Redact';
import { SearchPalette } from '../panes/SearchPalette';
import { Stage } from '../panes/Stage';
import { Toolbar } from '../panes/Toolbar';
import { Tree } from '../panes/Tree';
import { Treemap } from '../panes/Treemap';
import type { HexCell } from '../panes/honeycomb-layout';
import type { Row } from '../panes/tree-model';
import type { AppInfo, ProjectRoot, TreeResult } from './types';

export function App() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [projects, setProjects] = useState<ProjectRoot[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [result, setResult] = useState<TreeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Row | null>(null);
  const [view, setView] = useState<'hex' | 'treemap'>('hex');

  useEffect(() => {
    window.hive.info().then(setInfo).catch(() => setInfo(null));
    window.hive
      .projects()
      .then((list) => {
        setProjects(list);
        // R12: one map of the whole Colin's Dome vault (no project tabs).
        setCurrent((list.find((p) => p.kind === 'vault') ?? list[0])?.id ?? null);
      })
      .catch((e: unknown) => setError(String(e)));
  }, []);

  useEffect(() => {
    if (!current) return;
    let live = true;
    setLoading(true);
    setSelected(null);
    setError(null);
    window.hive
      .listTree(current)
      .then((r) => live && setResult(r))
      .catch((e: unknown) => live && setError(String(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [current]);

  // Reload the tree when files or folders are added, removed or renamed on disk. Selection stays.
  useEffect(() => {
    if (!current) return;
    let live = true;
    const off = window.hive.onTreeChange(() => {
      window.hive
        .listTree(current)
        .then((r) => {
          if (!live) return;
          setError(null);
          setResult((old) => (old && JSON.stringify(old.root) === JSON.stringify(r.root) ? old : r));
        })
        .catch((e: unknown) => live && setError(String(e)));
    });
    return () => {
      live = false;
      off();
    };
  }, [current]);

  const [searching, setSearching] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    const h = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearching((s) => !s);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
  const openRel = useCallback((rel: string) => {
    const name = rel.slice(rel.lastIndexOf('/') + 1);
    setSelected({ key: rel, node: { name, kind: 'file' }, depth: 0, parentKey: null, expanded: false, expandable: false });
  }, []);
  const onSelect = useCallback((r: Row) => setSelected(r), []);
  const onOpenHex = useCallback((c: HexCell) => {
    if (!c.rel) return; // the vault's own centre hex only zooms
    setSelected({ key: c.rel, node: { name: c.name, kind: c.kind === 'spare' ? 'folder' : c.kind }, depth: Math.max(0, c.depth - 1), parentKey: null, expanded: false, expandable: false });
  }, []);
  const project = projects.find((p) => p.id === current) ?? null;

  return (
    <SensitiveProvider>
    <div className="shell">
      <a className="skip-link" href="#main">Skip to main view</a>
      <Toolbar
        version={info?.version ?? ''}
        result={result}
        loading={loading}
        onSettings={() => setSettingsOpen(true)}
      />
      <aside className="side" aria-label="File tree">
        <h2 className="section-label side-label">{project?.label ?? 'Files'}</h2>
        {error && <div className="error" role="alert">Could not read this folder: {error}</div>}
        {result && !error && (
          <ErrorBoundary label="file tree">
            <Tree root={result.root} inMemory={project?.kind === 'memory'} selectedKey={selected?.key ?? null} onSelect={onSelect} />
          </ErrorBoundary>
        )}
        {!result && !error && <div className="tree-skeleton" aria-hidden="true" />}
      </aside>
      <main className="centre" id="main" tabIndex={-1}>
        <Changed projectId={current} />
        <div className="view-toggle" role="group" aria-label="Centre view">
          <button type="button" aria-pressed={view === 'hex'} onClick={() => setView('hex')}>Hexes</button>
          <button type="button" aria-pressed={view === 'treemap'} onClick={() => setView('treemap')}>Treemap</button>
        </div>
        <ErrorBoundary label="main view">
          {view === 'hex' ? <Stage root={result?.root ?? null} projectId={current} selectedRel={selected?.key ?? null} onOpen={onOpenHex} /> : <Treemap projectId={current} />}
        </ErrorBoundary>
      </main>
      <ErrorBoundary label="preview"><Preview row={selected} project={project} /></ErrorBoundary>
      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
      {searching && <SearchPalette projectId={current} onOpen={openRel} onClose={() => setSearching(false)} />}
    </div>
    </SensitiveProvider>
  );
}
