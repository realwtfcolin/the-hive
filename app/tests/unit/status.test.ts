// V1.6.0: the "Status now" list, which bee each kind gets, the queen's place, and snap to action.
import { describe, expect, it, vi } from 'vitest';
import type { AgentWork } from '../../src/renderer/app/types';
import { BEE_NAMES, beeName, crownFor, kindOf } from '../../src/renderer/honey/bee-kinds';
import { Builds, WAIT_MS } from '../../src/renderer/honey/build';
import { CLOSE_UP_MS, CloseUp } from '../../src/renderer/honey/close-up';
import { BeeCatcher, type HeldBee } from '../../src/renderer/honey/bee-catch';
import { zoomRange } from '../../src/renderer/honey/limits';
import { place } from '../../src/renderer/honey/placement';
import { ORBIT_MS, Queen, QUEEN_ID } from '../../src/renderer/honey/queen';
import { coreCells, CYCLE_MS, idleAt } from '../../src/renderer/honey/queen-idle';
import { bubbleSpot, GAP_MS, LINES, SHOWN_MS, Talker } from '../../src/renderer/honey/queen-talk';
import { labelSpot } from '../../src/renderer/honey/label-spot';
import { fitPlaces, Follower, queenView, SNAP_EVERY_MS } from '../../src/renderer/honey/snap';
import { Swarm } from '../../src/renderer/honey/swarm';
import { beeFacts } from '../../src/renderer/panes/BeeCard';
import { buildHoneycomb, cellXY, HEX_SIZE, pixelToAxial, type HexCell } from '../../src/renderer/panes/honeycomb-layout';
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

  it('rests at the core of the hive when idle, and hovers beside the bees while they work', () => {
    const q = new Queen();
    run(q, [], T0);
    const [mx, my] = cellXY(coreCells(map)[0]);
    const [x, y] = screen(q);
    expect(x > 0 && y > 0 && x < W && y < H).toBe(true);
    expect([q.watching, q.laying, Math.hypot(q.x - mx, q.y - my) < HEX_SIZE * 3]).toEqual([false, true, true]);
    run(q, ['a/x1.md'], T0 + 6000);
    const [cx, cy] = cellXY(cell('a/x1.md'));
    const far = Math.hypot(q.x - cx, q.y - cy) * view.k;
    expect([q.watching, q.laying]).toEqual([true, false]);
    expect(far).toBeGreaterThan(60);
    expect(far).toBeLessThan(140);
  });

  it('spends well over half of her idle time laying at the core', () => {
    const [mx, my] = cellXY(coreCells(map)[0]);
    let [lay, near, all] = [0, 0, 0];
    for (let t = 0; t < CYCLE_MS * 3; t += 100) {
      const at = idleAt(map, t);
      all++;
      if (at.act === 'lay') lay++;
      if (Math.hypot(at.x - mx, at.y - my) < HEX_SIZE * 3) near++;
    }
    expect(lay / all).toBeGreaterThan(0.55);
    expect(near / all).toBeGreaterThan(0.85);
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

  it('circles her area while bees work', () => {
    for (const area of [['a/x1.md']]) {
      const q = new Queen();
      const cells = area.map(cell);
      const mid = [0, 1].map((i) => cells.reduce((n, c) => n + cellXY(c)[i], 0) / cells.length);
      const quarters = new Set<string>();
      for (let t = T0; t < T0 + ORBIT_MS * 1.2; t += 33) {
        q.step(map, area.map(cell), view, W, H, t, 33, false, false);
        quarters.add(`${q.x > mid[0]} ${q.y > mid[1]}`);
      }
      expect(quarters.size).toBe(4);
      expect(q.gliding).toBe(true);
    }
  });

  it('walks a bee about on its cell and marks the cell, read or written', () => {
    for (const act of ['read', 'write'] as const) {
      const s = new Swarm();
      const near = { ...view, x: cellXY(cell('a/x1.md'))[0], y: cellXY(cell('a/x1.md'))[1], k: 6 };
      s.setAgents([agent('1', { file: 'a/x1.md', act })], T0);
      const seen = new Set<string>();
      let moved = 0;
      for (let t = T0; t < T0 + 12_000; t += 33) {
        s.step(map, near, W, H, t, 33, false);
        const b = s.bees.get('1')!;
        if (!b.walking) continue;
        if (b.moving) moved++;
        seen.add(`${Math.round(b.x)} ${Math.round(b.y)}`);
        const [x, y] = cellXY(cell('a/x1.md'));
        expect(Math.hypot(b.x - x, b.y - y)).toBeLessThan(HEX_SIZE);
        expect(Math.abs(b.y - y)).toBeGreaterThan(HEX_SIZE * 0.5); // clear of the name
      }
      expect(seen.size).toBeGreaterThan(5);
      expect(moved).toBeGreaterThan(50);
      expect(s.marks(map, T0 + 1000)).toEqual([{ cell: cell('a/x1.md'), writing: act === 'write' }]);
    }
  });
});

