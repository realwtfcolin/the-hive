// Reads the transcripts into the usage ledger. Read-only, and only what was added since the last time.
import * as path from 'node:path';
import * as ro from './ro-fs';
import { takeUsage, type Ledger } from './usage';

const CHUNK = 4 * 1024 * 1024;
const MOST_LINE = 32 * 1024 * 1024;

export interface UsageState {
  ledger: Ledger;
  offsets: Map<string, number>; // bytes already taken, by file
}

async function list(dir: string, isLog: (rel: string) => boolean, here = '', depth = 0): Promise<Array<{ rel: string; size: number; mtimeMs: number }>> {
  const entries = await ro.readdir(path.join(dir, here)).catch(() => []);
  const found = await Promise.all(
    entries.map(async (e) => {
      const rel = here ? `${here}/${e.name}` : e.name;
      if (e.isDirectory()) return depth < 4 && (depth !== 2 || e.name === 'subagents') ? list(dir, isLog, rel, depth + 1) : [];
      if (!isLog(rel)) return [];
      const s = await ro.stat(path.join(dir, rel)).catch(() => null);
      return s ? [{ rel, size: s.size, mtimeMs: s.mtimeMs }] : [];
    }),
  );
  return found.flat();
}

export async function readUsage(state: UsageState, dir: string, isLog: (rel: string) => boolean): Promise<void> {
  // oldest first: a resumed session copies old messages, and they stay with the session that had them first
  const files = (await list(dir, isLog)).sort((a, b) => a.mtimeMs - b.mtimeMs);
  for (const f of files) {
    const file = path.join(dir, f.rel);
    let at = state.offsets.get(f.rel) ?? 0;
    if (f.size < at) at = 0; // rewritten
    try {
      let want = CHUNK;
      while (at < f.size) {
        const bytes = await ro.readRange(file, at, Math.min(want, f.size - at));
        const end = bytes.lastIndexOf(10) + 1; // a half-written last line waits for the next look
        if (!end) {
          if (at + bytes.length >= f.size) break;
          if (want < MOST_LINE) want *= 2;
          else at += bytes.length; // no record is this long: pass over it
          continue;
        }
        for (const line of bytes.subarray(0, end).toString('utf8').split('\n')) takeUsage(state.ledger, f.rel, line);
        at += end;
        want = CHUNK;
      }
    } catch {
      /* gone or locked: read on next time */
    }
    state.offsets.set(f.rel, at);
  }
}
