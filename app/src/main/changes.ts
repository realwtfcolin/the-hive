// Runs the live watcher for the project the user is looking at and forwards change events to the renderer.
import type { AppData } from './core/appdata';
import { FolderWatcher, type ChangeEvent } from './core/watcher';
import { SnapshotStore } from './core/snapshots';
import { listFileInfo, recentByMtime } from './core/sizes';

const DAY = 24 * 60 * 60 * 1000;

/** A change shown in the strip. source 'mtime' = found by file time at startup, no old copy, no diff. */
export type ChangeItem = Omit<ChangeEvent, 'source'> & { source: ChangeEvent['source'] | 'mtime' };

export class ChangeHub {
  private watcher: FolderWatcher | null = null;
  private store: SnapshotStore;

  constructor(
    private readonly data: AppData,
    private readonly send: (item: ChangeItem) => void,
    private readonly structureChanged: () => void = () => undefined,
  ) {
    this.store = new SnapshotStore(data);
  }

  stop(): void {
    this.watcher?.stop();
    this.watcher = null;
  }

  /** Switches the watcher to `root` and returns the changes found at startup (real events first, then by file time). */
  async start(root: string): Promise<ChangeItem[]> {
    this.stop();
    const w = new FolderWatcher({ root, data: this.data, store: this.store, onEvent: (e) => this.send(e), onStructure: () => this.structureChanged() });
    this.watcher = w;
    const startup: ChangeItem[] = await w.start();
    const seen = new Set(startup.map((e) => e.path));
    const now = Date.now();
    for (const f of recentByMtime(await listFileInfo(root), now, DAY)) {
      if (seen.has(f.rel)) continue;
      startup.push({ kind: 'modified', path: f.rel, size: f.size, time: f.mtimeMs, source: 'mtime', diffAvailable: false });
    }
    return startup;
  }
}
