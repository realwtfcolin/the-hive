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
});
