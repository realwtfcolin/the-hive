// How often each file changed in the last 7 days, for the heat map. Counted per hour from the watcher's change events and
// kept in the app's own data folder. The first time there is nothing to count yet, so every file whose date lies in those
// 7 days starts with one change.
import type { AppData } from './core/appdata';
import type { ChangeItem } from './changes';
import { hashOf } from './core/snapshots';
import { listFileInfo } from './core/sizes';

const HOUR = 3_600_000;
export const WINDOW_HOURS = 7 * 24;
const SAVE_MS = 5_000;

type Hours = Record<string, number>; // hour since 1970 -> changes
interface Saved {
  since: number; // when counting began
  files: Record<string, Hours>;
}
export interface HeatData {
  since: number;
  counts: Array<[string, number]>;
}

export class HeatLog {
  private data: Saved | null = null;
  private loading: Promise<Saved> | null = null;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly root: string,
    private readonly store: AppData,
  ) {}

  private get file(): string {
    return `heat/${hashOf(this.root.toLowerCase()).slice(0, 16)}.json`;
  }

  private load(now: number): Promise<Saved> {
    this.loading ??= (async () => {
      try {
        const old = JSON.parse((await this.store.readText(this.file)) ?? 'null') as Saved | null;
        if (old && typeof old.since === 'number' && old.files) return (this.data = old);
      } catch {
        /* unreadable: start again */
      }
      const files: Saved['files'] = {};
      for (const f of await listFileInfo(this.root)) if (now - f.mtimeMs < WINDOW_HOURS * HOUR) files[f.rel] = { [Math.floor(f.mtimeMs / HOUR)]: 1 };
      this.data = { since: now, files };
      this.saveSoon();
      return this.data;
    })();
    return this.loading;
  }

  /** Counts a change. Changes found by file date alone are already in the first count. */
  async note(item: Pick<ChangeItem, 'kind' | 'path' | 'from' | 'source'>, now: number = Date.now()): Promise<void> {
    if (item.source === 'mtime') return;
    const { files } = await this.load(now);
    if (item.kind === 'renamed' && item.from && files[item.from]) {
      files[item.path] = files[item.from]; // the history goes with the file
      delete files[item.from];
    }
    const hours = (files[item.path] ??= {});
    const h = Math.floor(now / HOUR);
    hours[h] = (hours[h] ?? 0) + 1;
    this.saveSoon();
  }

  async get(now: number = Date.now()): Promise<HeatData> {
    const { since, files } = await this.load(now);
    const first = Math.floor(now / HOUR) - WINDOW_HOURS;
    const counts: HeatData['counts'] = [];
    for (const [rel, hours] of Object.entries(files)) {
      let n = 0;
      for (const [h, c] of Object.entries(hours)) {
        if (Number(h) > first) n += c;
        else delete hours[h];
      }
      if (n) counts.push([rel, n]);
      else delete files[rel];
    }
    return { since, counts };
  }

  private saveSoon(): void {
    this.timer ??= setTimeout(() => void this.save(), SAVE_MS);
    this.timer.unref?.();
  }
  async save(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.data) await this.store.writeAtomic(this.file, JSON.stringify(this.data)).catch(() => undefined);
  }
}
