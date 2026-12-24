// Live watcher for one folder: debounce, stable-read, 30 s safety rescan, baseline, change events with diffs.
// Read-only on the watched folder (only ro-fs); all state is kept in the app data folder.
import * as path from 'node:path';
import type { FSWatcher } from 'node:fs';
import type { AppData } from './appdata';
import { diffLines, type DiffResult } from './diff';
import { alike, OTHER_NAME, pairEdited, pairMoves, SAME_NAME } from './moves';
import * as rofs from './ro-fs';
import { hashOf, loadBaseline, saveBaseline, type Baseline, type FileRecord, type SnapshotStore } from './snapshots';

export type ChangeKind = 'created' | 'modified' | 'deleted' | 'renamed';
export interface ChangeEvent {
  kind: ChangeKind;
  /** Path relative to the watched root, forward slashes. */
  path: string;
  /** Previous path (renamed only). */
  from?: string;
  hash?: string;
  size?: number;
  time: number;
  source: 'live' | 'rescan' | 'startup';
  diff?: DiffResult;
  /** Created only: a file like this one is still there, so this may be the first half of a move. */
  twin?: boolean;
  /** False when the old content is unknown (startup change found by size/mtime/hash only). */
  diffAvailable: boolean;
}

export interface WatcherOptions {
  root: string;
  data: AppData;
  store: SnapshotStore;
  onEvent: (e: ChangeEvent) => void;
  /** Something was added, removed or renamed (folders too, even empty ones): the tree is stale. */
  onStructure?: () => void;
  debounceMs?: number;
  stableMs?: number;
  rescanMs?: number;
}

const SKIP_DIRS = new Set(['node_modules', '.git']);
const TEXT_EXT = /\.(md|markdown|txt|json|jsonc|ya?ml|toml|mjs|cjs|js|ts|tsx|css|html|sh|ps1)$/i;
const MAX_HASH_BYTES = 8 * 1024 * 1024;
const CONCURRENCY = 256;   // R4 fix: was 64; a 500-file burst waits one 50 ms stability check per wave of files
const MAX_ATTEMPTS = 6;

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const toRel = (root: string, abs: string): string => path.relative(root, abs).split(path.sep).join('/');

/** A markdown file whose frontmatter was opened but not yet closed: a half-written note. */
export function looksPartial(rel: string, text: string): boolean {
  if (!/\.md$/i.test(rel) || !text.startsWith('---')) return false;
  return !/^---\s*$/m.test(text.slice(3).replace(/^[^\n]*\n/, '\n'));
}

async function walk(root: string, dirAbs: string, out: Map<string, { size: number; mtimeMs: number }>): Promise<void> {
  let entries;
  try {
    entries = await rofs.readdir(dirAbs);
  } catch {
    return;
  }
  for (const e of entries) {
    const abs = path.join(dirAbs, e.name);
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) await walk(root, abs, out);
    } else if (e.isFile()) {
      try {
        const s = await rofs.stat(abs);
        out.set(toRel(root, abs), { size: s.size, mtimeMs: s.mtimeMs });
      } catch {
        /* vanished between readdir and stat */
      }
    }
  }
}

export class FolderWatcher {
  private known: Baseline = {};
  private pending = new Set<string>();
  private lost: Array<{ rel: string; rec: FileRecord; at: number }> = []; // just gone: may still turn up elsewhere
  private readonly moveMs = 5_000;
  private born: Array<{ rel: string; rec: FileRecord; at: number }> = []; // just created: the old one may go next
  private moved = false;
  private timer: NodeJS.Timeout | null = null;
  private rescanTimer: NodeJS.Timeout | null = null;
  private watcher: FSWatcher | null = null;
  private chain: Promise<void> = Promise.resolve();
  private stopped = false;
  private readonly debounceMs: number;
  private readonly stableMs: number;
  private readonly rescanMs: number;

  constructor(private readonly o: WatcherOptions) {
    this.debounceMs = o.debounceMs ?? 100;
    this.stableMs = o.stableMs ?? 50;
    this.rescanMs = o.rescanMs ?? 30_000;
  }

