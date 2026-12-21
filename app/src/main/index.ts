import { app, BrowserWindow } from 'electron';
import { AppData } from './core/appdata';
import { startDashboardBridge } from './dashboard-bridge';
import { registerIpc } from './ipc';
import { runSmoke } from './smoke';
import { createMainWindow, installNetworkBlock } from './window';
import { loadWindowState, trackWindowState } from './window-state';

const appData = new AppData();

// One window only: a second launch focuses the first instead of opening another.
const gotLock = process.env.THE_HIVE_SMOKE === '1' || app.requestSingleInstanceLock();
if (!gotLock) app.quit();
app.on('second-instance', () => {
  const w = BrowserWindow.getAllWindows()[0];
  if (w) {
    if (w.isMinimized()) w.restore();
    w.focus();
  }
});

app.whenReady().then(async () => {
  if (!gotLock) return;
  await appData.ensure();
  installNetworkBlock();
  registerIpc(appData);
  if (process.env.THE_HIVE_SMOKE !== '1') {
    const bridge = startDashboardBridge(appData);
    app.once('before-quit', () => void bridge.stop());
  }
  const win = createMainWindow(await loadWindowState(appData));
  trackWindowState(win, appData);

  // Smoke mode (scripts/smoke.mjs): report what the window really shows, run the R12 map checks, then quit.
  if (process.env.THE_HIVE_SMOKE === '1') runSmoke(win, appData);
});

app.on('window-all-closed', () => app.quit());
