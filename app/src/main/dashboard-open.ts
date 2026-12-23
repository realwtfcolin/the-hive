// V1.6.3: the top-bar Network Dashboard button. A second start of the dashboard only brings its open window to the front
// (it allows one copy), so this never makes a second one. The page sends nothing: the path is fixed.
import { app, ipcMain } from 'electron';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dashboardLaunch } from './core/dashboard';

export function registerDashboardOpen(): void {
  ipcMain.handle('dashboard:open', () => {
    if (process.env.THE_HIVE_SMOKE === '1') return { ok: false, error: 'Checks never start the dashboard.' };
    const l = dashboardLaunch(app.getAppPath(), existsSync);
    const failed = { ok: false, error: 'The Network Dashboard could not start.' };
    if (!l) return failed;
    return new Promise((resolve) => {
      const child = spawn(l.exe, l.args, { cwd: l.cwd, env: l.env, detached: true, stdio: 'ignore', shell: false, windowsHide: false });
      child.once('error', () => resolve(failed));
      child.once('spawn', () => {
        child.unref();
        resolve({ ok: true });
      });
    });
  });
}
