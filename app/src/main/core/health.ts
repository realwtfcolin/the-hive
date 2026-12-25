// Memory health for the Network Dashboard tile: orphans, possible duplicates, warnings. Pure: callers pass already-read text.
import { parseFrontmatter } from './parser';
import { danglingLinks } from './problems';
import { findDuplicates, findOrphans, type SearchDoc } from './search';

export interface Health {
  orphans: number;
  duplicates: number;
  /** Broken links plus notes whose frontmatter cannot be read. */
  warnings: number;
}

const TRASH = /(^|\/)(_to_delete|\.trash)\//i;

export function computeHealth(all: SearchDoc[]): Health {
  const docs = all.filter((d) => !TRASH.test(d.rel));
  const notes = docs.filter((d) => d.text !== undefined && /\.md$/i.test(d.rel));
  const broken = danglingLinks(docs).length;
  const unreadable = notes.filter((d) => /^\uFEFF?---\r?\n/.test(d.text!) && !parseFrontmatter(d.text!).ok).length;
  return { orphans: findOrphans(docs).size, duplicates: findDuplicates(docs).length, warnings: broken + unreadable };
}
