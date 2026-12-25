// The questions Claude can ask The Hive. Answers are short plain text, because every character costs tokens.
import * as path from 'node:path';
import { contextCost } from '../main/core/context-cost';
import { buildGraph, type GraphData } from '../main/core/graph-builder';
import { buildLinkIndex, resolveLink } from '../main/core/links';
import { danglingLinks, listProblems } from '../main/core/problems';
import { buildIndex, search, type SearchDoc, type SearchIndex } from '../main/core/search';
import { VaultDocs } from '../main/core/vault-docs';

const MOST_CHARS = 6_000; // about 1,500 tokens
type Args = Record<string, unknown>;
/** A mistake in the question: its message goes back to Claude. */
export class Refused extends Error {}

const limit = { type: 'integer', minimum: 1, maximum: 50, description: 'Most lines to return' };
const folder = { type: 'string', description: 'Only under this folder' };
const tool = (name: string, description: string, properties: object, required: string[] = []) => ({
  name,
  description,
  inputSchema: { type: 'object', properties, required, additionalProperties: false },
  annotations: { readOnlyHint: true, openWorldHint: false },
});
export const TOOLS = [
  tool('search', 'Find vault files by words in name or text. Gives paths with a one-line snippet; read a file only if you need more.', { query: { type: 'string' }, folder, limit }, ['query']),
  tool('links', 'Backlinks and outgoing links of a note.', { note: { type: 'string', description: 'Path in the vault, or note name' } }, ['note']),
  tool('recent_changes', 'Files changed lately, newest first.', { hours: { type: 'number', description: 'Default 24' }, folder, limit }),
  tool('problems', 'Broken links, orphan notes and unreadable frontmatter in the vault.', { kind: { type: 'string', enum: ['link', 'orphan', 'frontmatter'] }, folder, limit }),
  tool('context_cost', 'Estimated tokens of what Claude loads: CLAUDE.md, memory, skills, agents. Biggest first.', { limit }),
];

