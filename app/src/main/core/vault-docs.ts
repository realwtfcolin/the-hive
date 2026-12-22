// The readable files of the watched folder, for the MCP server and the Problems view. Secrets are taken out before anything
// else sees the text, so they cannot turn up in a snippet, a title or a link, and cannot be searched for either.
import * as path from 'node:path';
import { isSensitivePath, segments } from '../../renderer/panes/sensitive';
import * as ro from './ro-fs';
import type { SearchDoc } from './search';
import { listFileInfo } from './sizes';

// Not part of what the vault knows: thrown away, installed or made by a build.
export const SKIP_DIRS: ReadonlySet<string> = new Set(['node_modules', '.git', '_to_delete', '.trash', '.obsidian', 'dist', 'build']);
export const HIDDEN = '[hidden]';
const TEXT_EXT = /\.(md|markdown|txt|json|jsonc|ya?ml|toml|ini|cfg|js|mjs|cjs|ts|tsx|jsx|css|html|sh|ps1|py|log)$/i;
const SAME_MS = 1_000; // calls right after each other share one look at the disk

export const redact = (text: string): string => segments(text).map((s) => (s.secret ? HIDDEN : s.text)).join('');

const within = (root: string, abs: string): boolean => {
  const rel = path.relative(root, abs);
  return !!rel && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
};

export class VaultDocs {
  private known = new Map<string, SearchDoc>();
  private list: SearchDoc[] = [];
  private busy: Promise<SearchDoc[]> | null = null;
  private at = 0;

  constructor(readonly root: string) {}

  /** The files as they are now. Only new and changed ones are read; the same array comes back when nothing changed. */
  docs(): Promise<SearchDoc[]> {
    if (this.busy) return this.busy;
    if (this.at && Date.now() - this.at < SAME_MS) return Promise.resolve(this.list);
    this.busy = this.look().finally(() => (this.busy = null));
    return this.busy;
  }

  private async look(): Promise<SearchDoc[]> {
    const real = await ro.realpath(this.root);
    if (!(await ro.stat(real)).isDirectory()) throw new Error('not a folder');
    const infos = await listFileInfo(real, SKIP_DIRS);
    let changed = infos.length !== this.known.size;
    const next = new Map<string, SearchDoc>();
    for (let i = 0; i < infos.length; i += 16) {
      await Promise.all(
        infos.slice(i, i + 16).map(async (f) => {
          const old = this.known.get(f.rel);
          if (old && old.mtimeMs === f.mtimeMs && old.size === f.size) return void next.set(f.rel, old);
          changed = true;
          next.set(f.rel, await this.read(real, f));
        }),
      );
    }
    if (changed) {
      this.known = next;
      this.list = [...next.values()].sort((a, b) => (a.rel < b.rel ? -1 : 1));
    }
    this.at = Date.now();
    return this.list;
  }

  private async read(real: string, f: { rel: string; size: number; mtimeMs: number }): Promise<SearchDoc> {
    const doc: SearchDoc = { ...f };
    if (isSensitivePath(f.rel)) return { ...doc, sensitive: true }; // known by name only, never read
    if (!TEXT_EXT.test(f.rel)) return doc;
    try {
      const abs = path.join(real, f.rel);
      if (!within(real, await ro.realpath(abs))) return doc; // a link that leads out of the folder
      const { text, truncated } = await ro.readText(abs);
      // A long file is cut at a line end, so that half a secret is not left at the cut.
      const clean = redact(truncated ? text.slice(0, text.lastIndexOf('\n') + 1) : text);
      return { ...doc, text: clean, sensitive: clean.includes(HIDDEN) };
    } catch {
      return doc; // vanished or locked: name only
    }
  }
}
