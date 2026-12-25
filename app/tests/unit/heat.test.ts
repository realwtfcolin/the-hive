import { afterAll, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { AppData } from '../../src/main/core/appdata';
import { HeatLog } from '../../src/main/heat';
import { COLD, FILE_TOP, FOLDER_TOP, heatColour, heatOf, inkOn, spreadHeat, STOPS, toThermal } from '../../src/renderer/honey/heat';
import type { Scene, Shot } from '../../src/renderer/honey/scene';
import { clampView, fitView, zoomRange } from '../../src/renderer/honey/limits';
import { buildHoneycomb } from '../../src/renderer/panes/honeycomb-layout';
import { editedFiles, markedRows } from '../../src/renderer/panes/recent';
import type { AgentWork } from '../../src/renderer/app/types';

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

  it('keeps a file tile its own colour far out and close up (V1.9.8)', () => {
    const file = (name: string) => ({ name, kind: 'file' as const });
    const map = buildHoneycomb({ name: 'v', kind: 'folder', children: [{ name: 'a', kind: 'folder', children: [file('x'), file('y')] }] });
    const heat = spreadHeat(map, [['a/x', 3], ['a/y', 100]]);
    const drawn = (k: number): string[] => {
      const fills: string[] = [];
      const state: Record<string, unknown> = { canvas: { width: 1, height: 1 } };
      const g = new Proxy(state, { get: (o, p: string) => (p in o ? o[p] : () => p === 'fill' && fills.push(o.fillStyle as string)) }) as unknown as CanvasRenderingContext2D;
      const spare = { getContext: () => g } as unknown as HTMLCanvasElement;
      const s = { view: { x: 0, y: 0, k }, w: 1e6, h: 1e6, grow: Infinity, picked: -1, project: -1, focus: 0 } as unknown as Shot;
      toThermal(g, g, g, spare, { map } as unknown as Scene, s, heat);
      return fills;
    };
    const far = drawn(0.1);
    expect(far).toEqual(drawn(20));
    expect(far).toContain(heatColour(heatOf(3, FILE_TOP))); // the file's own
    expect(far).toContain(heatColour(heatOf(103, FOLDER_TOP))); // the folder's tile
  });

  it('marks a changed file in the tree, or the closed folder it is in', () => {
    const shown = new Set(['a', 'b', 'b/x.md']);
    expect([...markedRows(new Set(['a/deep/y.md', 'b/x.md', 'b/gone.md']), shown)]).toEqual(['a', 'b/x.md', 'b']);
  });

  it('blinks the row of a file being edited, or its closed folder, until the edit ends', () => {
    const shown = new Set(['a', 'b', 'b/x.md']);
    const bee = (file: string, act: 'write' | 'read') => ({ id: file, side: null, agent: { file, act, at: 1_000 } as AgentWork });
    const rows = (bees: Parameters<typeof editedFiles>[0], now: number) => [...markedRows(editedFiles(bees, now), shown)];
    expect(rows([bee('b/x.md', 'write')], 2_000)).toEqual(['b/x.md']); // the file shows
    expect(rows([bee('a/deep/y.md', 'write')], 2_000)).toEqual(['a']); // inside closed folders
    expect(rows([{ id: 'v', agent: null, side: 'a/z.md' }], 2_000)).toEqual(['a']); // changed by a script
    expect(rows([bee('b/x.md', 'read')], 2_000)).toEqual([]); // it went on to read
    expect(rows([bee('b/x.md', 'write')], 60_000)).toEqual([]); // nothing written for a while
    expect(rows([], 2_000)).toEqual([]);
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
