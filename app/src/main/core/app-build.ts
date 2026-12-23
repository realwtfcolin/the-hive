// "Is there a newer build than the one that is running?" The build script (scripts/build-stamp.mjs) takes the stamp away when it
// starts and writes it when everything is in place, so no stamp = not built, or half written.
import * as fs from 'node:fs';
import * as path from 'node:path';

export function buildId(dist: string): string {
  try {
    const id = fs.readFileSync(path.join(dist, 'build-id.txt'), 'utf8').trim();
    return /^[0-9a-f]{16}$/.test(id) ? id : '';
  } catch {
    return '';
  }
}

/** Compares with the build that was there when the app started. */
export function watchBuild(dist: string): () => boolean {
  const started = buildId(dist);
  return () => {
    const now = buildId(dist);
    return now !== '' && now !== started;
  };
}

/**
 * Arguments for the new copy: the same as this one got. The app folder (`electron.exe "<folder>"`, as in the Desktop shortcut, or
 * `electron .`) becomes a full path, so it does not matter which folder the new copy starts in.
 */
export function relaunchArgs(argv: string[], appPath: string, cwd: string): string[] {
  return argv.slice(1).map((a) => (!a.startsWith('-') && path.resolve(cwd, a) === path.resolve(appPath) ? path.resolve(appPath) : a));
}
