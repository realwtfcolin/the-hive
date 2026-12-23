// V1.6.0: the "Status now" list, which bee each kind gets, the queen's place, and snap to action.
import { describe, expect, it } from 'vitest';
import type { AgentWork } from '../../src/renderer/app/types';
import { BEE_NAMES, beeName, crownFor, kindOf } from '../../src/renderer/honey/bee-kinds';
import { Builds, WAIT_MS } from '../../src/renderer/honey/build';
import { BeeCatcher, type HeldBee } from '../../src/renderer/honey/bee-catch';
import { zoomRange } from '../../src/renderer/honey/limits';
import { place } from '../../src/renderer/honey/placement';
import { Queen, QUEEN_ID } from '../../src/renderer/honey/queen';
import { fitPlaces, Follower, SNAP_EVERY_MS } from '../../src/renderer/honey/snap';
import { Swarm } from '../../src/renderer/honey/swarm';
import { beeFacts } from '../../src/renderer/panes/BeeCard';
import { buildHoneycomb, cellXY } from '../../src/renderer/panes/honeycomb-layout';
import { midCut, shortTime, statusRows } from '../../src/renderer/panes/status-list';

const T0 = Date.UTC(2026, 0, 1, 12);
const MIN = 60_000;
const agent = (id: string, more: Partial<AgentWork> = {}): AgentWork => ({ id, file: null, home: '', act: 'read', shell: false, at: T0, sub: false, since: T0 - MIN, longer: false, ...more });
const files = (n: number, tag: string) => Array.from({ length: n }, (_, i) => ({ name: `${tag}${i}.md`, kind: 'file' as const }));
const map = buildHoneycomb({ name: 'v', kind: 'folder', children: [{ name: 'a', kind: 'folder', children: files(60, 'x') }, { name: 'b', kind: 'folder', children: files(60, 'y') }] });
const bounds = place(map).bounds;
const cell = (rel: string) => map.cells[map.byRel.get(rel)!];
const [W, H] = [1000, 800];

describe('status now', () => {
  it('has a row for every bee: longest at work first, visitors last', () => {
    const rows = statusRows([
      { id: 'v', agent: null, side: 'Claude/Inbox.md' },
      { id: '1', agent: agent('1', { file: 'Projects/The Hive/a.ts', act: 'write', sub: true, since: T0 - 4 * MIN }), side: null },
      { id: '2', agent: agent('2', { file: 'CLAUDE.md', since: T0 - 65 * MIN, longer: true }), side: null },
      { id: '3', agent: agent('3', { shell: true }), side: 'Claude/x.md' },
      { id: '4', agent: agent('4', { file: 'b.md', at: T0 - MIN, since: 0 }), side: null },
      { id: '5', agent: agent('5', { home: null, since: T0 - 1000 }), side: null },
    ], T0);
    expect(rows.map((r) => [r.kind, r.title, r.time, r.file, r.project, r.now, r.wrote, r.rel])).toEqual([
      ['worker', beeName('2'), '1 h 5+ min', 'CLAUDE.md', 'Everything else', 'Reading', false, 'CLAUDE.md'],
      ['worker', beeName('1'), '4 min', 'a.ts', 'The Hive', 'Writing', true, 'Projects/The Hive/a.ts'],
      ['worker', beeName('3'), '1 min', 'x.md', 'Claude', 'Running a command', false, 'Claude/x.md'],
      ['worker', beeName('5'), '< 1 min', 'No file in the vault', 'Outside the vault', 'Thinking', false, null],
      ['worker', beeName('4'), '', 'b.md', 'Everything else', 'Thinking', false, 'b.md'],
      ['visitor', beeName('v'), '', 'Inbox.md', 'Claude', 'Changed', true, 'Claude/Inbox.md'],
    ]);
    expect(statusRows([], T0)).toEqual([]);
    expect([shortTime(12 * MIN, true), midCut('short.md'), midCut('a-very-long-file-name.test.ts').join('')]).toEqual(['12+ min', ['short.md', ''], 'a-very-long-file-name.test.ts']);
  });

  it('gives agents a worker and visitors their own kind, and a crown that stays visible', () => {
    expect([kindOf(agent('1', { sub: true })), kindOf(agent('2', { act: 'write' })), kindOf(null)]).toEqual(['worker', 'worker', 'visitor']);
    for (const size of [16.6, 21.6, 27, 32.4]) expect(crownFor(size) * size).toBeGreaterThanOrEqual(9);
  });

  it('gives every bee one of three names and keeps it', () => {
    expect([0, 0.5, 0.99].map((n, i) => beeName(`name ${i}`, () => n))).toEqual([...BEE_NAMES]);
    expect(beeName('name 0', () => 0.99)).toBe(BEE_NAMES[0]); // no second pick
  });

  it('follows the bees as they come and go', () => {
    const s = new Swarm();
    s.setAgents([agent('1', { file: 'a/x1.md' }), agent('2')], T0);
    s.noteChange({ path: 'b/y1.md', source: 'live' }, T0);
    for (let t = T0; t < T0 + 3000; t += 33) s.step(map, { x: 0, y: 0, k: 4 }, W, H, t, 33, false);
    expect(s.working().map((b) => [b.agent?.id ?? null, b.side])).toEqual([['1', null], ['2', null], [null, 'b/y1.md']]);
    expect(s.places(map, T0 + 3000).map((c) => c.rel).sort()).toEqual(['a/x1.md', 'b/y1.md']); // the one that only thinks is at no place
    s.setAgents([], T0 + 3000);
    expect(s.working().length).toBe(1);
  });
});

