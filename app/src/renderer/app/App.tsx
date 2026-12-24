// Shell layout: toolbar on top; tree and legend (left), map as hexes or heat map, context cost or problems (centre), status now and preview (right).
import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from '../panes/ErrorBoundary';
import { SettingsDialog } from '../panes/Settings';
import { CostPreview } from '../panes/CostPreview';
import { CostView } from '../panes/CostView';
import { Preview } from '../panes/Preview';
import { ProblemsView } from '../panes/ProblemsView';
import { SensitiveProvider } from '../panes/Redact';
import { SearchPalette } from '../panes/SearchPalette';
import { Stage } from '../panes/Stage';
import { StatusNow } from '../panes/StatusNow';
import { QueenSuggests } from '../panes/QueenSuggests';
import { Divider, useLayoutSizes } from './Dividers';
import type { WorkingBee } from '../panes/status-list';
import { Toolbar } from '../panes/Toolbar';
import { DeleteButton, TrashConfirm } from '../panes/TrashDelete';
import { Tree } from '../panes/Tree';
import type { HexCell } from '../panes/honeycomb-layout';
import type { Row } from '../panes/tree-model';
import { useOnRefresh } from './refresh';
import type { AppInfo, CostItem, ProjectRoot, TreeResult } from './types';

type View = 'hex' | 'heat' | 'cost' | 'problems';
const VIEWS: Array<[View, string]> = [['hex', 'Hexes'], ['heat', 'Heat map'], ['cost', 'Usage'], ['problems', 'Problems']];

export function App() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [projects, setProjects] = useState<ProjectRoot[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [result, setResult] = useState<TreeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Row | null>(null);
  const [view, setView] = useState<View>('hex');
  const [cost, setCost] = useState<CostItem | null>(null);
  const [bees, setBees] = useState<WorkingBee[]>([]);
  const [seek, setSeek] = useState<{ rel: string; open?: boolean } | null>(null);
  const shell = useRef<HTMLDivElement>(null);
  const layout = useLayoutSizes(shell);
  const panel = view === 'cost' || view === 'problems'; // these lie over the map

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

  // Starts the folder watcher: tree reload, the dashboard's "last change" time and memory health all depend on it.
  useEffect(() => {
    if (current) window.hive.startChanges(current).catch(() => undefined);
  }, [current]);

  // Reload the tree when files or folders are added, removed or renamed on disk. Selection stays.
  useEffect(() => {
    if (!current) return;
    let live = true;
    let busy = false;
    let again = false; // changes that come in while the tree is being read are read once more afterwards
    const reload = (): void => {
      if (busy) return void (again = true);
      busy = true;
      window.hive
        .listTree(current)
        .then((r) => {
          if (!live) return;
          setError(null);
          setResult((old) => (old && JSON.stringify(old.root) === JSON.stringify(r.root) ? old : r));
        })
        .catch((e: unknown) => live && setError(String(e)))
        .finally(() => {
          busy = false;
          if (live && again) (again = false), reload();
        });
    };
    const off = window.hive.onTreeChange(reload);
    return () => {
      live = false;
      off();
    };
  }, [current]);

  // Refresh: the same reading once more. Without a vault yet (it could not be found at the start), look for it again.
  const now = useRef(current);
  now.current = current;
  useOnRefresh(async () => {
    if (!current) {
      const list = await window.hive.projects();
      setProjects(list);
      setError(null);
      return setCurrent((list.find((p) => p.kind === 'vault') ?? list[0])?.id ?? null);
    }
    const r = await window.hive.listTree(current);
    if (now.current !== current) return;
    setError(null);
    setResult((old) => (old && JSON.stringify(old.root) === JSON.stringify(r.root) ? old : r));
  });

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
  const onSelect = useCallback((r: Row) => {
    setCost(null);
    setSelected(r);
  }, []);
  const onOpenHex = useCallback((c: HexCell) => {
    if (!c.rel) return; // the vault's own centre hex only zooms
    setSelected({ key: c.rel, node: { name: c.name, kind: c.kind }, depth: Math.max(0, c.depth - 1), parentKey: null, expanded: false, expandable: false });
  }, []);
  const onSeek = useCallback((rel: string) => {
    setView((v) => (v === 'heat' ? v : 'hex')); // the map may lie under another view
    setSeek({ rel });
  }, []);
  /** "Show me" of a suggestion: go to it and select it. */
  const onShow = useCallback((rel: string) => {
    setView((v) => (v === 'heat' ? v : 'hex'));
    setSeek({ rel, open: true });
  }, []);
  // For the ui-smoke: open a file in the preview by its path.
  useEffect(() => {
    window.__hiveOpen = openRel;
    return () => void delete window.__hiveOpen;
  }, [openRel]);
  const project = projects.find((p) => p.id === current) ?? null;
  const onDeleted = useCallback((rels: string[]) => {
    setSelected((s) => (s && rels.some((r) => s.key === r || s.key.startsWith(`${r}/`)) ? null : s));
  }, []);

  return (
    <SensitiveProvider>
    <div ref={shell} className={`shell${panel ? ' is-panel' : ''}${view === 'heat' ? ' is-heat' : ''}`}>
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
            <Tree root={result.root} inMemory={project?.kind === 'memory'} selectedKey={selected?.key ?? null} bees={bees} onSelect={onSelect} />
          </ErrorBoundary>
        )}
        {!result && !error && <div className="tree-skeleton" aria-hidden="true" />}
        <div id="legend-slot" />
      </aside>
      <Divider which="side" shell={shell} layout={layout} />
      <main className="centre" id="main" tabIndex={-1}>
        <div className="view-toggle" role="group" aria-label="Centre view">
          {VIEWS.map(([v, name]) => (
            <button key={v} type="button" aria-pressed={view === v} data-sound={view === v ? 'none' : 'toggle-on'} onClick={() => setView(v)}>{name}</button>
          ))}
        </div>
        <ErrorBoundary label="main view">
          {view === 'cost' && <CostView projectId={current} picked={cost?.id ?? null} onPick={setCost} />}
          {view === 'problems' && <ProblemsView projectId={current} onOpen={openRel} />}
          <Stage covered={panel} heat={view === 'heat'} root={result?.root ?? null} projectId={current} selectedRel={selected?.key ?? null} onOpen={onOpenHex} onBees={setBees} seek={seek} />
        </ErrorBoundary>
        {!panel && selected && <div className="map-delete"><DeleteButton rel={selected.key} /></div>}
      </main>
      <Divider which="right" shell={shell} layout={layout} />
      <div className="right">
        <ErrorBoundary label="status panel"><StatusNow bees={bees} onGo={onSeek} top={<QueenSuggests projectId={current} onShow={onShow} />} /></ErrorBoundary>
        <Divider which="status" shell={shell} layout={layout} />
        <ErrorBoundary label="preview">{view === 'cost' && cost ? <CostPreview item={cost} /> : <Preview row={selected} project={project} />}</ErrorBoundary>
      </div>
      <TrashConfirm project={project} onDeleted={onDeleted} />
      {settingsOpen &&<SettingsDialog onClose={() => setSettingsOpen(false)} />}
      {searching && <SearchPalette projectId={current} onOpen={openRel} onClose={() => setSearching(false)} />}
    </div>
    </SensitiveProvider>
  );
}
