// Link resolution: by relative path, then file name, then frontmatter `name:`. Pure.
import type { RawLink } from './parser';

export interface LinkTarget {
  id: string;
  relPath: string; // forward slashes
  name?: string; // frontmatter name
}

export type Resolution =
  | { status: 'resolved'; id: string; ambiguous: false }
  | { status: 'ambiguous'; id: string; ambiguous: true; candidates: string[] }
  | { status: 'dangling'; reason: string };

const norm = (s: string) => s.normalize('NFC').toLowerCase();
const stripMd = (s: string) => s.replace(/\.md$/i, '');
const dirOf = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
const baseOf = (p: string) => p.slice(p.lastIndexOf('/') + 1);

export function buildLinkIndex(targets: LinkTarget[]) {
  const byPath = new Map<string, LinkTarget>();
  const byFile = new Map<string, LinkTarget[]>();
  const byName = new Map<string, LinkTarget[]>();
  const push = (m: Map<string, LinkTarget[]>, k: string, t: LinkTarget) => {
    const a = m.get(k);
    if (a) a.push(t);
    else m.set(k, [t]);
  };
  for (const t of targets) {
    byPath.set(norm(stripMd(t.relPath)), t);
    push(byFile, norm(stripMd(baseOf(t.relPath))), t);
    if (t.name) push(byName, norm(t.name), t);
  }
  return { byPath, byFile, byName };
}
export type LinkIndex = ReturnType<typeof buildLinkIndex>;

function distance(a: string, b: string): number {
  const pa = a.split('/');
  const pb = b.split('/');
  let i = 0;
  while (i < pa.length && i < pb.length && pa[i] === pb[i]) i++;
  return pa.length - i + (pb.length - i);
}

function pick(cands: LinkTarget[], fromRel: string): Resolution {
  if (cands.length === 1) return { status: 'resolved', id: cands[0].id, ambiguous: false };
  const d = dirOf(fromRel);
  const sorted = [...cands].sort((x, y) => distance(d, dirOf(x.relPath)) - distance(d, dirOf(y.relPath)) || x.relPath.localeCompare(y.relPath));
  return { status: 'ambiguous', id: sorted[0].id, ambiguous: true, candidates: sorted.map((c) => c.relPath) };
}

export function resolveLink(link: RawLink, fromRel: string, ix: LinkIndex): Resolution {
  const raw = link.target.replace(/\\/g, '/');
  const key = norm(stripMd(raw));
  if (raw.includes('/')) {
    // relative to the source note's folder first (markdown links), then vault-root path (wikilinks)
    const joined: string[] = [];
    for (const part of [...dirOf(fromRel).split('/').filter(Boolean), ...raw.split('/')]) {
      if (part === '..') joined.pop();
      else if (part !== '.') joined.push(part);
    }
    const rel = ix.byPath.get(norm(stripMd(joined.join('/'))));
    if (rel) return { status: 'resolved', id: rel.id, ambiguous: false };
    const abs = ix.byPath.get(key);
    if (abs) return { status: 'resolved', id: abs.id, ambiguous: false };
    const tail = ix.byFile.get(norm(stripMd(baseOf(raw))));
    if (tail) {
      const suffix = tail.filter((t) => norm(stripMd(t.relPath)).endsWith('/' + key) || norm(stripMd(t.relPath)) === key);
      if (suffix.length) return pick(suffix, fromRel);
    }
    return { status: 'dangling', reason: 'path not found' };
  }
  const byName = ix.byName.get(key);
  const byFile = ix.byFile.get(key);
  const cands = byName && byName.length ? byName : byFile;
  if (cands && cands.length) return pick(cands, fromRel);
  return { status: 'dangling', reason: 'no note with that name or file name' };
}
