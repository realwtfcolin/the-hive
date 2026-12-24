// R5 shell data: discovers projects (memory folders + the vault) and lists a folder tree, read-only via ro-fs.
// R2's full sources/scanner will replace discovery; this stays small and never writes anything.
import * as os from 'node:os';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import * as ro from './ro-fs';

export interface ProjectRoot {
  id: string;
  label: string;
  rootPath: string;
  kind: 'memory' | 'vault' | 'folder';
}

export interface TreeNode {
  name: string;
  kind: 'folder' | 'file' | 'collapsed' | 'link';
  count?: number;
  children?: TreeNode[];
}

export interface TreeResult {
  root: TreeNode;
  files: number;
  folders: number;
  ms: number;
  capped: boolean;
}

const COLLAPSE = new Set(['node_modules', '.git']);
const MAX_NODES = 50_000;

const idOf = (p: string): string => createHash('sha1').update(path.resolve(p).toLowerCase()).digest('hex').slice(0, 12);

/** "C--Users-x-Documents-Colin-s-Dome-Projects-The-Hive" -> "The Hive"; vault folder -> "Vault". */
export function labelFromEncoded(encoded: string): string {
  const i = encoded.lastIndexOf('-Projects-');
  if (i >= 0) return encoded.slice(i + '-Projects-'.length).replace(/-/g, ' ');
  const parts = encoded.split('-').filter(Boolean);
  return parts.slice(-2).join(' ') || encoded;
}

export async function discoverProjects(env: NodeJS.ProcessEnv = process.env): Promise<ProjectRoot[]> {
  const out: ProjectRoot[] = [];
  const extra = (env.THE_HIVE_TREE_ROOTS || '').split(';').map((s) => s.trim()).filter(Boolean);
  for (const p of extra) {
    if (await ro.exists(p)) out.push({ id: idOf(p), label: path.basename(p), rootPath: path.resolve(p), kind: 'folder' });
  }
  const home = env.THE_HIVE_HOME || env.USERPROFILE || os.homedir(); // THE_HIVE_HOME: checks only
  const projectsDir = path.join(home, '.claude', 'projects');
  try {
    for (const d of await ro.readdir(projectsDir)) {
      if (!d.isDirectory()) continue;
      const mem = path.join(projectsDir, d.name, 'memory');
      if (await ro.exists(mem)) out.push({ id: idOf(mem), label: `${labelFromEncoded(d.name)} memory`, rootPath: mem, kind: 'memory' });
    }
  } catch {
    /* no ~/.claude/projects yet: nothing to add */
  }
  const vault = path.join(home, 'Documents', "Colin's Dome");
  if (await ro.exists(vault)) out.push({ id: idOf(vault), label: "Colin's Dome vault", rootPath: vault, kind: 'vault' });
  return out;
}

/** Lists a folder tree breadth-first with a small concurrency pool. Symlinks are shown, never followed. */
export async function listTree(rootPath: string): Promise<TreeResult> {
  const t0 = Date.now();
  // A root that was deleted or locked must say so, not come back as an empty tree.
  await ro.readdir(rootPath).catch(() => {
    throw new Error('the folder is missing or cannot be read');
  });
  const root: TreeNode = { name: path.basename(rootPath) || rootPath, kind: 'folder', children: [] };
  const queue: Array<{ node: TreeNode; abs: string }> = [{ node: root, abs: rootPath }];
  let files = 0;
  let folders = 1;
  let total = 1;
  let capped = false;

  const work = async (): Promise<void> => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      let entries;
      try {
        entries = await ro.readdir(job.abs);
      } catch {
        job.node.count = -1; // unreadable (permission, vanished)
        continue;
      }
      for (const e of entries) {
        if (total >= MAX_NODES) { capped = true; break; }
        total++;
        const abs = path.join(job.abs, e.name);
        if (e.isSymbolicLink()) { job.node.children!.push({ name: e.name, kind: 'link' }); continue; }
        if (e.isDirectory()) {
          folders++;
          if (COLLAPSE.has(e.name)) {
            let count = 0;
            try { count = (await ro.readdir(abs)).length; } catch { count = -1; }
            job.node.children!.push({ name: e.name, kind: 'collapsed', count });
            continue;
          }
          const child: TreeNode = { name: e.name, kind: 'folder', children: [] };
          job.node.children!.push(child);
          queue.push({ node: child, abs });
        } else {
          files++;
          job.node.children!.push({ name: e.name, kind: 'file' });
        }
      }
    }
  };
  // The queue grows while workers run, so keep spawning rounds until it is empty.
  while (queue.length) await Promise.all(Array.from({ length: 12 }, work));
  sortTree(root);
  return { root, files, folders, ms: Date.now() - t0, capped };
}

function sortTree(n: TreeNode): void {
  if (!n.children) return;
  n.children.sort((a, b) => {
    const fa = a.kind === 'file' ? 1 : 0;
    const fb = b.kind === 'file' ? 1 : 0;
    return fa - fb || a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });
  });
  for (const c of n.children) sortTree(c);
}
