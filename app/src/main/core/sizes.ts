// File sizes and mtimes of a folder (read-only via ro-fs). Feeds the first count of the heat map and
// the startup "changed by file time" list. node_modules and .git are skipped, symlinks are never followed.
import * as path from 'node:path';
import * as rofs from './ro-fs';

export interface FileInfo {
  rel: string;
  size: number;
  mtimeMs: number;
}

const SKIP: ReadonlySet<string> = new Set(['node_modules', '.git']);
const MAX_FILES = 50_000;

export async function listFileInfo(root: string, skip: ReadonlySet<string> = SKIP): Promise<FileInfo[]> {
  const out: FileInfo[] = [];
  const queue: string[] = [root];
  for (let dir = queue.shift(); dir !== undefined; dir = queue.shift()) {
    let entries;
    try {
      entries = await rofs.readdir(dir);
    } catch {
      continue;
    }
    for (const e of entries) {
      if (out.length >= MAX_FILES) return out;
      const abs = path.join(dir, e.name);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) {
        if (!skip.has(e.name)) queue.push(abs);
      } else if (e.isFile()) {
        try {
          const s = await rofs.stat(abs);
          out.push({ rel: path.relative(root, abs).split(path.sep).join('/'), size: s.size, mtimeMs: s.mtimeMs });
        } catch {
          /* vanished */
        }
      }
    }
  }
  return out;
}

/** Files whose file time is inside the window: used when no baseline gives real events or diffs. */
export function recentByMtime(files: FileInfo[], now: number, windowMs: number): FileInfo[] {
  return files.filter((f) => now - f.mtimeMs <= windowMs).sort((a, b) => b.mtimeMs - a.mtimeMs);
}
