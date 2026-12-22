import { BrowserWindow, session } from 'electron';
import * as path from 'node:path';
import { isAllowedUrl, recordBlocked } from './core/net-guard';
import { VERSION_LABEL } from './core/versions';
import type { WindowState } from './window-state';

export function installNetworkBlock(): void {
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    if (isAllowedUrl(details.url)) return callback({});
    recordBlocked(details.url);
    callback({ cancel: true });
  });
}

export function createMainWindow(saved: WindowState | null = null): BrowserWindow {
  const b = saved?.bounds;
  const win = new BrowserWindow({
    width: b ? Math.max(900, b.width) : 1440,
    height: b ? Math.max(600, b.height) : 900,
    ...(b && saved?.onScreen ? { x: b.x, y: b.y } : {}),
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#07090d',
    title: `The Hive ${VERSION_LABEL}`,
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
  win.on('page-title-updated', (e) => e.preventDefault()); // keep the versioned title over index.html's <title>
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.once('ready-to-show', () => {
    if (saved?.maximized) win.maximize();
    win.show();
  });
  void win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  return win;
}
