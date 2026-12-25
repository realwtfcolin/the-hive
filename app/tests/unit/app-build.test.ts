// "Restart to update": only for a finished build that differs from the running one, and with the right arguments.
import { afterEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { buildId, relaunchArgs, watchBuild } from '../../src/main/core/app-build';
// @ts-expect-error plain script without types
import { clearStamp, writeStamp } from '../../scripts/build-stamp.mjs';
// @ts-expect-error plain script without types
import { keepShots, tidyShots } from '../../scripts/smoke-moves.mjs';
// @ts-expect-error plain script without types
import { readIco } from '../../scripts/make-icon.mjs';

describe('app icon', () => {
  it('build/icon.ico holds a PNG of every size Windows asks for', () => {
    const images: { size: number; png: Buffer }[] = readIco(fs.readFileSync(path.join(__dirname, '../../build/icon.ico')));
    expect(images.map((i) => i.size)).toEqual([16, 24, 32, 48, 64, 128, 256]);
    for (const { size, png } of images) {
      expect(png.subarray(1, 4).toString()).toBe('PNG');
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
    }
  });
});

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

describe('which test screenshots a run keeps', () => {
  const all = ['V1.9.9-code-ts.png', 'V1.9.9-heat-map.png', 'V1.9.9-sample.png'];
  function folders(): { from: string; to: string } {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-keep-'));
    made.push(d);
    const from = path.join(d, 'staging');
    const to = path.join(d, 'ui-smoke');
    fs.mkdirSync(from);
    for (const f of all) fs.writeFileSync(path.join(from, f), 'x');
    return { from, to };
  }
  const listed = (d: string): string[] => (fs.existsSync(d) ? fs.readdirSync(d).sort() : []);

  it('keeps only the listed pictures when every check passed', () => {
    const { from, to } = folders();
    expect(keepShots(from, to, ['code-ts'], true)).toMatchObject({ kept: 1, unmatched: [] });
    expect(listed(to)).toEqual(['V1.9.9-code-ts.png']);
  });

  it('keeps none for an empty or missing list, and never matches on the version', () => {
    const { from, to } = folders();
    expect(keepShots(from, to, [], true).kept).toBe(0);
    expect(keepShots(from, to, undefined, true).kept).toBe(0);
    expect(keepShots(from, to, ['1.9'], true).unmatched).toEqual(['1.9']);
  });

  it('keeps the whole set when a check failed', () => {
    const { from, to } = folders();
    expect(keepShots(from, to, ['code-ts'], false).kept).toBe(3);
    expect(listed(to)).toEqual(all);
  });

  it('keeps the whole set and reports a listed name that matches no picture', () => {
    const { from, to } = folders();
    expect(keepShots(from, to, ['heat', 'nothing'], true)).toMatchObject({ kept: 3, unmatched: ['nothing'] });
    expect(listed(to)).toEqual(all);
  });

  it('moves away what an earlier failed run of this version left, on a pass', () => {
    const { from, to } = folders();
    keepShots(from, to, [], false);
    fs.writeFileSync(path.join(to, 'V1.9.8-heat-map.png'), 'x');
    const moved: string[] = [];
    keepShots(from, to, ['heat'], true, (file: string) => (moved.push(path.basename(file)), { ok: true }));
    expect(moved.sort()).toEqual(['V1.9.9-code-ts.png', 'V1.9.9-sample.png']);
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