describe('centred labels, camera on the idle queen, queen messages (V1.6.6)', () => {
  const group = (at: Array<[number, number]>): HexCell[] => at.map(([q, r]) => ({ ...map.cells[0], q, r }));
  const spotIn = (cells: HexCell[]) => {
    const spot = labelSpot(cells)!;
    const [x, y] = cellXY(spot.cell);
    const [px, py] = [x + spot.dx, y + spot.dy];
    return { px, py, on: cells.some((c) => `${c.q},${c.r}` === pixelToAxial(px, py).join(',')) };
  };
  const hexagon = group([[0, 0], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]);

  it('puts a group name in the middle of a compact, L-shaped, ring-shaped and split group', () => {
    const middle = spotIn(hexagon);
    expect([Math.abs(middle.px) < 0.01, Math.abs(middle.py) < 0.01, middle.on]).toEqual([true, true, true]);
    const ell = group([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [0, 1], [0, 2], [0, 3], [0, 4]]);
    expect(spotIn(ell).on).toBe(true);
    const ring = group([[2, 0], [2, -1], [2, -2], [1, -2], [0, -2], [-1, -1], [-2, 0], [-2, 1], [-2, 2], [-1, 2], [0, 2], [1, 1]]);
    expect(spotIn(ring).on).toBe(true);
    const split = spotIn([...hexagon, ...group([[20, 0], [21, 0]])]);
    expect([Math.abs(split.px) < 0.01, Math.abs(split.py) < 0.01, split.on]).toEqual([true, true, true]); // on the larger part
  });

  it('eases the camera onto the idle queen, then holds still; jumps with reduced motion', () => {
    const [x, y] = cellXY(cell('a/x1.md'));
    const q = { x, y };
    let view = { x: 0, y: 0, k: 1 };
    expect(queenView(q, view, bounds, W, H, 33, false)!.k).toBeGreaterThan(view.k);
    for (let i = 0; i < 600; i++) view = queenView(q, view, bounds, W, H, 33, false) ?? view;
    expect(Math.hypot(view.x - x, view.y - y) * view.k).toBeLessThan(25);
    expect(queenView(q, view, bounds, W, H, 33, false)).toBeNull();
    expect(queenView(q, { x: 0, y: 0, k: 1 }, bounds, W, H, 33, true)).toMatchObject(q);
  });

  it('says a short line now and then, for five seconds, without repeating the last few', () => {
    const all = Object.values(LINES).flat();
    expect(new Set(all).size).toBeGreaterThanOrEqual(40);
    expect(all.every((l) => l.split(' ').length <= 8)).toBe(true);
    const talker = new Talker(() => 0);
    const heard: Array<{ text: string; since: number }> = [];
    for (let now = 0; now < GAP_MS * 12; now += 500) {
      const said = talker.step(now, 'lay');
      if (!said) continue;
      expect(now - said.since).toBeLessThan(SHOWN_MS);
      if (heard.at(-1) !== said) heard.push(said);
    }
    expect(heard.length).toBeGreaterThan(8);
    for (let i = 1; i < heard.length; i++) {
      expect(heard[i].since - heard[i - 1].since).toBeGreaterThanOrEqual(GAP_MS);
      expect(heard.slice(Math.max(0, i - 6), i).map((h) => h.text)).not.toContain(heard[i].text);
    }
    expect(bubbleSpot(100, 500, 400, W, H, [[0, 0, W, H]])).toBeNull();
    expect(bubbleSpot(100, 500, 400, W, H, [])).not.toBeNull();
  });
});

