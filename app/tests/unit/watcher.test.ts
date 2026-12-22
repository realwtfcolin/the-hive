import { describe, it, expect, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { AppData } from '../../src/main/core/appdata';
import { SnapshotStore, hashOf } from '../../src/main/core/snapshots';
import { diffLines } from '../../src/main/core/diff';
import { FolderWatcher, looksPartial, type ChangeEvent } from '../../src/main/core/watcher';

const FAKE = path.resolve(__dirname, '../../scripts/fake-claude.mjs');
const tmp = (p: string): string => fs.mkdtempSync(path.join(os.tmpdir(), p));
const fake = (dir: string, ...args: string[]): void => {
  const r = spawnSync(process.execPath, [FAKE, dir, ...args]);
  if (r.status !== 0) throw new Error(String(r.stderr));
};
const treeHash = (dir: string): string => {
  const h = createHash('sha256');
  const walk = (d: string): void => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else h.update(path.relative(dir, p)).update(fs.readFileSync(p));
    }
  };
  walk(dir);
  return h.digest('hex');
};

const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach((f) => f()));

async function setup(rescanMs = 30_000) {
  const dir = tmp('hive-w-');
  const dataDir = tmp('hive-d-');
  fake(dir, 'init');
  const events: ChangeEvent[] = [];
  const store = new SnapshotStore(new AppData(dataDir));
  const w = new FolderWatcher({ root: dir, data: new AppData(dataDir), store, onEvent: (e) => events.push(e), rescanMs });
  await w.start();
  cleanups.push(() => {
    w.stop();
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  });
  const waitFor = async (pred: () => boolean, ms = 1000): Promise<number> => {
    const t0 = Date.now();
    while (!pred()) {
      if (Date.now() - t0 > ms) throw new Error('timeout; events=' + JSON.stringify(events.map((e) => e.kind + ':' + e.path)));
      await new Promise((r) => setTimeout(r, 10));
    }
    return Date.now() - t0;
  };
  return { dir, dataDir, events, store, w, waitFor };
}

describe('diff', () => {
  it('reports added and removed lines', () => {
    const d = diffLines('a\nb\nc', 'a\nB\nc\nd');
    expect(d.added).toBe(2);
    expect(d.removed).toBe(1);
    expect(d.lines.filter((l) => l.op === 'same').map((l) => l.text)).toEqual(['a', 'c']);
  });
  it('detects half-written frontmatter', () => {
    expect(looksPartial('a.md', '---\nname: a\ndesc')).toBe(true);
    expect(looksPartial('a.md', '---\nname: a\n---\n\nbody')).toBe(false);
    expect(looksPartial('a.txt', '---\nx')).toBe(false);
  });
});

describe('watcher with fake-claude', () => {
  it('create, edit, rename, delete produce correct events within 1 s', async () => {
    const s = await setup();
    const before = treeHash(s.dir);
    fake(s.dir, 'create', 'gamma');
    await s.waitFor(() => s.events.some((e) => e.kind === 'created' && e.path === 'gamma.md'));
    expect(treeHash(s.dir)).not.toBe(before); // fake-claude changed it; the watcher itself did not (see tree-hash test)
    fake(s.dir, 'edit', 'gamma');
    await s.waitFor(() => s.events.some((e) => e.kind === 'modified' && e.path === 'gamma.md'));
    const mod = s.events.find((e) => e.kind === 'modified')!;
    expect(mod.diffAvailable).toBe(true);
    expect(mod.diff!.added).toBeGreaterThan(0);
    expect(mod.diff!.removed).toBe(0);
    fake(s.dir, 'rename', 'gamma', 'delta');
    await s.waitFor(() => s.events.some((e) => e.kind === 'renamed'));
    const ren = s.events.find((e) => e.kind === 'renamed')!;
    expect([ren.from, ren.path]).toEqual(['gamma.md', 'delta.md']);
    fake(s.dir, 'delete', 'delta');
    await s.waitFor(() => s.events.some((e) => e.kind === 'deleted' && e.path === 'delta.md'));
    expect(s.events.map((e) => e.kind)).toEqual(['created', 'modified', 'renamed', 'deleted']);
    // create, edit, rename and delete of one file ends exactly where it started, so the tree hash is back to `before` (this used to assert "not equal", which could never hold)
    expect(treeHash(s.dir)).toBe(before);
  });

  it('partial write yields one event with the complete content', async () => {
    const s = await setup();
    const t0 = Date.now();
    const p = spawn(process.execPath, [FAKE, s.dir, 'partial', 'part']);
    cleanups.push(() => p.kill());
    await s.waitFor(() => s.events.some((e) => e.path === 'part.md'), 1500);
    expect(Date.now() - t0).toBeLessThan(1500);
    await new Promise((r) => setTimeout(r, 400));
    await s.w.idle();
    const ev = s.events.filter((e) => e.path === 'part.md');
    expect(ev.length).toBe(1);
    expect(ev[0].hash).toBe(hashOf(fs.readFileSync(path.join(s.dir, 'part.md'), 'utf8')));
  });

  it('burst of 500 files is all reported within 1 s of the writes finishing', async () => {
    const s = await setup();
    fake(s.dir, 'burst', '500');
    const ms = await s.waitFor(() => s.events.filter((e) => e.kind === 'created').length >= 500, 1000);
    expect(ms).toBeLessThan(1000);
    expect(new Set(s.events.map((e) => e.path)).size).toBe(500);
  });

  it('no events when content is unchanged (touch only)', async () => {
    const s = await setup();
    const f = path.join(s.dir, 'alpha.md');
    const t = new Date(Date.now() + 5000);
    fs.utimesSync(f, t, t);
    await new Promise((r) => setTimeout(r, 500));
    await s.w.idle();
    expect(s.events).toEqual([]);
  });

  it('safety rescan catches a change the watcher missed', async () => {
    const s = await setup(300);
    s.w['watcher']?.close();
    fake(s.dir, 'create', 'late');
    await s.waitFor(() => s.events.some((e) => e.path === 'late.md' && e.source === 'rescan'), 1500);
  });

  it('startup compares to the saved baseline', async () => {
    const s = await setup();
    s.w.stop();
    fake(s.dir, 'create', 'offline');
    fs.appendFileSync(path.join(s.dir, 'alpha.md'), '\nchanged while closed\n');
    const events: ChangeEvent[] = [];
    const w2 = new FolderWatcher({ root: s.dir, data: new AppData(s.dataDir), store: s.store, onEvent: (e) => events.push(e) });
    const startup = await w2.start();
    w2.stop();
    expect(startup.map((e) => e.kind + ':' + e.path).sort()).toEqual(['created:offline.md', 'modified:alpha.md']);
    expect(startup.every((e) => e.source === 'startup')).toBe(true);
    expect(startup.find((e) => e.path === 'alpha.md')!.diffAvailable).toBe(true);
  });

  it('watching never changes the watched folder (tree hash)', async () => {
    const s = await setup();
    const before = treeHash(s.dir);
    await new Promise((r) => setTimeout(r, 300));
    await s.w.idle();
    expect(treeHash(s.dir)).toBe(before);
  });
});

