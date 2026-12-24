import { contextBridge, ipcRenderer } from 'electron';

export interface AppInfo {
  version: string;
  electron: string;
  dataDir: string;
  blockedRequests: number;
}

// The renderer's whole surface to the main process. Grows only as rounds add features.
contextBridge.exposeInMainWorld('hive', {
  info: (): Promise<AppInfo> => ipcRenderer.invoke('app:info'),
  projects: (): Promise<unknown> => ipcRenderer.invoke('tree:projects'),
  listTree: (projectId: string): Promise<unknown> => ipcRenderer.invoke('tree:list', projectId),
  readPreview: (projectId: string, rel: string): Promise<unknown> => ipcRenderer.invoke('preview:read', projectId, rel),
  readPicture: (projectId: string, rel: string): Promise<unknown> => ipcRenderer.invoke('preview:picture', projectId, rel),
  startChanges: (projectId: string): Promise<unknown> => ipcRenderer.invoke('changes:start', projectId),
  heat: (projectId: string): Promise<unknown> => ipcRenderer.invoke('heat:get', projectId),
  problems: (projectId: string): Promise<unknown> => ipcRenderer.invoke('problems:list', projectId),
  planFix: (projectId: string, keys: string[]): Promise<unknown> => ipcRenderer.invoke('problems:plan', projectId, keys),
  queueFix: (projectId: string, keys: string[], lines: string[]): Promise<unknown> => ipcRenderer.invoke('problems:queue', projectId, keys, lines),
  suggestions: (projectId: string): Promise<unknown> => ipcRenderer.invoke('suggest:list', projectId),
  planSuggestion: (projectId: string, key: string): Promise<unknown> => ipcRenderer.invoke('suggest:plan', projectId, key),
  queueSuggestion: (projectId: string, key: string, lines: string[]): Promise<unknown> => ipcRenderer.invoke('suggest:queue', projectId, key, lines),
  cost: (projectId: string): Promise<unknown> => ipcRenderer.invoke('cost:get', projectId),
  usage: (): Promise<unknown> => ipcRenderer.invoke('usage:get'),
  readCost: (id: string): Promise<unknown> => ipcRenderer.invoke('cost:read', id),
  buildSearch: (projectId: string): Promise<unknown> => ipcRenderer.invoke('search:build', projectId),
  search: (projectId: string, q: string, filters: unknown, sort: string): Promise<unknown> =>
    ipcRenderer.invoke('search:query', projectId, q, filters, sort),
  duplicates: (projectId: string): Promise<unknown> => ipcRenderer.invoke('search:duplicates', projectId),
  mapLinks: (projectId: string): Promise<unknown> => ipcRenderer.invoke('map:links', projectId),
  onChange: (cb: (item: unknown) => void): (() => void) => {
    const h = (_e: unknown, item: unknown): void => cb(item);
    ipcRenderer.on('changes:event', h);
    return () => ipcRenderer.removeListener('changes:event', h);
  },
  onTreeChange: (cb: () => void): (() => void) => {
    const h = (): void => cb();
    ipcRenderer.on('tree:changed', h);
    return () => ipcRenderer.removeListener('tree:changed', h);
  },
  startAgents: (projectId: string): Promise<void> => ipcRenderer.invoke('agents:start', projectId),
  onAgents: (cb: (list: unknown) => void): (() => void) => {
    const h = (_e: unknown, list: unknown): void => cb(list);
    ipcRenderer.on('agents:now', h);
    return () => ipcRenderer.removeListener('agents:now', h);
  },
  toggleFullscreen: (): Promise<boolean> => ipcRenderer.invoke('window:fullscreen'),
  onFullscreen: (cb: (on: boolean) => void): (() => void) => {
    const h = (_e: unknown, on: boolean): void => cb(on);
    ipcRenderer.on('window:fullscreen-changed', h);
    return () => ipcRenderer.removeListener('window:fullscreen-changed', h);
  },
  updateWaiting: (): Promise<boolean> => ipcRenderer.invoke('app:update-waiting'),
  restart: (): Promise<boolean> => ipcRenderer.invoke('app:restart'),
  openDashboard: (): Promise<unknown> => ipcRenderer.invoke('dashboard:open'),
  onRefreshKey: (cb: () => void): (() => void) => {
    const h = (): void => cb();
    ipcRenderer.on('window:refresh-key', h);
    return () => ipcRenderer.removeListener('window:refresh-key', h);
  },
  openFile: (projectId: string, rel: string, mode: 'open' | 'reveal'): Promise<string> =>
    ipcRenderer.invoke('preview:open', projectId, rel, mode),
  planDelete: (projectId: string, rel: string | string[] | null): Promise<unknown> => ipcRenderer.invoke('trash:plan', projectId, rel),
  runDelete: (token: string): Promise<unknown> => ipcRenderer.invoke('trash:run', token),
});