  /** Loads the baseline, compares it to the disk (startup events), then starts live watching. */
  async start(): Promise<ChangeEvent[]> {
    const baseline = await loadBaseline(this.o.data, this.o.root);
    this.known = baseline ?? {};
    const startup = await this.enqueue(async () => this.compare('startup', !baseline));
    try {
      this.watcher = rofs.watch(this.o.root, { recursive: true }, (ev, name) => {
        if (ev === 'rename' && !(name && String(name).split(/[\\/]/).some((p) => SKIP_DIRS.has(p)))) this.moved = true;
        if (name) this.pending.add(path.join(this.o.root, String(name)));
        else this.pending.add(this.o.root);
        this.schedule();
      });
      this.watcher.on('error', () => undefined);
    } catch {
      /* watch unavailable: the safety rescan still covers changes */
    }
    this.rescanTimer = setInterval(() => void this.enqueue(() => this.compare('rescan', false)), this.rescanMs);
    this.rescanTimer.unref?.();
    return startup;
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.rescanTimer) clearInterval(this.rescanTimer);
    this.watcher?.close();
  }

  /** Resolves when everything queued so far has been processed (used by tests). */
  idle(): Promise<void> {
    return this.chain;
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(fn);
    this.chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private schedule(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      const batch = [...this.pending];
      this.pending.clear();
      const moved = this.moved;
      this.moved = false;
      void this.enqueue(async () => {
        await this.live(batch);
        if (moved && !this.stopped) this.o.onStructure?.();
      });
    }, this.debounceMs);
  }

  private async live(abs: string[]): Promise<void> {
    if (this.stopped) return;
    const rels = new Set<string>();
    // R4 fix: the paths of a burst are looked at 64 at a time, not one stat after another (500 files = 500 awaited stats in a row before the first file was read)
    const kinds = new Map<string, boolean>();
    const gone = new Set<string>();
    const todo = abs.filter((a) => !toRel(this.o.root, a).split('/').some((p) => SKIP_DIRS.has(p)));
    for (let i = 0; i < todo.length; i += 64) {
      await Promise.all(todo.slice(i, i + 64).map(async (a) => {
        try { kinds.set(a, (await rofs.stat(a)).isDirectory()); } catch { gone.add(a); }
      }));
    }
    for (const a of abs) {
      const rel = toRel(this.o.root, a);
      if (rel.split('/').some((p) => SKIP_DIRS.has(p))) continue;
      const isDir = kinds.get(a) === true;
      if (isDir) {
        const found = new Map<string, { size: number; mtimeMs: number }>();
        await walk(this.o.root, a, found);
        found.forEach((_v, k) => rels.add(k));
        const prefix = rel ? rel + '/' : '';
        Object.keys(this.known).forEach((k) => k.startsWith(prefix) && rels.add(k));
      } else {
        rels.add(rel);
        // A folder that was moved away or deleted reports only itself: check every file known under it.
        if (gone.has(a)) Object.keys(this.known).forEach((k) => k.startsWith(rel + '/') && rels.add(k));
      }
    }
    await this.process(rels, 'live', false);
  }

  private async compare(source: 'rescan' | 'startup', silent: boolean): Promise<ChangeEvent[]> {
    const disk = new Map<string, { size: number; mtimeMs: number }>();
    await walk(this.o.root, this.o.root, disk);
    const rels = new Set<string>(Object.keys(this.known));
    disk.forEach((_v, k) => rels.add(k));
    return this.process(rels, source, silent);
  }

  private async stableRead(rel: string): Promise<{ rec: FileRecord; text: string | null } | null> {
    const abs = path.join(this.o.root, rel);
    let last: { rec: FileRecord; text: string | null } | null = null;
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      let s1;
      try {
        s1 = await rofs.stat(abs);
        if (!s1.isFile()) return null;
        const isText = TEXT_EXT.test(rel) && s1.size <= rofs.MAX_TEXT_BYTES;
        let text: string | null = null;
        let hash: string;
        if (isText) {
          text = (await rofs.readText(abs)).text;
          hash = hashOf(text);
        } else if (s1.size <= MAX_HASH_BYTES) hash = hashOf(await rofs.readFile(abs));
        else hash = hashOf(`${s1.size}:${s1.mtimeMs}`);
        last = { rec: { hash, size: s1.size, mtimeMs: s1.mtimeMs }, text };
        const partial = text !== null && looksPartial(rel, text);
        await sleep(partial ? 150 : this.stableMs);
        const s2 = await rofs.stat(abs);
        if (s2.size === s1.size && s2.mtimeMs === s1.mtimeMs && !partial) return last;
      } catch {
        return last; // vanished or locked: report what we have, a later event corrects it
      }
    }
    return last;
  }

  /** Is there a known file with this content, or one much like it (under another name: nearly the same)? `few`: not a burst. */
  private async hasTwin(c: { rel: string; rec: FileRecord; text: string | null }, few: boolean): Promise<boolean> {
    const name = path.posix.basename(c.rel);
    for (const [rel, rec] of Object.entries(this.known)) {
      if (rel === c.rel) continue;
      if (rec.size > 0 && rec.hash === c.rec.hash) return true;
      if (c.text === null) continue;
      // Under another name only files of the same kind and about the same size are read.
      const same = path.posix.basename(rel) === name;
      if (!same && (!few || path.posix.extname(rel) !== path.posix.extname(name) || Math.abs(rec.size - c.rec.size) > c.rec.size / 4)) continue;
      const old = await this.o.store.get(rec.hash);
      if (old !== null && alike(old, c.text) >= (same ? SAME_NAME : OTHER_NAME)) return true;
    }
    return false;
  }

  private async process(rels: Set<string>, source: ChangeEvent['source'], silent: boolean): Promise<ChangeEvent[]> {
    const list = [...rels];
    const created: { rel: string; rec: FileRecord; text: string | null }[] = [];
    const modified: { rel: string; rec: FileRecord; text: string | null }[] = [];
    const deleted: { rel: string; rec: FileRecord }[] = [];
    const touched = new Map<string, FileRecord>();
    let cursor = 0;
    const worker = async (): Promise<void> => {
      while (cursor < list.length) {
        const rel = list[cursor++];
        const prev = this.known[rel];
        let st;
        try {
          st = await rofs.stat(path.join(this.o.root, rel));
          if (!st.isFile()) st = undefined;
        } catch {
          st = undefined;
        }
        if (!st) {
          if (prev) deleted.push({ rel, rec: prev });
          continue;
        }
        if (prev && prev.size === st.size && prev.mtimeMs === st.mtimeMs) continue;
        const read = await this.stableRead(rel);
        if (!read) continue;
        if (prev && prev.hash === read.rec.hash) {
          touched.set(rel, read.rec); // mtime moved, content did not: no event
          continue;
        }
        (prev ? modified : created).push({ rel, ...read });
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, list.length) }, worker));

    const events: ChangeEvent[] = [];
    const now = Date.now();
    const remaining = [...created];
    // Move or rename = a file that went and a new one with the same content, in this batch or a few seconds before.
    const back = new Set(created.map((c) => c.rel)); // back at its old path: saved anew, not moved
    this.lost = this.lost.filter((l) => now - l.at <= this.moveMs && !back.has(l.rel));
    const here = new Set(deleted.map((d) => d.rel));
    this.born = this.born.filter((b) => now - b.at <= this.moveMs && this.known[b.rel]?.hash === b.rec.hash);
    const went = [...deleted, ...this.lost.filter((l) => !here.has(l.rel))];
    const came = [...created, ...this.born.filter((b) => !here.has(b.rel))];
    const pairs: Array<[(typeof went)[number], (typeof came)[number]]> = silent ? [] : pairMoves(went, came, MAX_HASH_BYTES);
    if (!silent && went.length && came.length) {
      const texts = new Map(created.map((c) => [c.rel, c.text]));
      const used = new Set(pairs.flatMap(([d, c]) => [d.rel, c.rel]));
      const textOf = async (s: { rel: string; rec: { hash: string } }): Promise<string | null> => texts.get(s.rel) ?? (TEXT_EXT.test(s.rel) ? this.o.store.get(s.rec.hash) : null);
      pairs.push(...(await pairEdited(went.filter((d) => !used.has(d.rel)), came.filter((c) => !used.has(c.rel)), textOf)));
    }
    for (const [d, c] of pairs) {
      const at = remaining.findIndex((r) => r.rel === c.rel);
      if (at >= 0) remaining.splice(at, 1);
      this.born = this.born.filter((b) => b.rel !== c.rel);
      const i = deleted.indexOf(d);
      if (i >= 0) deleted.splice(i, 1);
      this.lost = this.lost.filter((l) => l.rel !== d.rel);
      delete this.known[d.rel];
      this.known[c.rel] = c.rec;
      events.push({ kind: 'renamed', path: c.rel, from: d.rel, hash: c.rec.hash, size: c.rec.size, time: now, source, diffAvailable: false });
    }
    if (!silent) this.lost.push(...deleted.map((d) => ({ ...d, at: now })));
    // R4 fix: the snapshot files of a burst are written 32 at a time (the index is saved once, see SnapshotStore.flush), not one after another.
    for (let i = 0; i < remaining.length; i += 32) await Promise.all(remaining.slice(i, i + 32).map(async (c) => { if (c.text !== null) await this.o.store.put(c.text); }));
    for (const c of remaining) {
      const twin = !silent && (await this.hasTwin(c, remaining.length <= 20));
      this.known[c.rel] = c.rec;
      if (!silent) this.born.push({ rel: c.rel, rec: c.rec, at: now });
      events.push({ kind: 'created', path: c.rel, hash: c.rec.hash, size: c.rec.size, time: now, source, diffAvailable: false, ...(twin ? { twin } : {}) });
    }
    for (const m of modified) {
      const oldHash = this.known[m.rel].hash;
      const oldText = await this.o.store.get(oldHash);
      if (m.text !== null) await this.o.store.put(m.text);
      this.known[m.rel] = m.rec;
      for (const b of this.born) if (b.rel === m.rel) b.rec = m.rec; // still being written
      const ev: ChangeEvent = { kind: 'modified', path: m.rel, hash: m.rec.hash, size: m.rec.size, time: now, source, diffAvailable: false };
      if (oldText !== null && m.text !== null) {
        ev.diff = diffLines(oldText, m.text);
        ev.diffAvailable = true;
      }
      events.push(ev);
    }
    for (const d of deleted) {
      delete this.known[d.rel];
      events.push({ kind: 'deleted', path: d.rel, hash: d.rec.hash, size: d.rec.size, time: now, source, diffAvailable: false });
    }
    touched.forEach((rec, rel) => (this.known[rel] = rec));
    await this.o.store.flush();   // the index is on disk before the baseline says these files are known
    if (events.length || touched.size) await saveBaseline(this.o.data, this.o.root, this.known);
    if (!silent && !this.stopped) {
      events.forEach((e) => this.o.onEvent(e));
      if (source !== 'live' && events.some((e) => e.kind !== 'modified')) this.o.onStructure?.();
    }
    return silent ? [] : events;
  }
}
