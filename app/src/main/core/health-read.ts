// Reads the notes of a folder (read-only) and counts their memory health. No search index, so it stays quick.
import * as path from 'node:path';
import { isSensitivePath } from '../../renderer/panes/sensitive';
import { computeHealth, type Health } from './health';
import * as rofs from './ro-fs';
import type { SearchDoc } from './search';
import { listFileInfo } from './sizes';

/** Reads the notes only (never a sensitive one) and counts. No search index, so it stays quick. */
export async function readHealth(root: string): Promise<Health> {
  const notes = (await listFileInfo(root)).filter((f) => /\.md$/i.test(f.rel) && !isSensitivePath(f.rel));
  const docs: SearchDoc[] = [];
  for (let i = 0; i < notes.length; i += 16) {
    await Promise.all(
      notes.slice(i, i + 16).map(async (f) => {
        try {
          docs.push({ rel: f.rel, size: f.size, mtimeMs: f.mtimeMs, text: (await rofs.readText(path.join(root, f.rel))).text });
        } catch {
          /* vanished or locked: left out this time */
        }
      }),
    );
  }
  return computeHealth(docs);
}
