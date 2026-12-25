// Broken links, orphan notes and frontmatter that cannot be read. Pure.
import { createHash } from 'node:crypto';
import { buildGraph } from './graph-builder';
import { buildLinkIndex, resolveLink } from './links';
import { parseFrontmatter } from './parser';
import { findOrphans, type SearchDoc } from './search';

export type ProblemKind = 'link' | 'orphan' | 'frontmatter';
export interface Problem {
  key: string; // the same problem always has the same key
  kind: ProblemKind;
  rel: string;
  line?: number; // broken links
  target?: string; // broken links: what the note points to
}

const keyOf = (...parts: string[]): string => createHash('sha1').update(parts.join('\0')).digest('hex').slice(0, 8);

function lineOf(text: string, target: string): number {
  const i = text.split(/\r\n?|\n/).findIndex((l) => l.includes(`[[${target}`) || l.includes(`(${target}`) || l.includes(`(${encodeURI(target)}`));
  return i + 1;
}

// The graph holds notes only, so a link to another file that exists (a picture, a PDF) is not broken.
export function danglingLinks(docs: SearchDoc[]) {
  const notes = docs.filter((d) => d.text !== undefined && /\.md$/i.test(d.rel));
  const files = buildLinkIndex(docs.filter((d) => !/\.md$/i.test(d.rel)).map((d) => ({ id: d.rel, relPath: d.rel })));
  return buildGraph(notes.map((n) => ({ id: n.rel, relPath: n.rel, text: n.text! }))).dangling.filter(
    (d) => resolveLink({ target: d.target, syntax: 'wikilink' }, d.from, files).status === 'dangling',
  );
}

export function listProblems(docs: SearchDoc[]): Problem[] {
  const notes = docs.filter((d) => d.text !== undefined && /\.md$/i.test(d.rel));
  const text = new Map(notes.map((d) => [d.rel, d.text!]));
  const out = new Map<string, Problem>();
  const add = (p: Omit<Problem, 'key'>): void => {
    const key = keyOf(p.kind, p.rel, p.target ?? '');
    if (!out.has(key)) out.set(key, { key, ...p });
  };
  for (const d of danglingLinks(docs)) {
    add({ kind: 'link', rel: d.from, target: d.target, line: lineOf(text.get(d.from)!, d.target) || undefined });
  }
  for (const rel of [...findOrphans(docs)].sort()) add({ kind: 'orphan', rel });
  for (const n of notes) if (/^\uFEFF?---\r?\n/.test(n.text!) && !parseFrontmatter(n.text!).ok) add({ kind: 'frontmatter', rel: n.rel });
  return [...out.values()];
}
