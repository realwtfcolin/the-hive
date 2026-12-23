import { afterAll, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { AppData } from '../../src/main/core/appdata';
import { HeatLog } from '../../src/main/heat';
import { COLD, FILE_TOP, heatColour, heatOf, inkOn, spreadHeat, STOPS } from '../../src/renderer/honey/heat';
import { clampView, fitView, zoomRange } from '../../src/renderer/honey/limits';
import { buildHoneycomb } from '../../src/renderer/panes/honeycomb-layout';
import { markedRows } from '../../src/renderer/panes/recent';

const DAY = 86_400_000;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-heat-'));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe('heat counts (V1.4.0)', () => {
  it('starts from file dates, counts changes over 7 days, follows renames and survives a restart', async () => {
    const [root, data] = [path.join(tmp, 'vault'), new AppData(path.join(tmp, 'data'))];
    fs.mkdirSync(root);
    const now = Date.now();
    for (const [name, age] of [['new.md', 1], ['old.md', 30]] as const) {
      fs.writeFileSync(path.join(root, name), 'x');
      fs.utimesSync(path.join(root, name), new Date(now - age * DAY), new Date(now - age * DAY));
    }
    const log = new HeatLog(root, data);
    const counts = async (l: HeatLog, at: number): Promise<object> => Object.fromEntries((await l.get(at)).counts);
    expect(await counts(log, now)).toEqual({ 'new.md': 1 });
    for (let i = 0; i < 3; i++) await log.note({ kind: 'modified', path: 'new.md', source: 'live' }, now);
    await log.note({ kind: 'modified', path: 'old.md', source: 'mtime' }, now); // only a file date: not a counted change
    await log.note({ kind: 'created', path: 'a.md', source: 'live' }, now);
    await log.note({ kind: 'renamed', path: 'b.md', from: 'a.md', source: 'live' }, now);
    expect(await counts(log, now)).toEqual({ 'new.md': 4, 'b.md': 2 });
    await log.save();
    const again = new HeatLog(root, data);
    expect(await counts(again, now)).toEqual({ 'new.md': 4, 'b.md': 2 });
    expect(await counts(again, now + 6.5 * DAY)).toEqual({ 'new.md': 3, 'b.md': 2 }); // the first one is too old now
    expect(await counts(again, now + 8 * DAY)).toEqual({});
    expect(fs.readdirSync(root).sort()).toEqual(['new.md', 'old.md']); // nothing written in the watched folder
  });

  it('adds files up per folder, gives deleted ones to their folder, and goes from magenta to nearly white', () => {
    const file = (name: string) => ({ name, kind: 'file' as const });
    const m = buildHoneycomb({ name: 'v', kind: 'folder', children: [{ name: 'a', kind: 'folder', children: [file('x'), file('y')] }, file('z')] });
    const h = spreadHeat(m, [['a/x', 3], ['a/gone', 2]]);
    const at = (rel: string) => m.cells[m.byRel.get(rel)!];
    expect([h.cells.get(at('a/x')), h.cells.get(at('a/y')), h.combs[at('a').comb], h.combs[at('z').comb]]).toEqual([3, undefined, 5, 0]);
    const scale = [0, 1, 5, FILE_TOP, 999].map((n) => heatOf(n, FILE_TOP));
    expect([scale[0], scale[3], scale[4]]).toEqual([0, 1, 1]);
    expect(scale[1]).toBeGreaterThan(0);
    expect(scale[2]).toBeGreaterThan(scale[1]);
    expect([heatColour(0), heatColour(1)]).toEqual(['rgb(184,26,166)', 'rgb(255,246,191)']);
    const css = fs.readFileSync(path.resolve(__dirname, '../../src/renderer/design/tokens.css'), 'utf8');
    expect([css.match(/--heat-cold: (#\w+)/)![1], ...[...css.matchAll(/--heat-\d: (#\w+)/g)].map((m) => m[1])]).toEqual([COLD, ...STOPS]); // what the contrast check reads
    expect([inkOn([60, 63, 174]), inkOn([184, 26, 166]), inkOn([255, 225, 77])]).toEqual(['#ffffff', '#ffffff', '#140b00']);
  });

  it('marks a changed file in the tree, or the closed folder it is in', () => {
    const shown = new Set(['a', 'b', 'b/x.md']);
    expect([...markedRows(new Set(['a/deep/y.md', 'b/x.md', 'b/gone.md']), shown)]).toEqual(['a', 'b/x.md', 'b']);
  });
});

describe('zoom limits (V1.4.0)', () => {
  const all = { x0: -200, y0: -100, x1: 400, y1: 300 };
  const [w, h] = [750, 770];
  it('stops a little past the whole structure and keeps it on screen', () => {
    const home = fitView(all, w, h);
    const out = clampView({ x: 5000, y: -5000, k: 0.001 }, all, w, h);
    expect(out.k).toBeLessThan(home.k);
    expect(out.k).toBeGreaterThan(home.k * 0.75);
    for (const v of [out, clampView({ ...home, x: 9999 }, all, w, h)]) {
      expect((all.x0 - v.x) * v.k + w / 2).toBeGreaterThanOrEqual(-w * 0.03); // both sides are still in the window
      expect((all.x1 - v.x) * v.k + w / 2).toBeLessThanOrEqual(w * 1.03);
    }
    expect(clampView(home, all, w, h)).toEqual(home);
  });
  it('stops zooming in, and a pan cannot lose the structure', () => {
    expect(clampView({ x: 0, y: 0, k: 1e6 }, all, w, h).k).toBe(zoomRange(all, w, h)[1]);
    for (const k of [2, 5, 11]) {
      const v = clampView({ x: 1e6, y: 1e6, k }, all, w, h);
      expect((all.x1 - v.x) * k + w / 2).toBeGreaterThan(w * 0.5); // at worst its edge is near the middle
      expect((all.y1 - v.y) * k + h / 2).toBeGreaterThan(h * 0.5);
    }
  });
  it('follows the structure and the window', () => {
    const big = { ...all, x1: 2000 };
    expect(zoomRange(big, w, h)[0]).toBeLessThan(zoomRange(all, w, h)[0]);
    expect(zoomRange(all, w * 2, h * 2)[0]).toBeGreaterThan(zoomRange(all, w, h)[0]);
  });
});
