// The queen's suggestions for the window: worked out in the health worker; "send" goes through the one vault writer.
import { ipcMain } from 'electron';
import * as path from 'node:path';
import { Worker } from 'node:worker_threads';
import type { Suggestion } from './core/suggest';
import { suggestionLine } from './core/task-line';
import { queueSuggestion, readQueued, tasksFile } from './core/task-queue';
import type { ProjectRoot } from './core/tree-list';

const inWorker = (root: string): Promise<Suggestion[]> =>
  new Promise((resolve, reject) => {
    const w = new Worker(path.join(__dirname, 'health-worker.js'), { workerData: { suggest: root } });
    w.once('message', resolve);
    w.once('error', reject);
    w.once('exit', (code) => code && reject(new Error(`suggestion worker exit ${code}`)));
  });

export function registerSuggestions(projectOf: (id: unknown) => ProjectRoot): void {
  let busy: Promise<Suggestion[]> | null = null;
  let last: Suggestion[] = [];
  const read = (root: string): Promise<Suggestion[]> => (busy ??= inWorker(root).then((l) => (last = l)).finally(() => (busy = null)));
  const vaultOf = (id: unknown): string => {
    const p = projectOf(id);
    if (p.kind !== 'vault') throw new Error('Only the vault has suggestions.');
    return p.rootPath;
  };
  // The window only names a suggestion by key; the line is always built here.
  const picked = (key: unknown): Suggestion => {
    const s = last.find((x) => x.key === key);
    if (!s) throw new Error('That suggestion is no longer there.');
    return s;
  };
  const say = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : String(e) });

  ipcMain.handle('suggest:list', async (_e, id: unknown) => {
    const root = vaultOf(id);
    const list = await read(root);
    const queued = readQueued(root);
    return { items: list.map((s) => ({ ...s, queued: s.keys.some((k) => queued.has(k)) })), canQueue: !!tasksFile(root) };
  });
  ipcMain.handle('suggest:plan', (_e, id: unknown, key: unknown) => {
    try {
      vaultOf(id);
      return { ok: true, lines: [suggestionLine(picked(key))] };
    } catch (e) {
      return say(e);
    }
  });
  ipcMain.handle('suggest:queue', (_e, id: unknown, key: unknown, lines: unknown) => {
    try {
      if (process.env.THE_HIVE_SMOKE === '1') return { ok: false, error: 'Checks never write to the vault.' };
      return queueSuggestion(vaultOf(id), picked(key), (Array.isArray(lines) ? lines : []).map(String));
    } catch (e) {
      return say(e);
    }
  });
}
