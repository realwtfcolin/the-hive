// What the Problems and Context views ask of the main process.
import { ipcMain } from 'electron';
import { contextCost, type CostItem } from './core/context-cost';
import { listProblems, type Problem } from './core/problems';
import * as ro from './core/ro-fs';
import { MOST, MOST_AT_ONCE, safeName, taskLines } from './core/task-line';
import { queueTask, readQueued, tasksFile } from './core/task-queue';
import type { ProjectRoot } from './core/tree-list';
import { VaultDocs } from './core/vault-docs';
import { usage } from './usage-host';

export function registerPanels(projectOf: (id: unknown) => ProjectRoot): void {
  let docs: VaultDocs | null = null;
  const problems = async (root: string): Promise<Problem[]> => {
    if (docs?.root !== root) docs = new VaultDocs(root);
    return listProblems(await docs.docs());
  };
  // The window only names problems by key; what is written is always built here, from the files as they are.
  const picked = async (root: string, keys: unknown): Promise<Problem[]> => {
    const want = new Set((Array.isArray(keys) ? keys : []).slice(0, MOST_AT_ONCE + 1).map(String));
    const found = (await problems(root)).filter((p) => want.has(p.key));
    if (found.length !== want.size) throw new Error('A problem you picked is no longer there. The list was refreshed.');
    return found;
  };
  const say = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : String(e) });

  ipcMain.handle('problems:list', async (_e, id: unknown) => {
    const p = projectOf(id);
    const queued = p.kind === 'vault' ? readQueued(p.rootPath) : new Set<string>();
    return { items: (await problems(p.rootPath)).map((x) => ({ ...x, queued: queued.has(x.key), blocked: !safeName(x.rel) })), most: MOST, canQueue: p.kind === 'vault' && !!tasksFile(p.rootPath) };
  });
  ipcMain.handle('problems:plan', async (_e, id: unknown, keys: unknown) => {
    try {
      return { ok: true, lines: taskLines(await picked(projectOf(id).rootPath, keys)) };
    } catch (e) {
      return say(e);
    }
  });
  ipcMain.handle('problems:queue', async (_e, id: unknown, keys: unknown, lines: unknown) => {
    try {
      const p = projectOf(id);
      if (process.env.THE_HIVE_SMOKE === '1') return { ok: false, error: 'Checks never write to the vault.' };
      if (p.kind !== 'vault') return { ok: false, error: 'Only the vault has a queue.' };
      return queueTask(p.rootPath, await picked(p.rootPath, keys), (Array.isArray(lines) ? lines : []).map(String));
    } catch (e) {
      return say(e);
    }
  });

  ipcMain.handle('usage:get', () => usage());

  let items = new Map<string, CostItem>();
  ipcMain.handle('cost:get', async (_e, id: unknown) => {
    const report = await contextCost(projectOf(id).rootPath);
    items = new Map(report.items.map((i) => [i.id, i]));
    return { ...report, items: report.items.map(({ abs: _abs, ...rest }) => rest) };
  });
  ipcMain.handle('cost:read', async (_e, id: unknown) => {
    const item = items.get(String(id)); // only files that are on the list
    if (!item) throw new Error('unknown file');
    const { text, truncated } = await ro.readText(item.abs);
    return { text, truncated };
  });
}