describe('folder structure changes', () => {
  it('signals a deleted empty folder and reports files of a folder moved away', async () => {
    const dir = tmp('hive-w-');
    const dataDir = tmp('hive-d-');
    const away = tmp('hive-a-');
    fs.mkdirSync(path.join(dir, 'empty'));
    fs.mkdirSync(path.join(dir, 'full'));
    fs.writeFileSync(path.join(dir, 'full', 'a.md'), 'a');
    const events: ChangeEvent[] = [];
    let structure = 0;
    const data = new AppData(dataDir);
    const w = new FolderWatcher({ root: dir, data, store: new SnapshotStore(data), onEvent: (e) => events.push(e), onStructure: () => structure++ });
    await w.start();
    cleanups.push(() => {
      w.stop();
      [dir, dataDir, away].forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
    });
    const until = async (pred: () => boolean): Promise<void> => {
      for (let i = 0; i < 200 && !pred(); i++) await new Promise((r) => setTimeout(r, 10));
      expect(pred()).toBe(true);
    };
    fs.rmdirSync(path.join(dir, 'empty'));
    await until(() => structure > 0);
    fs.renameSync(path.join(dir, 'full'), path.join(away, 'full'));
    await until(() => events.some((e) => e.kind === 'deleted' && e.path === 'full/a.md'));
  });
});

describe('snapshot store, many writes at once', () => {
  // R4 fix: a burst writes snapshots in parallel. Each put() used to load its own copy of the index (the last one won, entries were lost) and rewrote the index every time.
  it('keeps every snapshot of a parallel burst and saves the index once flushed', async () => {
    const d = tmp('hive-p-');
    cleanups.push(() => fs.rmSync(d, { recursive: true, force: true }));
    const store = new SnapshotStore(new AppData(d));
    const texts = Array.from({ length: 200 }, (_v, i) => 'note number ' + i);
    const hashes = await Promise.all(texts.map((x) => store.put(x, 1000)));
    await store.flush();
    expect(await store.count()).toBe(200);
    const again = new SnapshotStore(new AppData(d));
    expect(await again.count()).toBe(200);
    expect(await again.get(hashes[137])).toBe('note number 137');
  });
});

describe('retention', () => {
  it('evicts oldest first when over the size cap, and by age', async () => {
    const d = tmp('hive-r-');
    cleanups.push(() => fs.rmSync(d, { recursive: true, force: true }));
    const store = new SnapshotStore(new AppData(d), { maxBytes: 25, maxAgeMs: 1000 * 86_400_000 });
    const h1 = await store.put('a'.repeat(10), 1000);
    const h2 = await store.put('b'.repeat(10), 2000);
    const h3 = await store.put('c'.repeat(10), 3000);
    expect(await store.prune(4000)).toEqual([h1]);
    expect(await store.get(h1)).toBeNull();
    expect(await store.get(h2)).toBe('b'.repeat(10));
    expect(await store.count()).toBe(2);
    const aged = new SnapshotStore(new AppData(d), { maxBytes: 1e9, maxAgeMs: 1000 });
    // now 3200, max age 1000: h2 (time 2000) is 1200 old and goes; h3 (time 3000) is 200 old and stays (the limit used to be 1500, which kept h2)
    expect(await aged.prune(3200)).toEqual([h2]);
    expect(await aged.get(h3)).toBe('c'.repeat(10));
  });
});
