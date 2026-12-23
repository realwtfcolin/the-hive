// V1.6.3: the command that opens the Network Dashboard.
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { dashboardLaunch } from '../../src/main/core/dashboard';

const hiveApp = path.resolve('vault', 'Projects', 'The Hive', 'app');
const dir = path.resolve('vault', 'Projects', 'Network Dashboard');

describe('dashboard launch', () => {
  it('starts the packaged app when there is one, as the desktop shortcut does', () => {
    const l = dashboardLaunch(hiveApp, () => true, {});
    expect(l).toMatchObject({ exe: path.join(dir, 'release', 'Network Dashboard.exe'), args: [], cwd: dir });
  });

  it('else runs its own Electron on its own folder, never as plain Node', () => {
    const l = dashboardLaunch(hiveApp, (p) => !p.includes('release'), { ELECTRON_RUN_AS_NODE: '1', KEEP: 'x' });
    expect(l).toEqual({ exe: path.join(dir, 'node_modules', 'electron', 'dist', 'electron.exe'), args: [dir], cwd: dir, env: { KEEP: 'x' } });
  });

  it('gives nothing when the dashboard cannot start', () => {
    expect(dashboardLaunch(hiveApp, () => false, {})).toBeNull();
  });

  it('uses no shell, and takes nothing from the page', () => {
    const code = fs.readFileSync(path.resolve(__dirname, '../../src/main/dashboard-open.ts'), 'utf8');
    expect(code).toContain('shell: false');
    expect(code).toContain("ipcMain.handle('dashboard:open', () => {");
  });
});
