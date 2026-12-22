// Snapshot + baseline store, kept ONLY in the app's own data folder (via AppData).
import { createHash } from 'node:crypto';
import type { AppData } from './appdata';

export const RETENTION_DAYS = 30;
export const RETENTION_BYTES = 500 * 1024 * 1024;

export interface FileRecord {
  hash: string;
  size: number;
  mtimeMs: number;
}
export type Baseline = Record<string, FileRecord>;

interface IndexEntry {
  size: number;
  time: number;
}
type Index = Record<string, IndexEntry>;

export const hashOf = (data: string | Uint8Array): string => createHash('sha256').update(data).digest('hex');

export class SnapshotStore {
  private index: Index | null = null;
  constructor(
    private readonly data: AppData,
    private readonly opts: { maxAgeMs?: number; maxBytes?: number } = {},
  ) {}

  private loading: Promise<Index> | null = null;
  // R4 fix: the index is read ONCE. With several put() calls running together (a burst), each used to read its own copy and the last one won, losing entries.
  private load(): Promise<Index> {
    if (this.index) return Promise.resolve(this.index);
    this.loading ??= (async () => {
      try {
        this.index = JSON.parse((await this.data.readText('snapshots/index.json')) ?? '{}') as Index;
      } catch {
        this.index = {};
      }
      return this.index;
    })();
    return this.loading;
  }

  private async saveIndex(): Promise<void> {
    await this.data.writeAtomic('snapshots/index.json', JSON.stringify(this.index ?? {}));
  }

  // R4 fix: put() used to rewrite the whole index file after EVERY snapshot (500 files = 500 atomic index writes, each bigger than the last), so a 500-file burst took
  // about 1.6 s to report. The index is now saved once per burst: put() marks it dirty and flush() (called by the watcher before it saves the baseline, and by prune)
  // writes it. A crash in between leaves at most an unindexed snapshot file, which is harmless.
  private dirty = false;
  private flushing: Promise<void> | null = null;
  /** Writes the index if a put() changed it. Safe to call often; concurrent calls share one write. */
  async flush(): Promise<void> {
    while (this.flushing) await this.flushing;
    if (!this.dirty) return;
    this.dirty = false;
    this.flushing = this.saveIndex().finally(() => { this.flushing = null; });
    await this.flushing;
  }

  // V1.2.0 fix: two new files with the same text in one burst wrote the same snapshot file at the same moment, which failed and stopped the watcher. They share one write.
  private writing = new Map<string, Promise<void>>();

  /** Stores text under its content hash. Returns the hash. */
  async put(text: string, now: number = Date.now()): Promise<string> {
    const idx = await this.load();
    const hash = hashOf(text);
    if (!idx[hash]) {
      let write = this.writing.get(hash);
      if (!write) this.writing.set(hash, (write = this.data.writeAtomic(`snapshots/${hash}.txt`, text).finally(() => this.writing.delete(hash))));
      await write;
    }
    idx[hash] = { size: Buffer.byteLength(text), time: now };
    this.dirty = true;
    return hash;
  }

  async get(hash: string): Promise<string | null> {
    const idx = await this.load();
    if (!idx[hash]) return null;
    return this.data.readText(`snapshots/${hash}.txt`);
  }

  async totalBytes(): Promise<number> {
    return Object.values(await this.load()).reduce((s, e) => s + e.size, 0);
  }

  async count(): Promise<number> {
    return Object.keys(await this.load()).length;
  }

  /** Drops snapshots older than the age cap, then oldest first until under the size cap. Returns evicted hashes in order. */
  async prune(now: number = Date.now()): Promise<string[]> {
    const idx = await this.load();
    const maxAge = this.opts.maxAgeMs ?? RETENTION_DAYS * 86_400_000;
    const maxBytes = this.opts.maxBytes ?? RETENTION_BYTES;
    const evicted: string[] = [];
    const oldestFirst = (): string[] => Object.keys(idx).sort((x, y) => idx[x].time - idx[y].time);
    for (const h of oldestFirst()) if (now - idx[h].time > maxAge) evicted.push(h);
    for (const h of evicted) delete idx[h];
    let total = Object.values(idx).reduce((s, e) => s + e.size, 0);
    for (const h of oldestFirst()) {
      if (total <= maxBytes) break;
      total -= idx[h].size;
      delete idx[h];
      evicted.push(h);
    }
    for (const h of evicted) await this.data.remove(`snapshots/${h}.txt`);
    if (evicted.length) { this.dirty = false; await this.saveIndex(); } else await this.flush();
    return evicted;
  }
}

const baselineKey = (root: string): string => `baseline/${hashOf(root.toLowerCase()).slice(0, 16)}.json`;

export async function loadBaseline(data: AppData, root: string): Promise<Baseline | null> {
  try {
    const t = await data.readText(baselineKey(root));
    return t ? (JSON.parse(t) as Baseline) : null;
  } catch {
    return null;
  }
}

export const saveBaseline = (data: AppData, root: string, b: Baseline): Promise<void> =>
  data.writeAtomic(baselineKey(root), JSON.stringify(b));
