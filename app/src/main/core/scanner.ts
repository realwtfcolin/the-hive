// R2: streaming scanner. Yields batches as folders are read so the UI can paint the first batch early.
// Read-only (ro-fs). node_modules and .git are one collapsed entry with a count; symlinks are listed, never followed.
import * as path from 'node:path';
import * as ro from './ro-fs';
import { classifyPath, type SourceKind } from './sources';

export interface ScanEntry {
  path: string;
  kind: 'file' | 'folder' | 'collapsed' | 'link';
  source: SourceKind | null;
  /** collapsed entries only: direct children (-1 if unreadable) */
  count?: number;
}

export interface ScanBatch {
  entries: ScanEntry[];
  done: boolean;
}

const COLLAPSE = new Set(['node_modules', '.git']);

export async function* scan(root: string, batchSize = 500): AsyncGenerator<ScanBatch> {
  const queue: string[] = [root];
  let batch: ScanEntry[] = [];
  while (queue.length) {
    const dir = queue.shift()!;
    let entries;
    try {
      entries = await ro.readdir(dir);
    } catch {
      continue; // unreadable or vanished
    }
    for (const e of entries) {
      const abs = path.join(dir, e.name);
      if (e.isSymbolicLink()) {
        batch.push({ path: abs, kind: 'link', source: null });
      } else if (e.isDirectory()) {
        if (COLLAPSE.has(e.name)) {
          let count = -1;
          try { count = (await ro.readdir(abs)).length; } catch { /* keep -1 */ }
          batch.push({ path: abs, kind: 'collapsed', source: null, count });
        } else {
          batch.push({ path: abs, kind: 'folder', source: classifyPath(abs) });
          queue.push(abs);
        }
      } else {
        batch.push({ path: abs, kind: 'file', source: classifyPath(abs) });
      }
    }
    if (batch.length >= batchSize) {
      yield { entries: batch, done: false };
      batch = [];
    }
  }
  yield { entries: batch, done: true };
}

/** Convenience: drains a scan into counts (files and folders; collapsed folders count as one folder). */
export async function scanCounts(root: string): Promise<{ files: number; folders: number; firstBatchMs: number; ms: number }> {
  const t0 = Date.now();
  let files = 0, folders = 0, firstBatchMs = -1;
  for await (const b of scan(root)) {
    if (firstBatchMs < 0) firstBatchMs = Date.now() - t0;
    for (const e of b.entries) {
      if (e.kind === 'file') files++;
      else if (e.kind === 'folder' || e.kind === 'collapsed') folders++;
    }
  }
  return { files, folders, firstBatchMs, ms: Date.now() - t0 };
}
