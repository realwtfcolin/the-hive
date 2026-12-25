import { BrowserWindow, ipcMain, session } from 'electron';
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

const BAR = 50; // height of the window buttons, the same as the top bar in shell.css

/** Opens full screen; F11 switches it, F5 and Ctrl+R refresh the data in place (never reload the window), as in the Network Dashboard. */
function attachFullscreen(win: BrowserWindow, maximizeAfter: boolean): void {
  const toggle = (): boolean => {
    win.setFullScreen(!win.isFullScreen());
    return win.isFullScreen();
  };
  const tell = (): void => {
    if (!win.isDestroyed()) win.webContents.send('window:fullscreen-changed', win.isFullScreen());
  };
  win.once('ready-to-show', () => {
    win.setFullScreen(true);
    win.show();
  });
  win.on('enter-full-screen', tell);
  win.on('leave-full-screen', tell);
  if (maximizeAfter) win.once('leave-full-screen', () => win.maximize());
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const refresh = input.key === 'F5' || ((input.control || input.meta) && !input.alt && input.key.toLowerCase() === 'r');
    if (input.key !== 'F11' && !refresh) return;
    e.preventDefault();
    if (input.isAutoRepeat) return;
    if (refresh) win.webContents.send('window:refresh-key');
    else toggle();
  });
  ipcMain.handle('window:fullscreen', toggle);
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
    icon: path.join(__dirname, '..', 'icon.ico'), // window and taskbar; made from build/icon.svg by scripts/make-icon.mjs
    show: false,
    autoHideMenuBar: true,
    // No Windows title bar: the app's own top bar is the drag area and the window buttons sit in it, in the app's colours, as in the
    // Network Dashboard. The edges still resize the window.
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#0e1117', symbolColor: '#e6e9ef', height: BAR },
    accentColor: '#8a6420', // the thin border that Windows draws around the window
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
  attachFullscreen(win, !!saved?.maximized);
  void win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  return win;
}
