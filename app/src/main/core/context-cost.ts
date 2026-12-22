// What Claude Code loads when it works in the vault, and roughly how many tokens that costs. An estimate: about 4 characters per
// token. Read-only; for each file only its size, name and description are used here.
import * as os from 'node:os';
import * as path from 'node:path';
import * as ro from './ro-fs';
import { SKIP_DIRS } from './vault-docs';

export type CostKind = 'instructions' | 'memory' | 'skill' | 'agent' | 'vault';
export interface CostItem {
  id: string;
  kind: CostKind;
  name: string;
  where: string; // path to show, ~ = the user's folder
  abs: string;
  every: number; // tokens in every session
  used: number; // more tokens when it is used
}
export interface CostReport {
  items: CostItem[];
  every: number;
  used: number;
}

export const tokensOf = (chars: number): number => Math.ceil(chars / 4);
const MOST = 1024 * 1024;
const INDEX_LINES = 200; // of MEMORY.md only the first 200 lines or 25 KB are loaded
const INDEX_CHARS = 25 * 1024;

/** One value of the frontmatter, also when it runs over several lines. */
export function frontValue(text: string, key: string): string {
  const block = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1].split(/\r?\n/) ?? [];
  const i = block.findIndex((l) => l.startsWith(`${key}:`));
  if (i < 0) return '';
  const lines = [block[i].slice(key.length + 1).trim().replace(/^[>|][+-]?$/, '')];
  for (let j = i + 1; j < block.length && (/^\s/.test(block[j]) || !block[j]); j++) lines.push(block[j].trim());
  return lines.join(' ').trim().replace(/^(["'])([\s\S]*)\1$/, '$2');
}
const bodyOf = (text: string): string => text.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---[^\n]*\n?/, '');

const list = async (dir: string): Promise<Array<{ name: string; dir: boolean }>> =>
  (await ro.readdir(dir).catch(() => [])).filter((e) => !e.isSymbolicLink() && !e.name.startsWith('.')).map((e) => ({ name: e.name, dir: e.isDirectory() }));
const json = async (file: string): Promise<any> => { // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    return JSON.parse((await ro.readText(file, MOST)).text);
  } catch {
    return null;
  }
};

/** Folders of installed plugins: synced ones, and installed ones that are not switched off. */
async function pluginDirs(claude: string): Promise<string[]> {
  const out: string[] = [];
  const synced = path.join(claude, 'plugins', 'synced');
  for (const account of await list(synced)) if (account.dir) for (const p of await list(path.join(synced, account.name))) if (p.dir) out.push(path.join(synced, account.name, p.name));
  const on = (await json(path.join(claude, 'settings.json')))?.enabledPlugins ?? {};
  const installed = (await json(path.join(claude, 'plugins', 'installed_plugins.json')))?.plugins ?? {};
  for (const [id, all] of Object.entries(installed)) {
    if (on[id] === false) continue;
    for (const one of Array.isArray(all) ? all : [all]) if (typeof one?.installPath === 'string') out.push(one.installPath);
  }
  return [...new Set(out)];
}

