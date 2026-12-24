// V1.8.5: real file operations on a temp folder, through the watcher into the carry and build plans the map uses.
import { afterEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { AppData } from '../../src/main/core/appdata';
import { SnapshotStore } from '../../src/main/core/snapshots';
import { FolderWatcher, type ChangeEvent } from '../../src/main/core/watcher';
import { Builds, HOLD_MS } from '../../src/renderer/honey/build';
import { Carries, CARRY_MS, LIFT, SET } from '../../src/renderer/honey/carry';

const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach((f) => f()));
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const body = (n: number): string => Array.from({ length: 8 }, (_, i) => `note ${n} line ${i}`).join('\n');

async function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-mv-'));
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-mvd-'));
  const at = (rel: string): string => path.join(dir, rel);
  const write = (rel: string, text: string): void => {
    fs.mkdirSync(path.dirname(at(rel)), { recursive: true });
    fs.writeFileSync(at(rel), text);
  };
  const move = (from: string, to: string): void => {
    fs.mkdirSync(path.dirname(at(to)), { recursive: true });
    fs.renameSync(at(from), at(to));
  };
  for (let i = 1; i <= 8; i++) write(`a/n${i}.md`, body(i));
  const events: ChangeEvent[] = [];
  const w = new FolderWatcher({ root: dir, data: new AppData(data), store: new SnapshotStore(new AppData(data)), onEvent: (e) => events.push(e), rescanMs: 600_000 });
  await w.start();
  cleanups.push(() => {
    w.stop();
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(data, { recursive: true, force: true });
  });
  /** Long enough for the debounce and the stable read. */
  const settle = async (): Promise<void> => {
    await wait(700);
    await w.idle();
  };
  const kinds = (): string[] => events.map((e) => (e.kind === 'renamed' ? `${e.from}>${e.path}` : `${e.kind}${e.twin ? '(twin)' : ''} ${e.path}`)).sort();
  return { at, write, move, events, settle, kinds };
}

/** What the map does with the events: does the queen go anywhere, and what is carried. */
function map(events: ChangeEvent[]) {
  const builds = new Builds();
  const carries = new Carries<number>();
  for (const e of events) {
    builds.note(e, 0);
    if (e.kind === 'renamed') carries.note(e.from!, e.path, 0);
    if (e.kind === 'created') builds.appeared([{ rel: e.path, folder: false, x: 0, y: 0 }], 0);
  }
  for (const e of events) if (e.kind === 'renamed') carries.lost(e.from!, { x: 0, y: 0, look: 0 }, 0);
  carries.plan(0, () => ({ x: 100, y: 0, look: 0, exact: true }), false);
  const carried = carries.list.flatMap((c) => c.items.map((i) => `${i.from}>${i.to}`)).sort();
  return { builds, carries, carried };
}

