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
  startChanges: (projectId: string): Promise<unknown> => ipcRenderer.invoke('changes:start', projectId),
  fileSizes: (projectId: string): Promise<unknown> => ipcRenderer.invoke('changes:sizes', projectId),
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
  openFile: (projectId: string, rel: string, mode: 'open' | 'reveal'): Promise<string> =>
    ipcRenderer.invoke('preview:open', projectId, rel, mode),
});
