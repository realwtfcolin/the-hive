import { app, ipcMain, shell } from 'electron';
import { AgentWatch } from './agents';
import { ChangeHub } from './changes';
import { registerDelete } from './ipc-delete';
import { registerSuggestions } from './ipc-suggest';
import { HeatLog } from './heat';
import { registerPanels } from './ipc-panels';
import { SearchService } from './search-service';
import type { SearchFilters, SortKey } from './core/search';
import { openOrReveal, readPreview } from './core/preview';
import { readPicture } from './core/picture';
import type { AppData } from './core/appdata';
import { VERSION_LABEL } from './core/versions';
import { blocked } from './core/net-guard';
import { discoverProjects, listTree, type ProjectRoot } from './core/tree-list';

export function registerIpc(appData: AppData, onChange: () => void = () => undefined): void {
  ipcMain.handle('app:info', () => ({
    version: VERSION_LABEL,
    electron: process.versions.electron,
    dataDir: appData.dir,
    blockedRequests: blocked.length,
  }));

  // Project switcher data and the tree. The renderer only ever names a project id it was given,
  // never a raw path, so it cannot ask main to list an arbitrary folder.
  let known: ProjectRoot[] = [];
  ipcMain.handle('tree:projects', async () => {
    known = await discoverProjects();
    return known;
  });
  ipcMain.handle('tree:list', async (_e, projectId: unknown) => {
    const p = known.find((k) => k.id === projectId);
    if (!p) throw new Error('unknown project');
    return listTree(p.rootPath);
  });

  // Preview: project id + relative path only. Main resolves and refuses anything outside the root.
  const projectOf = (projectId: unknown): ProjectRoot => {
    const p = known.find((k) => k.id === projectId);
    if (!p) throw new Error('unknown project');
    return p;
  };
  const rootOf = (projectId: unknown): string => projectOf(projectId).rootPath;
  registerPanels(projectOf);
  registerSuggestions(projectOf);
  registerDelete(appData, projectOf);
  // Changes (R9): the hub watches one project at a time and pushes events to the window that asked.
  let target: Electron.WebContents | null = null;
  let heat: { root: string; log: HeatLog } | null = null; // changes per file, for the heat map
  const heatFor = (root: string): HeatLog => {
    if (heat?.root !== root) {
      void heat?.log.save();
      heat = { root, log: new HeatLog(root, appData) };
    }
    return heat.log;
  };
  const hub = new ChangeHub(appData, (item) => {
    onChange();
    void heat?.log.note(item);
    if (target && !target.isDestroyed()) target.send('changes:event', item);
  }, () => {
    if (target && !target.isDestroyed()) target.send('tree:changed');
  });
  ipcMain.handle('changes:start', (e, projectId: unknown) => {
    target = e.sender;
    const root = rootOf(projectId);
    heatFor(root);
    return hub.start(root);
  });
  // Agents (V1.3.0): who is working on which file. One watch at a time, for the folder on the map.
  let agents: AgentWatch | null = null;
  ipcMain.handle('agents:start', (e, projectId: unknown) => {
    const root = rootOf(projectId);
    agents?.stop();
    agents = new AgentWatch(root, (list) => {
      if (!e.sender.isDestroyed()) e.sender.send('agents:now', list);
    });
    agents.start();
  });
  ipcMain.handle('heat:get', (_e, projectId: unknown) => heatFor(rootOf(projectId)).get());
  app.on('before-quit', () => void heat?.log.save());

  // Search (R10): index per project, built on demand; queries run in main and return only paths + snippets.
  const searcher = new SearchService();
  ipcMain.handle('search:build', (_e, projectId: unknown) => searcher.build(rootOf(projectId)));
  ipcMain.handle('search:query', (_e, projectId: unknown, q: unknown, filters: unknown, sort: unknown) =>
    searcher.query(rootOf(projectId), String(q ?? ''), (filters ?? {}) as SearchFilters, (['name', 'modified', 'size'].includes(String(sort)) ? sort : 'relevance') as SortKey),
  );
  ipcMain.handle('search:duplicates', (_e, projectId: unknown) => searcher.duplicates(rootOf(projectId)));
  ipcMain.handle('map:links', (_e, projectId: unknown) => searcher.links(rootOf(projectId)));

  ipcMain.handle('preview:read', (_e, projectId: unknown, rel: unknown) => readPreview(rootOf(projectId), String(rel)));
  ipcMain.handle('preview:picture', (_e, projectId: unknown, rel: unknown) => readPicture(rootOf(projectId), String(rel)));
  ipcMain.handle('preview:open',(_e, projectId: unknown, rel: unknown, mode: unknown) =>
    openOrReveal(rootOf(projectId), String(rel), mode === 'reveal' ? 'reveal' : 'open', shell),
  );
}
