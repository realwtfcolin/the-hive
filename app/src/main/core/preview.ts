// R7 preview data: reads one file (read-only via ro-fs), its frontmatter, link map and backlinks.
// The renderer names a project id + a relative path; this module refuses anything outside the project root.
import * as path from 'node:path';
import * as ro from './ro-fs';
import { extractMdLinks, extractWikilinks, parseFrontmatter } from './parser';

export type PreviewKind = 'text' | 'image' | 'binary' | 'missing';

export interface Backlink {
  rel: string;
  title: string;
}

export interface PreviewData {
  kind: PreviewKind;
  name: string;
  rel: string;
  ext: string;
  size: number;
  mtimeMs: number;
  isMarkdown: boolean;
  frontmatter: Record<string, string>;
  body: string; // markdown body without frontmatter (or the whole text for non-markdown)
  raw: string; // the file text as stored
  truncated: boolean;
  linkMap: Record<string, string>; // lower-cased link target (no .md) -> relative path
  backlinks: Backlink[];
  canOpen: boolean;
  error?: string;
}

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.ico', '.svg']);
const TEXT_EXT = new Set([
  '.md', '.markdown', '.txt', '.json', '.jsonl', '.yml', '.yaml', '.toml', '.csv', '.log', '.ts', '.tsx', '.js', '.mjs',
  '.cjs', '.css', '.html', '.htm', '.xml', '.ini', '.cfg', '.canvas', '.base', '.sh', '.ps1', '.bat', '.py', '.env', '.jsx', '.cmd',
]);
/** Files the app will never hand to the OS to run. Reveal in folder stays available for them. */
const NO_OPEN = new Set([
  '.exe', '.bat', '.cmd', '.com', '.msi', '.scr', '.ps1', '.vbs', '.vbe', '.js', '.jse', '.wsf', '.hta', '.lnk', '.reg',
  '.jar', '.cpl', '.dll', '.sh', '.url', '.mjs', '.cjs',
]);
const MAX_INDEX_FILES = 5000;
const MAX_LINK_BYTES = 64 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build']);

/** Resolves rel under root; returns null when the result would escape the root. */
export function safeResolve(root: string, rel: string): string | null {
  if (typeof rel !== 'string' || rel.includes('\0')) return null;
  const base = path.resolve(root);
  const abs = path.resolve(base, rel);
  const within = path.relative(base, abs);
  if (!within || within.startsWith('..') || path.isAbsolute(within)) return null;
  return abs;
}

export const canOpenExt = (ext: string): boolean => !NO_OPEN.has(ext.toLowerCase());

const stem = (p: string): string => p.replace(/\.(md|markdown)$/i, '').toLowerCase();
const toRel = (base: string, abs: string): string => path.relative(base, abs).split(path.sep).join('/');

async function listMarkdown(root: string): Promise<string[]> {
  const out: string[] = [];
  const queue = [root];
  while (queue.length && out.length < MAX_INDEX_FILES) {
    const dir = queue.shift()!;
    let entries;
    try {
      entries = await ro.readdir(dir);
    } catch {
      continue;
    }
    for (const e of entries) {
      if (e.isSymbolicLink()) continue;
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) queue.push(abs);
      } else if (/\.md$/i.test(e.name) && out.length < MAX_INDEX_FILES) out.push(abs);
    }
  }
  return out;
}

/** Link map and backlinks for the file at rel. Backlink match: same file name stem or same path stem. */
export async function indexLinks(root: string, rel: string): Promise<{ linkMap: Record<string, string>; backlinks: Backlink[] }> {
  const base = path.resolve(root);
  const files = await listMarkdown(base);
  const linkMap: Record<string, string> = {};
  const relFiles = files.map((f) => toRel(base, f));
  for (const r of relFiles) {
    const s = stem(r);
    linkMap[s] = r;
    const name = s.slice(s.lastIndexOf('/') + 1);
    if (!(name in linkMap)) linkMap[name] = r;
  }
  const mine = stem(rel);
  const myName = mine.slice(mine.lastIndexOf('/') + 1);
  const backlinks: Backlink[] = [];
  for (let i = 0; i < files.length; i++) {
    const r = relFiles[i];
    if (r === rel) continue;
    let text: string;
    try {
      text = (await ro.readText(files[i], MAX_LINK_BYTES)).text;
    } catch {
      continue;
    }
    const fm = parseFrontmatter(text);
    const links = [...extractWikilinks(fm.body), ...extractMdLinks(fm.body)];
    const hit = links.some((l) => {
      const t = stem(l.target.replace(/\\/g, '/'));
      return t === mine || t === myName || t.endsWith('/' + mine);
    });
    if (hit) {
      const h1 = /^#\s+(.+)$/m.exec(fm.body);
      backlinks.push({ rel: r, title: fm.data.title || fm.data.name || (h1 ? h1[1].trim() : r.slice(r.lastIndexOf('/') + 1).replace(/\.md$/i, '')) });
    }
  }
  backlinks.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
  return { linkMap, backlinks };
}

export interface Opener {
  openPath: (abs: string) => Promise<string>;
  showItemInFolder: (abs: string) => void;
}

/** Open in the default app or reveal in the folder. Returns '' on success, else a plain message. */
export async function openOrReveal(root: string, rel: string, mode: 'open' | 'reveal', opener: Opener): Promise<string> {
  const abs = safeResolve(root, rel);
  if (!abs) return 'That path is outside this project.';
  if (!(await ro.exists(abs))) return 'This file is no longer there.';
  if (mode === 'reveal') {
    opener.showItemInFolder(abs);
    return '';
  }
  if (!canOpenExt(path.extname(abs))) return 'For safety, programs and scripts are not opened from here. Use Reveal instead.';
  return opener.openPath(abs); // electron returns '' on success, else an error string
}

export async function readPreview(root: string, rel: string): Promise<PreviewData> {
  const name = rel.slice(rel.lastIndexOf('/') + 1);
  const ext = path.extname(name).toLowerCase();
  const empty: PreviewData = {
    kind: 'missing', name, rel, ext, size: 0, mtimeMs: 0, isMarkdown: false, frontmatter: {}, body: '', raw: '',
    truncated: false, linkMap: {}, backlinks: [], canOpen: false,
  };
  const abs = safeResolve(root, rel);
  if (!abs) return { ...empty, error: 'That path is outside this project.' };
  let st;
  try {
    st = await ro.stat(abs);
  } catch {
    return { ...empty, error: 'This file is no longer there.' };
  }
  const base = { ...empty, size: st.size, mtimeMs: st.mtimeMs, canOpen: canOpenExt(ext) };
  if (IMAGE_EXT.has(ext)) return { ...base, kind: 'image' };
  if (!TEXT_EXT.has(ext) && ext !== '') return { ...base, kind: 'binary' };
  let tr;
  try {
    tr = await ro.readText(abs);
  } catch (e) {
    return { ...base, kind: 'binary', error: `Could not read this file: ${(e as Error).message}` };
  }
  if (tr.text.includes('\0')) return { ...base, kind: 'binary' };
  const isMarkdown = ext === '.md' || ext === '.markdown';
  if (!isMarkdown) return { ...base, kind: 'text', raw: tr.text, body: tr.text, truncated: tr.truncated };
  const fm = parseFrontmatter(tr.text);
  const { linkMap, backlinks } = await indexLinks(root, rel);
  return { ...base, kind: 'text', isMarkdown, frontmatter: fm.data, body: fm.body, raw: tr.text, truncated: tr.truncated, linkMap, backlinks };
}
