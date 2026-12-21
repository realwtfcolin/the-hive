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

  private async load(): Promise<Index> {
    if (this.index) return this.index;
    try {
      this.index = JSON.parse((await this.data.readText('snapshots/index.json')) ?? '{}') as Index;
    } catch {
      this.index = {};
    }
    return this.index;
  }

  private async saveIndex(): Promise<void> {
    await this.data.writeAtomic('snapshots/index.json', JSON.stringify(this.index ?? {}));
  }

  /** Stores text under its content hash. Returns the hash. */
  async put(text: string, now: number = Date.now()): Promise<string> {
    const idx = await this.load();
    const hash = hashOf(text);
    if (!idx[hash]) await this.data.writeAtomic(`snapshots/${hash}.txt`, text);
    idx[hash] = { size: Buffer.byteLength(text), time: now };
    await this.saveIndex();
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
    if (evicted.length) await this.saveIndex();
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