const one = (s: string): string => s.replace(/[\s\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim();
const text = (a: Args, key: string, needed = false): string => {
  const v = a[key];
  if (v === undefined && !needed) return '';
  if (typeof v !== 'string' || (needed && !v.trim()) || v.length > 500) throw new Refused(`"${key}" must be a short text.`);
  return v.trim();
};
const count = (a: Args, key: string, usual: number, most: number): number => {
  const v = a[key] ?? usual;
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) throw new Refused(`"${key}" must be a number above 0.`);
  return Math.min(v, most);
};
/** A path in the vault as it is written there. Anything that leads out of it is refused. */
function inVault(p: string): string {
  const norm = path.posix.normalize(p.replace(/\\/g, '/')).replace(/^\.\//, '').replace(/\/$/, '');
  if (norm === '..' || norm.startsWith('../') || norm.startsWith('/') || /^[a-z]:/i.test(norm) || norm.includes('\0')) throw new Refused('That path is outside the vault.');
  return norm === '.' ? '' : norm;
}
const under = (a: Args): ((rel: string) => boolean) => {
  const f = inVault(text(a, 'folder')).toLowerCase();
  return (rel) => !f || rel.toLowerCase().startsWith(`${f}/`);
};
/** Lines up to the limits, and how many were left out. */
function lines(all: string[], most: number, none: string): string {
  if (!all.length) return none;
  let out = '';
  let n = 0;
  while (n < all.length && n < most && out.length + all[n].length < MOST_CHARS - 40) out += `${all[n++]}\n`;
  return n < all.length ? `${out}(+${all.length - n} more)` : out.trimEnd();
}

export class Tools {
  private readonly vault: VaultDocs;
  private of: SearchDoc[] | null = null;
  private index: SearchIndex | null = null;
  private graph: GraphData | null = null;

  constructor(private readonly root: string) {
    this.vault = new VaultDocs(root);
  }

  private async docs(): Promise<SearchDoc[]> {
    const d = await this.vault.docs().catch(() => {
      throw new Refused('The vault folder cannot be read.');
    });
    if (d !== this.of) [this.of, this.index, this.graph] = [d, null, null];
    return d;
  }

  async call(name: string, a: Args): Promise<string> {
    if (name === 'search') return this.search(a);
    if (name === 'links') return this.links(a);
    if (name === 'recent_changes') return this.recent(a);
    if (name === 'problems') return this.problems(a);
    if (name === 'context_cost') return this.cost(a);
    throw new Refused('Unknown tool.');
  }

  private async search(a: Args): Promise<string> {
    const [query, here, most] = [text(a, 'query', true), under(a), count(a, 'limit', 10, 50)];
    const docs = await this.docs();
    this.index ??= buildIndex(docs);
    const hits = search(this.index, query, {}, 'relevance', docs.length).filter((h) => here(h.rel));
    return lines(hits.map((h) => one(h.rel) + (h.snippet ? `: ${one(h.snippet)}` : '')), most, 'Nothing found.');
  }

  private async links(a: Args): Promise<string> {
    const asked = inVault(text(a, 'note', true));
    const docs = await this.docs();
    const notes = docs.filter((d) => d.text !== undefined && /\.md$/i.test(d.rel));
    this.graph ??= buildGraph(notes.map((d) => ({ id: d.rel, relPath: d.rel, text: d.text! })));
    const g = this.graph;
    const names = buildLinkIndex(g.notes.map((n) => ({ id: n.id, relPath: n.relPath, name: n.name })));
    const found = resolveLink({ target: asked, syntax: 'wikilink' }, '', names);
    if (found.status === 'dangling') throw new Refused('No such note in the vault.');
    const id = found.id;
    const real = g.edges.filter((e) => e.kind === 'wikilink' || e.kind === 'index');
    const list = (title: string, all: string[]): string => (all.length ? `${title} (${all.length}):\n${lines([...new Set(all)].sort().map((r) => `- ${one(r)}`), 40, '')}` : `${title}: none`);
    const broken = danglingLinks(docs).filter((d) => d.from === id).map((d) => d.target);
    return [
      one(id) + (found.ambiguous ? ` (also: ${found.candidates.slice(1, 4).map(one).join(', ')})` : ''),
      list('Linked from', real.filter((e) => e.to === id).map((e) => e.from)),
      list('Links to', real.filter((e) => e.from === id).map((e) => e.to)),
      ...(broken.length ? [list('Broken links', broken)] : []),
    ].join('\n').slice(0, MOST_CHARS);
  }

  private async recent(a: Args): Promise<string> {
    const [hours, here, most] = [count(a, 'hours', 24, 24 * 90), under(a), count(a, 'limit', 20, 50)];
    const now = Date.now();
    const ago = (ms: number): string => (ms < 3_600_000 ? `${Math.max(0, Math.round(ms / 60_000))}m` : ms < 172_800_000 ? `${Math.round(ms / 3_600_000)}h` : `${Math.round(ms / 86_400_000)}d`);
    const hits = (await this.docs()).filter((d) => here(d.rel) && now - d.mtimeMs <= hours * 3_600_000).sort((x, y) => y.mtimeMs - x.mtimeMs);
    return lines(hits.map((d) => `${ago(now - d.mtimeMs)} ${one(d.rel)}`), most, 'No changes.');
  }

  private async problems(a: Args): Promise<string> {
    const [kind, here, most] = [text(a, 'kind'), under(a), count(a, 'limit', 30, 50)];
    if (kind && !['link', 'orphan', 'frontmatter'].includes(kind)) throw new Refused('"kind" must be link, orphan or frontmatter.');
    const all = listProblems(await this.docs()).filter((p) => here(p.rel) && (!kind || p.kind === kind));
    return lines(all.map((p) => `${p.kind}: ${one(p.rel)}${p.line ? `:${p.line}` : ''}${p.target ? ` -> ${one(p.target).slice(0, 80)}` : ''}`), most, 'No problems.');
  }

  private async cost(a: Args): Promise<string> {
    const most = count(a, 'limit', 15, 50);
    const r = await contextCost(this.root);
    const row = (i: (typeof r.items)[number]): string => `${i.every} / ${i.used} ${i.kind} ${one(i.name)}`;
    return `Estimate, about 4 characters per token.\nEvery session: ${r.every}. On use: ${r.used}.\nEvery session / on use:\n${lines(r.items.map(row), most, 'Nothing found.')}`;
  }
}