describe('queen bee', () => {
  const view = { x: (bounds.x0 + bounds.x1) / 2, y: (bounds.y0 + bounds.y1) / 2, k: 2 };
  const screen = (q: Queen): [number, number] => [(q.x - view.x) * view.k + W / 2, (q.y - view.y) * view.k + H / 2];
  const run = (q: Queen, area: string[], from: number, still = false): void => {
    for (let t = from; t < from + 6000; t += 33) q.step(map, area.map(cell), view, W, H, t, 33, still, false);
  };

  it('hovers off the hive when idle, and beside the bees while they work', () => {
    const q = new Queen();
    run(q, [], T0);
    const gap = (): number => Math.min(...map.cells.map((c) => Math.hypot(cellXY(c)[0] - q.x, cellXY(c)[1] - q.y))) * view.k;
    expect([q.watching, gap() > 10 * view.k]).toEqual([false, true]);
    const [x, y] = screen(q);
    expect(x > 0 && y > 0 && x < W && y < H).toBe(true);
    run(q, ['a/x1.md'], T0 + 6000);
    const [cx, cy] = cellXY(cell('a/x1.md'));
    const far = Math.hypot(q.x - cx, q.y - cy) * view.k;
    expect(q.watching).toBe(true);
    expect(far).toBeGreaterThan(60);
    expect(far).toBeLessThan(140);
    expect(Math.cos(q.angle - Math.atan2(cy - q.y, cx - q.x))).toBeGreaterThan(0.95); // looks at them
  });

  it('is simply there with reduced motion', () => {
    const q = new Queen();
    q.step(map, [], view, W, H, T0, 33, true, false);
    const at = [q.x, q.y];
    run(q, [], T0 + 33, true);
    expect([[q.x, q.y], q.gliding]).toEqual([at, false]);
  });

  it('says she is the Assistant, and is not one of the working bees', () => {
    const s = new Swarm();
    s.setAgents([agent('1', { file: 'a/x1.md' })], T0);
    s.step(map, view, W, H, T0, 33, true);
    let told: HeldBee | null = null;
    const c = new BeeCatcher((b) => (told = b));
    c.focus(QUEEN_ID);
    c.step(s, view, W, H, T0, { x: 1, y: 1 });
    expect(beeFacts(told!, T0)).toEqual({ title: 'Queen bee', facts: [['Who', 'The Assistant'], ['Now', 'Watching 1 bee']] });
    expect(beeFacts({ ...told!, watching: 0 }, T0).facts[1]).toEqual(['Now', 'Waiting for the next task']);
    expect(s.count().all).toBe(1);
  });
});

