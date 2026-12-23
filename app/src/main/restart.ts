// The "Restart to update" button, as in the Network Dashboard: close the app and open it again.
import { app, ipcMain } from 'electron';
import * as path from 'node:path';
import { relaunchArgs, watchBuild } from './core/app-build';

export function registerRestart(): void {
  const waiting = watchBuild(path.join(__dirname, '..'));
  let leaving = false;
  ipcMain.handle('app:update-waiting', () => waiting());
  ipcMain.handle('app:restart', () => {
    if (leaving) return true;
    if (!waiting()) return false; // a new build has just started: wait until it is complete
    leaving = true;
    app.relaunch({ args: relaunchArgs(process.argv, app.getAppPath(), process.cwd()) }); // starts once this copy has quit, so there is only ever one
    setImmediate(() => app.quit());
    return true;
  });
}