export async function contextCost(root: string, home: string = process.env.USERPROFILE || os.homedir()): Promise<CostReport> {
  const claude = path.join(home, '.claude');
  const items: CostItem[] = [];
  const seen = new Set<string>();
  const show = (abs: string): string => {
    for (const [base, mark] of [[root, ''], [home, '~/']] as const) {
      const rel = path.relative(base, abs);
      if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) return mark + rel.split(path.sep).join('/');
    }
    return abs.split(path.sep).join('/');
  };
  /** `count` gives the characters in every session and the characters when used. */
  const add = async (kind: CostKind, name: string, abs: string, count: (text: string) => [number, number]): Promise<void> => {
    if (seen.has(abs.toLowerCase())) return;
    try {
      const { text } = await ro.readText(abs, MOST);
      const [every, used] = count(text);
      seen.add(abs.toLowerCase());
      items.push({ id: `c${items.length}`, kind, name, where: show(abs), abs, every: tokensOf(every), used: tokensOf(used) });
    } catch {
      /* not there */
    }
  };
  const whole = (t: string): [number, number] => [t.length, 0];
  const onUse = (t: string): [number, number] => [0, t.length];
  /** Name and description are in every session, the rest only on use. */
  const described = (name: string) => (t: string): [number, number] => {
    const said = `${frontValue(t, 'description')} ${frontValue(t, 'when_to_use')}`.trim();
    return [frontValue(t, 'disable-model-invocation') === 'true' ? 0 : name.length + said.length, bodyOf(t).length];
  };

  // Instructions: the user's own, and every CLAUDE.md from the vault folder upwards.
  await add('instructions', 'Global CLAUDE.md', path.join(claude, 'CLAUDE.md'), whole);
  for (let dir = path.resolve(root); ; dir = path.dirname(dir)) {
    const here = dir === path.resolve(root);
    for (const f of ['CLAUDE.md', 'CLAUDE.local.md', ...(here ? [path.join('.claude', 'CLAUDE.md')] : [])]) await add('instructions', `${here ? 'Vault' : path.basename(dir)} ${path.basename(f)}`, path.join(dir, f), whole);
    if (path.dirname(dir) === dir) break;
  }
  // CLAUDE.md files deeper down are read when Claude works there.
  const deeper = async (dir: string, depth: number): Promise<void> => {
    for (const e of await list(dir)) {
      if (e.dir && depth < 4 && !SKIP_DIRS.has(e.name)) await deeper(path.join(dir, e.name), depth + 1);
      else if (!e.dir && e.name.toLowerCase() === 'claude.md') await add('instructions', `${path.basename(dir)} CLAUDE.md`, path.join(dir, e.name), onUse);
    }
  };
  await deeper(root, 0);

  // Memory of this vault: the index in every session, the notes when they are needed.
  const memory = path.join(claude, 'projects', path.resolve(root).replace(/[^A-Za-z0-9]/g, '-'), 'memory');
  for (const f of await list(memory)) {
    if (f.dir || !/\.md$/i.test(f.name)) continue;
    const index = f.name.toUpperCase() === 'MEMORY.MD';
    await add('memory', index ? 'Memory index' : f.name.replace(/\.md$/i, ''), path.join(memory, f.name), index ? (t) => [Math.min(INDEX_CHARS, t.split('\n').slice(0, INDEX_LINES).join('\n').length), 0] : onUse);
  }

  // Skills and agents: the user's, the vault's and those of plugins.
  const plugins = await pluginDirs(claude);
  const skillDirs = [path.join(claude, 'skills'), path.join(root, '.claude', 'skills'), ...plugins.map((p) => path.join(p, 'skills'))];
  const synced = path.join(claude, 'skills', 'synced');
  for (const a of await list(synced)) if (a.dir) skillDirs.push(path.join(synced, a.name));
  for (const dir of skillDirs) for (const s of await list(dir)) if (s.dir) await add('skill', s.name, path.join(dir, s.name, 'SKILL.md'), described(s.name));
  for (const dir of [path.join(claude, 'agents'), path.join(root, '.claude', 'agents'), ...plugins.map((p) => path.join(p, 'agents'))]) {
    for (const f of await list(dir)) if (!f.dir && /\.md$/i.test(f.name)) await add('agent', f.name.slice(0, -3), path.join(dir, f.name), described(f.name.slice(0, -3)));
  }
  // The vault's own roles and skills are plain notes that Claude is told to read for a task.
  for (const sub of ['Agents', 'Skills']) for (const f of await list(path.join(root, 'Claude', sub))) if (!f.dir && /\.md$/i.test(f.name)) await add('vault', f.name.slice(0, -3), path.join(root, 'Claude', sub, f.name), onUse);

  const sum = (k: 'every' | 'used'): number => items.reduce((n, i) => n + i[k], 0);
  return { items: items.sort((a, b) => b.every + b.used - (a.every + a.used)), every: sum('every'), used: sum('used') };
}
