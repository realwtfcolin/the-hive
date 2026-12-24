// Flattens the folder tree into visible rows for the virtualized list, and picks an icon + colour per row.
import type { TreeNode } from '../app/types';
import type { IconName } from '../design/icons';
import { lookForRel } from '../honey/looks';
import { projectKey } from './honeycomb-layout';

export interface Row {
  key: string;
  node: TreeNode;
  depth: number;
  parentKey: string | null;
  expanded: boolean;
  expandable: boolean;
}

export const keyJoin = (parent: string, name: string): string => (parent ? `${parent}/${name}` : name);

/** Visible rows only: children of collapsed folders are skipped, so cost is O(visible), not O(all). */
export function flatten(root: TreeNode, expanded: ReadonlySet<string>): Row[] {
  const rows: Row[] = [];
  const walk = (n: TreeNode, key: string, depth: number, parentKey: string | null): void => {
    const expandable = n.kind === 'folder' && !!n.children?.length;
    const isOpen = expandable && expanded.has(key);
    rows.push({ key, node: n, depth, parentKey, expanded: isOpen, expandable });
    if (isOpen) for (const c of n.children!) walk(c, keyJoin(key, c.name), depth + 1, key);
  };
  for (const c of root.children ?? []) walk(c, c.name, 0, null);
  return rows;
}

export interface Look {
  icon: IconName;
  color: string;
  tag?: string;
  solid?: boolean; // a project folder: its cell is filled
}

/** Icon by name; folders are cells in their project's yellow, files stay neutral (V1.1.0). */
export function lookOf(row: Row, inMemory: boolean): Look {
  const n = row.node;
  if (n.kind === 'collapsed') return { icon: 'collapsed', color: 'var(--text-3)', tag: n.count != null && n.count >= 0 ? `${n.count}` : '?' };
  if (n.kind === 'link') return { icon: 'link', color: 'var(--text-3)', tag: 'link' };
  if (n.kind === 'folder') return { icon: 'cell', color: lookForRel(row.key).shallow, solid: projectKey(row.key) === row.key };
  const lower = n.name.toLowerCase();
  const path = row.key.toLowerCase();
  if (lower === 'memory.md') return { icon: 'index', color: 'var(--amber)', tag: 'index' };
  if (lower === 'claude.md') return { icon: 'claude-md', color: 'var(--amber)' };
  if (/^settings(\.local)?\.json$/.test(lower) || /(^|\/)(hooks|plugins)\//.test(path)) return { icon: 'settings', color: 'var(--text-2)' };
  if (lower === 'skill.md' || /(^|\/)skills\//.test(path)) return { icon: 'skill', color: 'var(--text-2)' };
  if (/(^|\/)agents\//.test(path)) return { icon: 'agent', color: 'var(--text-2)' };
  if (lower.endsWith('.md') && (inMemory || /(^|\/)memory\//.test(path))) return { icon: 'memory', color: 'var(--text-2)' };
  if (lower.endsWith('.md')) return { icon: 'note', color: 'var(--text-2)' };
  return { icon: 'file', color: 'var(--text-3)' };
}

// Ticks in the _to_delete box (V1.8.8). Only the top-most ticked items are kept: a ticked folder covers what is in it.
export const covered = (ticks: ReadonlySet<string>, key: string): boolean => {
  const parts = key.split('/');
  return parts.some((_, i) => ticks.has(parts.slice(0, i + 1).join('/')));
};

export function toggleTick(ticks: ReadonlySet<string>, key: string): Set<string> {
  const next = new Set(ticks);
  if (next.delete(key) || covered(ticks, key)) return next; // inside a ticked folder: untick the folder instead
  for (const k of next) if (k.startsWith(`${key}/`)) next.delete(k);
  return next.add(key);
}

/** Every key under `node`, whether its folder is open or not. */
export function keysUnder(node: TreeNode, key: string, out: Set<string> = new Set()): Set<string> {
  for (const c of node.children ?? []) {
    out.add(keyJoin(key, c.name));
    keysUnder(c, keyJoin(key, c.name), out);
  }
  return out;
}

/** A ticked item that is gone drops the whole selection. */
export const keepTicks = (ticks: Set<string>, present: ReadonlySet<string>): Set<string> =>
  [...ticks].every((k) => present.has(k)) ? ticks : new Set();

/** Keys of every folder down to `depth` levels, for the initial expanded state. */
export function expandToDepth(root: TreeNode, depth: number): Set<string> {
  const out = new Set<string>();
  const walk = (n: TreeNode, key: string, d: number): void => {
    if (n.kind !== 'folder' || d >= depth) return;
    out.add(key);
    for (const c of n.children ?? []) walk(c, keyJoin(key, c.name), d + 1);
  };
  for (const c of root.children ?? []) walk(c, c.name, 0);
  return out;
}