describe('real moves', () => {
  it('a move command and a rename', async () => {
    const f = await setup();
    f.move('a/n1.md', 'b/n1.md');
    f.move('a/n2.md', 'a/two.md');
    await f.settle();
    expect(f.kinds()).toEqual(['a/n1.md>b/n1.md', 'a/n2.md>a/two.md']);
    const m = map(f.events);
    expect(m.carried).toEqual(['a/n1.md>b/n1.md', 'a/n2.md>a/two.md']);
    expect(m.builds.count).toBe(0);
  });

  for (const [name, text] of [['unchanged', body(1)], ['with a small edit', body(1) + '\nadded']] as const) {
    it(`write the new file, then delete the old one, ${name}`, async () => {
      const f = await setup();
      f.write('b/n1.md', text);
      await f.settle();
      expect(f.kinds()).toEqual(['created(twin) b/n1.md']);
      const before = map(f.events);
      expect(before.builds.step(HOLD_MS - 1, { x: 0, y: 0 }, 1)).toBeNull(); // she does not set off yet
      fs.rmSync(f.at('a/n1.md'));
      await f.settle();
      expect(f.kinds()).toEqual(['a/n1.md>b/n1.md', 'created(twin) b/n1.md']);
      const m = map(f.events);
      expect(m.carried).toEqual(['a/n1.md>b/n1.md']);
      expect(m.builds.count).toBe(0);
    });
  }

  it('write under a new name with a small edit, then delete: she waits', async () => {
    const f = await setup();
    f.write('b/other.md', body(1) + '\nadded');
    await f.settle();
    expect(f.kinds()).toEqual(['created(twin) b/other.md']);
    expect(map(f.events).builds.step(HOLD_MS - 1, { x: 0, y: 0 }, 1)).toBeNull();
    fs.rmSync(f.at('a/n1.md'));
    await f.settle();
    const m = map(f.events);
    expect(m.carried).toEqual(['a/n1.md>b/other.md']);
    expect(m.builds.count).toBe(0);
  });

  it('a slow move over two batches: delete first', async () => {
    const f = await setup();
    fs.rmSync(f.at('a/n1.md'));
    await f.settle();
    await wait(1500);
    f.write('b/n1.md', body(1));
    await f.settle();
    expect(map(f.events).carried).toEqual(['a/n1.md>b/n1.md']);
    expect(map(f.events).builds.count).toBe(0);
  });

  it('a move with a small edit, in one batch', async () => {
    const f = await setup();
    f.move('a/n1.md', 'b/n1.md');
    fs.appendFileSync(f.at('b/n1.md'), '\nadded');
    await f.settle();
    expect(f.kinds()).toEqual(['a/n1.md>b/n1.md']);
  });

  it('many files at once, one by one and as a folder', async () => {
    const f = await setup();
    for (let i = 1; i <= 4; i++) f.move(`a/n${i}.md`, `b/n${i}.md`);
    await f.settle();
    expect(map(f.events).carried).toHaveLength(4);
    f.events.length = 0;
    f.move('a', 'c');
    await f.settle();
    expect(map(f.events).carried).toEqual([5, 6, 7, 8].map((i) => `a/n${i}.md>c/n${i}.md`));
    expect(map(f.events).builds.count).toBe(0);
  });

  it('a renamed folder: its own new tile waits for the bee too', async () => {
    const f = await setup();
    f.move('a', 'c');
    await f.settle();
    const { carries } = map(f.events);
    carries.opened('c', 0);
    carries.opened('other', 0); // nothing is moving into it
    expect(carries.hidden(0)).toContain('c');
    expect(carries.hidden(0)).not.toContain('other');
    expect(carries.hidden(CARRY_MS * SET)).toEqual([]);
  });

  it('a real new file and a copy still get the queen', async () => {
    const f = await setup();
    f.write('b/fresh.md', 'something else entirely');
    f.write('b/n1.md', body(1));
    await f.settle();
    expect(f.kinds()).toEqual(['created b/fresh.md', 'created(twin) b/n1.md']);
    const m = map(f.events);
    expect(m.carried).toEqual([]);
    expect(m.builds.count).toBe(2);
    expect(m.builds.step(0, { x: 0, y: 0 }, 1)?.cells).toBe(2);
    expect(m.builds.progress('b/n1.md', HOLD_MS - 1)?.walls).toBe(0);
    m.builds.step(HOLD_MS, { x: 0, y: 0 }, 1);
    expect(m.builds.step(HOLD_MS + 10, { x: 0, y: 0 }, 1)).not.toBeNull();
  });

  it('a second move while the first is being carried goes on to the newest place', async () => {
    const f = await setup();
    f.move('a/n1.md', 'b/n1.md');
    await f.settle();
    f.move('b/n1.md', 'c/n1.md');
    await f.settle();
    const c = new Carries<number>();
    const find = (): { x: number; y: number; look: number; exact: boolean } => ({ x: 100, y: 0, look: 0, exact: true });
    const [one, two] = f.events.filter((e) => e.kind === 'renamed');
    c.lost(one.from!, { x: 0, y: 0, look: 0 }, 0);
    c.note(one.from!, one.path, 0);
    c.plan(0, find, false);
    const mid = CARRY_MS * (LIFT[1] + 0.1);
    c.lost(two.from!, { x: 100, y: 0, look: 0 }, mid);
    c.note(two.from!, two.path, mid);
    c.plan(mid, find, false);
    expect(c.list.flatMap((x) => x.items.map((i) => `${i.from}>${i.to}`))).toEqual(['a/n1.md>c/n1.md']);
    expect(c.hidden(mid)).toEqual(['c/n1.md']);
    expect(c.hidden(mid + CARRY_MS * SET)).toEqual([]);
  });

  it('cannot be sure: two equal candidates, or too much changed', async () => {
    const f = await setup();
    f.move('a/n1.md', 'b/x.md');
    fs.copyFileSync(f.at('b/x.md'), f.at('b/y.md'));
    f.move('a/n2.md', 'b/n2.md');
    f.write('b/n2.md', 'all of it rewritten');
    await f.settle();
    expect(f.events.filter((e) => e.kind === 'renamed')).toEqual([]);
    expect(map(f.events).builds.count).toBe(3);
  });
});
