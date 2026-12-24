// "Restart to update": only for a finished build that differs from the running one, and with the right arguments.
import { afterEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { buildId, relaunchArgs, watchBuild } from '../../src/main/core/app-build';
// @ts-expect-error plain script without types
import { clearStamp, writeStamp } from '../../scripts/build-stamp.mjs';
// @ts-expect-error plain script without types
import { tidyShots } from '../../scripts/smoke-moves.mjs';

const made: string[] = [];
function dist(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-dist-'));
  made.push(d);
  for (const p of ['main', 'preload', 'renderer/assets']) fs.mkdirSync(path.join(d, p), { recursive: true });
  fs.writeFileSync(path.join(d, 'main/index.js'), 'one');
  return d;
}
afterEach(() => made.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

describe('is there a newer build', () => {
  it('says so only when a build with other content is complete', () => {
    const d = dist();
    writeStamp(d);
    const waiting = watchBuild(d);
    expect(waiting()).toBe(false);
    clearStamp(d); // a build starts
    fs.writeFileSync(path.join(d, 'main/index.js'), 'two');
    expect(waiting()).toBe(false); // half written
    writeStamp(d);
    expect(waiting()).toBe(true);
    clearStamp(d); // and another one
    expect(waiting()).toBe(false);
    fs.writeFileSync(path.join(d, 'main/index.js'), 'one');
    writeStamp(d);
    expect(waiting()).toBe(false); // the same build as the running one
  });

  it('copes with a missing or broken stamp', () => {
    const d = dist();
    expect(buildId(d)).toBe('');
    fs.writeFileSync(path.join(d, 'build-id.txt'), 'abc');
    expect(buildId(d)).toBe('');
    const waiting = watchBuild(d); // started in the middle of a build
    writeStamp(d);
    expect(waiting()).toBe(true);
  });
});

describe('old test screenshots', () => {
  it('keeps the two newest sets and moves only older screenshots', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-shots-'));
    made.push(d);
    const names = ['R12-a.png', 'R12b-a.png', 'V1.8.9-a.png', 'V1.8.10-a.png', 'V1.8.10-b.png', 'V1.9.0-a.png', 'logo.png', 'V1.0.0-notes.md'];
    for (const f of names) fs.writeFileSync(path.join(d, f), 'xx');
    fs.mkdirSync(path.join(d, 'V1.0.0-folder.png'));
    const moved: string[] = [];
    const done = tidyShots(d, (file: string) => (moved.push(path.basename(file)), { ok: true }));
    expect(moved.sort()).toEqual(['R12-a.png', 'R12b-a.png', 'V1.8.9-a.png']);
    expect(done).toEqual({ moved: 3, bytes: 6, refused: [] });
  });

  it('stops at the first refused move', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-shots-'));
    made.push(d);
    for (const f of ['V1.0.0-a.png', 'V1.0.0-b.png', 'V1.1.0-a.png', 'V1.2.0-a.png']) fs.writeFileSync(path.join(d, f), 'x');
    const done = tidyShots(d, () => ({ ok: false, msg: 'Refused' }));
    expect(done.moved).toBe(0);
    expect(done.refused).toHaveLength(1);
  });
});

describe('relaunch arguments', () => {
  const app = path.resolve("/Colin's Dome/The Hive/app");
  it('keeps the app folder of the Desktop shortcut', () => {
    expect(relaunchArgs(['electron.exe', app], app, path.resolve('/'))).toEqual([app]);
  });
  it('makes "electron ." a full path and keeps switches', () => {
    expect(relaunchArgs(['electron.exe', '--user-data-dir=x', '.'], app, app)).toEqual(['--user-data-dir=x', app]);
  });
  it('needs none for a packaged app', () => {
    expect(relaunchArgs(['The Hive.exe'], app, app)).toEqual([]);
  });
});
