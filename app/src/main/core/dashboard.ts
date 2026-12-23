// V1.6.3: how to start the Network Dashboard, the same way its desktop shortcut does. Pure: the path is fixed, from the vault only.
import * as path from 'node:path';

export interface Launch {
  exe: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
}

/** `hiveApp` is <vault>/Projects/The Hive/app. The packaged app if there is one (as the shortcut), else its own Electron
 * (what "Open Dashboard.cmd" runs, without the console window). Null when neither is there. Never installs anything. */
export function dashboardLaunch(hiveApp: string, exists: (p: string) => boolean, env: NodeJS.ProcessEnv = process.env): Launch | null {
  const dir = path.resolve(hiveApp, '..', '..', 'Network Dashboard');
  const clean = { ...env };
  delete clean.ELECTRON_RUN_AS_NODE;
  const packaged = path.join(dir, 'release', 'Network Dashboard.exe');
  if (exists(packaged)) return { exe: packaged, args: [], cwd: dir, env: clean };
  const electron = path.join(dir, 'node_modules', 'electron', 'dist', 'electron.exe');
  if (exists(electron) && exists(path.join(dir, 'main.js'))) return { exe: electron, args: [dir], cwd: dir, env: clean };
  return null;
}
