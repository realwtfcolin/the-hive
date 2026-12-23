import { app, BrowserWindow } from 'electron';
import { AppData } from './core/appdata';
import { startDashboardBridge } from './dashboard-bridge';
import { registerDashboardOpen } from './dashboard-open';
import { startHealthMonitor } from './health-monitor';
import { registerIpc } from './ipc';
import { registerRestart } from './restart';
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
    w.show();
    w.focus();
  }
});

app.whenReady().then(async () => {
  if (!gotLock) return;
  await appData.ensure();
  installNetworkBlock();
  registerRestart();
  registerDashboardOpen();
  const bridge = process.env.THE_HIVE_SMOKE !== '1' ? startDashboardBridge(appData) : null;
  const health = bridge ? startHealthMonitor((h) => bridge.setHealth(h)) : null;
  registerIpc(appData, () => {
    bridge?.noteChange();
    health?.changed();
  });
  if (bridge) {
    app.once('before-quit', () => void bridge.stop());
  }
  const win = createMainWindow(await loadWindowState(appData));
  trackWindowState(win, appData);

  // Smoke mode (scripts/smoke.mjs): report what the window really shows, run the R12 map checks, then quit.
  if (process.env.THE_HIVE_SMOKE === '1') runSmoke(win, appData);
});

app.on('window-all-closed', () => app.quit());