describe('the queen builds new cells', () => {
  const at = (rel: string, x = 0, folder = false) => ({ rel, folder, x, y: 0 });
  const made = (path: string) => ({ kind: 'created' as const, path, source: 'live' as const });
  const here = { x: 0, y: 0 };

  it('only for files announced as new that got a new cell', () => {
    const b = new Builds();
    b.appeared([at('start.md'), at('moved.md')], 0); // no announcement: there at start
    b.note({ kind: 'renamed', path: 'moved.md', from: 'old.md', source: 'live' }, 0);
    b.note({ ...made('old-list.md'), source: 'startup' }, 0);
    b.note({ kind: 'modified', path: 'start.md', source: 'live' }, 0);
    b.note(made('known.md'), 0); // announced, but its cell is not new
    expect(b.count).toBe(0);
    b.note(made('dir/new.md'), 10);
    b.appeared([at('dir', 0, true), at('dir/new.md')], 20); // the folder of a new file is built too
    expect(b.rels).toEqual(['dir', 'dir/new.md']);
    b.note({ kind: 'deleted', path: 'dir/new.md', source: 'live' }, 30);
    expect(b.rels).toEqual(['dir']);
  });

  it('flies there, draws walls then honey, and is done', () => {
    const b = new Builds();
    b.appeared([at('a.md', 100)], 0); // the cell may come before the announcement
    b.note(made('a.md'), 10);
    expect(b.step(10, here, 1)).toMatchObject({ x: 100, flown: 0, cells: 1 });
    expect(b.progress('a.md', 100)).toEqual({ walls: 0, honey: 0 });
    const arrive = 10 + 600;
    expect(b.step(arrive + 600, here, 1)?.flown).toBe(1);
    expect(b.progress('a.md', arrive + 600)).toEqual({ walls: 3, honey: 0 });
    expect(b.progress('a.md', arrive + 1400)).toEqual({ walls: 6, honey: 0.5 });
    expect(b.step(arrive + 1700, here, 1)).toBe(null);
    expect(b.progress('a.md', arrive + 1700)).toBe(null);
  });

  it('makes one visit for a burst, to the largest group, all done within 2.5 seconds', () => {
    const b = new Builds();
    const cells = [...Array.from({ length: 30 }, (_, i) => at(`n${i}.md`, i)), at('alone.md', 900)];
    for (const c of cells) b.note(made(c.rel), 0);
    b.appeared(cells, 0);
    expect(b.step(0, here, 1)!.x).toBeCloseTo(14.5);
    expect(b.visiting).toHaveLength(30);
    expect(b.progress('alone.md', 800)!.walls).toBeGreaterThan(0); // built without her
    b.step(515 + 2500, here, 1);
    expect(b.count).toBe(0);
  });

  it('takes the nearest first and never keeps a cell waiting over 3 seconds', () => {
    const b = new Builds();
    const cells = [at('far.md', 800), at('near.md', 50)];
    for (const c of cells) b.note(made(c.rel), 0);
    b.appeared(cells, 0);
    b.step(0, here, 1);
    expect(b.visiting).toEqual(['near.md']);
    expect(b.progress('far.md', 500)).toEqual({ walls: 0, honey: 0 });
    b.step(WAIT_MS, here, 1);
    expect(b.progress('far.md', WAIT_MS + 600)!.walls).toBe(3);
  });
});

describe('snap to action', () => {
  it('fits every place with room around it, inside the zoom limits', () => {
    const cells = ['a/x1.md', 'b/y5.md', 'a/x40.md'].map(cell);
    const v = fitPlaces(cells, bounds, W, H);
    for (const c of cells) {
      const [x, y] = cellXY(c);
      const [sx, sy] = [(x - v.x) * v.k + W / 2, (y - v.y) * v.k + H / 2];
      expect(Math.min(sx, sy, W - sx, H - sy)).toBeGreaterThanOrEqual(80);
    }
    const [lo, hi] = zoomRange(bounds, W, H);
    for (const some of [cells, [cells[0]], map.cells]) {
      const { k } = fitPlaces(some, bounds, W, H);
      expect(k >= lo && k <= hi).toBe(true);
    }
    expect(fitPlaces([cells[0]], bounds, W, H).k).toBeGreaterThan(fitPlaces(map.cells, bounds, W, H).k); // fewer places: closer
  });

  it('moves when the places change, at most every 2 seconds, and stays put when nothing happens', () => {
    const f = new Follower();
    const [one, two] = [[cell('a/x1.md')], [cell('b/y5.md')]];
    expect(f.next([], bounds, W, H, 0)).toBe(null);
    expect(f.next(one, bounds, W, H, 10)).not.toBe(null);
    expect(f.next(two, bounds, W, H, 500)).toBe(null); // too soon
    expect(f.next(two, bounds, W, H, 10 + SNAP_EVERY_MS)).toMatchObject({ x: cellXY(two[0])[0] });
    expect(f.next(two, bounds, W, H, 10_000)).toBe(null); // the same place
    expect(f.next([], bounds, W, H, 20_000)).toBe(null);
    f.reset(); // switched on again
    expect(f.next(two, bounds, W, H, 20_010)).not.toBe(null);
  });
});
