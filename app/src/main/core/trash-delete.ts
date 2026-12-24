// The ONE delete in the app (V1.7.1, Colin 2026-12-23): what lies strictly inside the vault-root `_to_delete/` goes to the Windows
// Recycle Bin, never a permanent delete. Everything else stays view-only. The guard test allows this file and no other.
import * as fsp from 'node:fs/promises';
import * as path from 'node:path';
import type { Shell } from 'electron';

export const TRASH_DIR = '_to_delete';
export type Bin = Pick<Shell, 'trashItem'>;

export interface Target { rel: string; dir: boolean; files: number; folders: number; bytes: number }
export interface Outcome { rel: string; ok: boolean; error?: string }

const why = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const same = (a: string, b: string): boolean => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

/** The parts of a vault-relative path that is strictly inside `_to_delete`; throws for anything else. */
function partsOf(rel: string): string[] {
  const parts = rel.split(/[\\/]/);
  // Empty parts are absolute or network paths, ":" is another drive or a file stream, and Windows drops trailing dots and spaces.
  if (parts.some((p) => !p || p.includes(':') || p.includes('\0') || /[. ]$/.test(p))) throw new Error('Not a plain path inside _to_delete.');
  if (parts.length < 2 || parts[0].toLowerCase() !== TRASH_DIR) throw new Error('Only what is inside _to_delete can be deleted.');
  return parts;
}

/** Checks the path as it is on disk now: no link or junction anywhere in it, and its real place is where its name says. */
async function place(vault: string, parts: string[]): Promise<string> {
  const realVault = await fsp.realpath(vault);
  let abs = realVault;
  for (const p of parts) {
    abs = path.join(abs, p);
    if ((await fsp.lstat(abs)).isSymbolicLink()) throw new Error('That is, or lies behind, a link or junction. It is not deleted from here.');
  }
  if (!same(await fsp.realpath(abs), abs)) throw new Error('That path leads somewhere else. It is not deleted from here.');
  return abs;
}

async function count(abs: string, at: string, t: Target, seen?: Set<string>): Promise<void> {
  for (const e of await fsp.readdir(abs, { withFileTypes: true })) {
    const child = path.join(abs, e.name);
    const name = `${at}/${e.name}`;
    if (e.isSymbolicLink()) throw new Error('It holds a link or junction. It is not deleted from here.');
    if (e.isDirectory()) {
      t.folders++;
      seen?.add(`${name}/`);
      await count(child, name, t, seen);
    } else {
      const st = await fsp.lstat(child);
      t.files++;
      t.bytes += st.size;
      seen?.add(`${name}|${st.size}|${st.mtimeMs}`);
    }
  }
}

/** What would go: the item itself with its file and folder counts and size. Throws when it must not be deleted.
 *  `seen` collects what it holds: one entry per file (with size and time) and per folder. */
export async function inspect(vault: string, rel: string, seen?: Set<string>): Promise<Target> {
  const parts = partsOf(rel);
  const abs = await place(vault, parts);
  const st = await fsp.lstat(abs);
  const t: Target = { rel: parts.join('/'), dir: st.isDirectory(), files: 0, folders: 0, bytes: 0 };
  if (t.dir) {
    t.folders = 1;
    await count(abs, t.rel, t, seen);
  } else {
    t.files = 1;
    t.bytes = st.size;
    seen?.add(`${t.rel}|${st.size}|${st.mtimeMs}`);
  }
  return t;
}

/** The items directly inside `_to_delete` (what "Empty" removes; the folder itself stays). */
export async function contents(vault: string): Promise<string[]> {
  const abs = path.join(vault, TRASH_DIR);
  if ((await fsp.lstat(abs)).isSymbolicLink()) throw new Error('_to_delete is a link or junction. Nothing is deleted from here.');
  return (await fsp.readdir(abs)).map((name) => `${TRASH_DIR}/${name}`);
}

/** Sends each item to the Recycle Bin, checking it again at that moment. One failure does not stop the others.
 *  With `asked` (what `inspect` saw when the person was asked), an item that holds anything else by now stays. */
export async function deleteFromTrash(vault: string, rels: string[], bin: Bin, asked?: ReadonlySet<string>): Promise<Outcome[]> {
  const out: Outcome[] = [];
  for (const rel of rels) {
    try {
      const now = new Set<string>();
      await inspect(vault, rel, now);
      if (asked && [...now].some((x) => !asked.has(x))) throw new Error('It was added to or changed after you were asked. It is not deleted.');
      const abs = await place(vault, partsOf(rel));
      await bin.trashItem(abs);
      out.push({ rel, ok: true });
    } catch (e) {
      out.push({ rel, ok: false, error: why(e) });
    }
  }
  return out;
}