describe('the camera close-up on the queen (V1.6.4)', () => {
  const view = { x: 1, y: 2, k: 2 };
  const look = (built: string[], others: string[] = []) => ({ built: built.map(cell), others: () => others.map(cell), view, bounds, w: W, h: H });

  it('zooms in while she builds, then goes back, or to the other work', () => {
    const c = new CloseUp();
    expect(c.step(T0, look([]))).toBeNull();
    expect(c.step(T0 + 10, look(['a/x1.md']))).toEqual(fitPlaces([cell('a/x1.md')], bounds, W, H));
    expect(c.step(T0 + 500, look(['a/x1.md']))).toBeNull();
    expect(c.step(T0 + 2000, look([]))).toEqual(view);
    expect(c.active).toBe(false);
    expect(c.seen('a/x1.md', T0 + 2100)).toBe(true);
    c.step(T0 + 3000, look(['a/x2.md']));
    expect(c.step(T0 + 5000, look([], ['b/y1.md']))).toEqual(fitPlaces([cell('b/y1.md')], bounds, W, H));
  });

  it('gives a burst one close-up, and never longer than the limit', () => {
    const c = new CloseUp();
    expect(c.step(T0, look(['a/x1.md', 'a/x2.md', 'a/x3.md']))).not.toBeNull();
    for (let t = 100; t < CLOSE_UP_MS; t += 100) expect(c.step(T0 + t, look([`a/x${4 + (t % 5)}.md`]))).toBeNull();
    expect(c.step(T0 + CLOSE_UP_MS, look(['a/x9.md']))).toEqual(view);
    expect(c.step(T0 + CLOSE_UP_MS + 100, look(['a/x9.md']))).toBeNull();
    c.cancel();
    expect(c.active).toBe(false);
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

  it('sits in the middle of the tile and spins faster until the cell is full, then eases out', () => {
    const b = new Builds();
    const q = new Queen();
    const view = { x: 0, y: 0, k: 1 };
    const empty = { cells: [], byRel: new Map() } as never;
    b.note(made('a.md'), 0);
    b.appeared([at('a.md', 100)], 0);
    const turns: number[] = [];
    let last = NaN;
    let t = 0;
    for (; t < 4000; t += 100) {
      const job = b.step(t, q, 1);
      if (!job) break;
      q.step(empty, [], view, 800, 600, t, 100, false, false, job);
      if (job.turned > 0) {
        expect([q.x, q.y]).toEqual([100, 0]);
        turns.push(q.angle - last);
        last = q.angle;
      }
    }
    const steps = turns.slice(1);
    expect(steps.length).toBeGreaterThan(8);
    steps.slice(1).forEach((d, i) => expect(d).toBeGreaterThan(steps[i]));
    q.step(empty, [cell('a/x1.md')], view, 800, 600, t, 33, false, false);
    expect(q.angle).toBeGreaterThan(last); // still turning the same way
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
  it('is on at every start, also after it was switched off', async () => {
    const first = await import('../../src/renderer/honey/snap');
    first.saveSnap(false);
    expect(first.savedSnap()).toBe(false); // off for as long as the app stays open
    vi.resetModules(); // the app is opened again
    expect((await import('../../src/renderer/honey/snap')).savedSnap()).toBe(true);
  });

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
