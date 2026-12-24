// R2: discovers and classifies everything The Hive can watch. Read-only (ro-fs only), never writes.
import * as os from 'node:os';
import * as path from 'node:path';
import * as ro from './ro-fs';
import { labelFromEncoded } from './tree-list';

export type SourceKind = 'memory' | 'claude-md' | 'settings' | 'skills' | 'agents' | 'plugins' | 'vault';

export interface Source {
  kind: SourceKind;
  label: string;
  path: string;
  isDir: boolean;
  /** Project switcher id: the encoded ~/.claude/projects folder name, or 'global' / 'vault'. */
  project: string;
}

/** Classifies one path by its name and location; null when it is not a known source. */
export function classifyPath(p: string): SourceKind | null {
  const parts = p.replace(/\\/g, '/').split('/').filter(Boolean);
  const base = parts[parts.length - 1] ?? '';
  if (base.toLowerCase() === 'claude.md') return 'claude-md';
  if (/^settings(\.local)?\.json$/i.test(base)) return 'settings';
  const i = parts.lastIndexOf('.claude');
  if (i >= 0 && parts[i + 1]) {
    const seg = parts[i + 1];
    if (seg === 'skills' || seg === 'agents' || seg === 'plugins') return seg;
    if (seg === 'projects' && parts.includes('memory')) return 'memory';
  }
  return null;
}

export async function discoverSources(env: NodeJS.ProcessEnv = process.env): Promise<Source[]> {
  const out: Source[] = [];
  const home = env.THE_HIVE_HOME || env.USERPROFILE || os.homedir(); // THE_HIVE_HOME: checks only
  const claude = path.join(home, '.claude');
  const add = async (kind: SourceKind, label: string, p: string, project: string): Promise<void> => {
    try {
      const st = await ro.stat(p);
      out.push({ kind, label, path: p, isDir: st.isDirectory(), project });
    } catch {
      /* missing: not a source on this machine */
    }
  };

  try {
    for (const d of await ro.readdir(path.join(claude, 'projects'))) {
      if (!d.isDirectory()) continue;
      await add('memory', `${labelFromEncoded(d.name)} memory`, path.join(claude, 'projects', d.name, 'memory'), d.name);
    }
  } catch {
    /* no projects folder yet */
  }

  await add('claude-md', 'Global CLAUDE.md', path.join(claude, 'CLAUDE.md'), 'global');
  await add('settings', 'Global settings', path.join(claude, 'settings.json'), 'global');
  await add('settings', 'Local settings', path.join(claude, 'settings.local.json'), 'global');
  await add('skills', 'Skills', path.join(claude, 'skills'), 'global');
  await add('agents', 'Agents', path.join(claude, 'agents'), 'global');
  await add('plugins', 'Plugins and hooks', path.join(claude, 'plugins'), 'global');

  const vault = path.join(home, 'Documents', "Colin's Dome");
  await add('vault', "Colin's Dome vault", vault, 'vault');
  await add('claude-md', 'Vault CLAUDE.md', path.join(vault, 'CLAUDE.md'), 'vault');
  return out;
}
