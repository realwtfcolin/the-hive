import { ipcMain } from 'electron';
import type { AppData } from './core/appdata';
import { VERSION_LABEL } from './core/versions';
import { blocked } from './core/net-guard';

export function registerIpc(appData: AppData): void {
  ipcMain.handle('app:info', () => ({
    version: VERSION_LABEL,
    electron: process.versions.electron,
    dataDir: appData.dir,
    blockedRequests: blocked.length,
  }));
}
