import { BrowserWindow, session } from 'electron';
import * as path from 'node:path';
import { isAllowedUrl, recordBlocked } from './core/net-guard';

export function installNetworkBlock(): void {
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    if (isAllowedUrl(details.url)) return callback({});
    recordBlocked(details.url);
    callback({ cancel: true });
  });
}

export function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0b0a10',
    title: 'The Hive',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.once('ready-to-show', () => win.show());
  void win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  return win;
}
