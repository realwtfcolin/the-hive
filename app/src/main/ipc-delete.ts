// Delete inside `_to_delete` for the window only, in two steps: "plan" names what would go, "run" does it. Run needs the plan's
// one-time token AND a real click or key press in the window after the plan (a script in the page cannot make one), so only a
// person's confirm deletes. The Hive keeps its own log in its data folder.
import { ipcMain, shell } from 'electron';
import { randomUUID } from 'node:crypto';
import type { AppData } from './core/appdata';
import { contents, deleteFromTrash, inspect, type Outcome, type Target } from './core/trash-delete';
import type { ProjectRoot } from './core/tree-list';

const LOG = 'deleted-log.md';
const PRESS = new Set(['mouseDown', 'mouseUp', 'keyDown', 'rawKeyDown', 'keyUp']);
const why = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export function registerDelete(appData: AppData, projectOf: (id: unknown) => ProjectRoot): void {
  let pending: { token: string; vault: string; rels: string[]; seen: Set<string>; stop: () => number } | null = null;
  const drop = (): void => {
    pending?.stop();
    pending = null;
  };

  ipcMain.handle('trash:plan', async (e, id: unknown, rel: unknown) => {
    try {
      drop();
      const p = projectOf(id);
      if (p.kind !== 'vault') throw new Error('Only the vault has a _to_delete folder.');
      const rels = rel === null ? await contents(p.rootPath) : Array.isArray(rel) ? rel.map(String) : [String(rel)];
      const seen = new Set<string>();
      const items: Target[] = [];
      const refused: Outcome[] = [];
      for (const r of rels) {
        try {
          items.push(await inspect(p.rootPath, r, seen));
        } catch (err) {
          refused.push({ rel: r, ok: false, error: why(err) });
        }
      }
      let pressed = 0;
      const note = (_e: unknown, input: { type: string }): void => {
        if (PRESS.has(input.type)) pressed = Date.now();
      };
      const sender = e.sender;
      sender.on('input-event', note);
      const token = randomUUID();
      pending = {
        token,
        vault: p.rootPath,
        rels: items.map((t) => t.rel),
        seen,
        stop: () => {
          sender.removeListener('input-event', note);
          return pressed;
        },
      };
      return { ok: true, token, items, refused };
    } catch (err) {
      return { ok: false, error: why(err) };
    }
  });

  ipcMain.handle('trash:run', async (_e, token: unknown) => {
    const job = pending;
    if (!job || job.token !== token) return { ok: false, error: 'Ask to delete again.' };
    pending = null;
    const pressed = job.stop();
    if (process.env.THE_HIVE_SMOKE === '1') return { ok: false, error: 'Checks never delete from the vault.' };
    if (Date.now() - pressed > 3000) return { ok: false, error: 'Nothing was deleted: confirm with a click or a key press.' };
    const results = await deleteFromTrash(job.vault, job.rels, shell, job.seen);
    try {
      const when = new Date().toISOString();
      const lines = results.map((r) => `- ${when} ${r.ok ? 'to Recycle Bin' : 'NOT deleted'}: ${r.rel}${r.error ? ` (${r.error})` : ''}\n`);
      await appData.writeAtomic(LOG, ((await appData.readText(LOG)) ?? '') + lines.join(''));
    } catch {
      /* the delete is done; a log that cannot be written must not report it as failed */
    }
    return { ok: true, results };
  });
}
