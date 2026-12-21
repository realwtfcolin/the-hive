// Full-text search, filters, sort, duplicate and orphan detection. Pure: callers pass already-read text.
import { createHash } from 'node:crypto';
import { buildGraph } from './graph-builder';

export interface SearchDoc {
  rel: string; // forward slashes
  size: number;
  mtimeMs: number;
  text?: string; // only for readable text files
  sensitive?: boolean;
}

export interface SearchFilters {
  project?: string; // top-level folder name
  type?: string; // memory type (user/feedback/project/reference) or 'md' | 'json' | ... (extension)
  changedWithinMs?: number;
  orphansOnly?: boolean;
  sensitiveOnly?: boolean;
}

export type SortKey = 'relevance' | 'name' | 'modified' | 'size';

export interface SearchHit {
  rel: string;
  score: number;
  snippet: string;
  size: number;
  mtimeMs: number;
  sensitive: boolean;
}

export interface DuplicatePair {
  a: string;
  b: string;
  similarity: number; // 1 = identical after normalising
  kind: 'exact' | 'near';
}

interface Entry {
  doc: SearchDoc;
  lowerName: string;
  lowerText: string;
  type: string;
}

export interface SearchIndex {
  entries: Entry[];
  vocab: string[]; // sorted terms
  postings: Map<string, number[]>; // term -> entry ids
  orphans: Set<string>;
  now: number;
}

const TOKEN = /[a-z0-9_]{2,}/g;
export const tokenize = (s: string): string[] => s.toLowerCase().match(TOKEN) ?? [];

function typeOf(doc: SearchDoc): string {
  const m = doc.text?.match(/^---\r?\n[\s\S]*?\btype:\s*([A-Za-z-]+)/);
  if (m) return m[1].toLowerCase();
  const dot = doc.rel.lastIndexOf('.');
  return dot > doc.rel.lastIndexOf('/') ? doc.rel.slice(dot + 1).toLowerCase() : 'file';
}

/** Notes with no wikilink or index edge in either direction (folder and type hubs do not count). */
export function findOrphans(docs: SearchDoc[]): Set<string> {
  const notes = docs.filter((d) => d.text !== undefined && /\.md$/i.test(d.rel));
  const g = buildGraph(notes.map((d) => ({ id: d.rel, relPath: d.rel, text: d.text! })));
  const linked = new Set<string>();
  for (const e of g.edges) {
    if (e.kind === 'wikilink' || e.kind === 'index') {
      linked.add(e.from);
      linked.add(e.to);
    }
  }
  const out = new Set<string>();
  for (const n of g.notes) if (!n.isIndex && !linked.has(n.id)) out.add(n.relPath);
  return out;
}

export function buildIndex(docs: SearchDoc[], now: number = Date.now()): SearchIndex {
  const entries: Entry[] = docs.map((doc) => ({
    doc,
    lowerName: doc.rel.toLowerCase(),
    lowerText: (doc.text ?? '').toLowerCase(),
    type: typeOf(doc),
  }));
  const postings = new Map<string, number[]>();
  entries.forEach((e, id) => {
    const seen = new Set([...tokenize(e.lowerName), ...tokenize(e.lowerText)]);
    for (const t of seen) {
      const list = postings.get(t);
      if (list) list.push(id);
      else postings.set(t, [id]);
    }
  });
  return { entries, vocab: [...postings.keys()].sort(), postings, orphans: findOrphans(docs), now };
}

/** First index in sorted `vocab` that is >= prefix. */
function lowerBound(vocab: string[], prefix: string): number {
  let lo = 0;
  let hi = vocab.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (vocab[mid] < prefix) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function snippetOf(e: Entry, terms: string[]): string {
  const text = e.doc.text ?? '';
  let at = -1;
  for (const t of terms) {
    at = e.lowerText.indexOf(t);
    if (at >= 0) break;
  }
  if (at < 0) return '';
  const from = Math.max(0, at - 40);
  return text.slice(from, at + 80).replace(/\s+/g, ' ').trim();
}

export function search(
  ix: SearchIndex,
  query: string,
  filters: SearchFilters = {},
  sort: SortKey = 'relevance',
  limit = 200,
): SearchHit[] {
  const terms = tokenize(query);
  let ids: Iterable<number>;
  const scores = new Map<number, number>();
  if (terms.length === 0) {
    ids = ix.entries.keys();
  } else {
    // Every query term (as a prefix) must match; score favours name hits and exact terms.
    let acc: Set<number> | undefined;
    for (const t of terms) {
      const hit = new Set<number>();
      for (let i = lowerBound(ix.vocab, t); i < ix.vocab.length && ix.vocab[i].startsWith(t); i++) {
        const exact = ix.vocab[i] === t ? 2 : 1;
        for (const id of ix.postings.get(ix.vocab[i])!) {
          hit.add(id);
          scores.set(id, (scores.get(id) ?? 0) + exact + (ix.entries[id].lowerName.includes(t) ? 5 : 0));
        }
      }
      acc = acc ? new Set([...acc].filter((id) => hit.has(id))) : hit;
      if (acc.size === 0) return [];
    }
    ids = acc!;
  }
  const out: SearchHit[] = [];
  for (const id of ids) {
    const e = ix.entries[id];
    if (filters.project && e.doc.rel.split('/')[0] !== filters.project) continue;
    if (filters.type && e.type !== filters.type.toLowerCase()) continue;
    if (filters.changedWithinMs && ix.now - e.doc.mtimeMs > filters.changedWithinMs) continue;
    if (filters.orphansOnly && !ix.orphans.has(e.doc.rel)) continue;
    if (filters.sensitiveOnly && !e.doc.sensitive) continue;
    out.push({
      rel: e.doc.rel,
      score: scores.get(id) ?? 0,
      snippet: snippetOf(e, terms),
      size: e.doc.size,
      mtimeMs: e.doc.mtimeMs,
      sensitive: !!e.doc.sensitive,
    });
  }
  const by: Record<SortKey, (a: SearchHit, b: SearchHit) => number> = {
    relevance: (a, b) => b.score - a.score || a.rel.localeCompare(b.rel),
    name: (a, b) => a.rel.localeCompare(b.rel),
    modified: (a, b) => b.mtimeMs - a.mtimeMs,
    size: (a, b) => b.size - a.size,
  };
  return out.sort(by[sort]).slice(0, limit);
}

// ---- Duplicates (balanced: exact match after normalising, or 5-word shingles with Jaccard >= 0.8) ----

const MIN_WORDS = 30; // short notes are skipped: tiny boilerplate files look alike but are not duplicates
const SHINGLE = 5;
const SKETCH = 24;

const words = (text: string): string[] =>
  text.replace(/^---\r?\n[\s\S]*?\r?\n---/, ' ').toLowerCase().match(/[a-z0-9]+/g) ?? [];

const h32 = (s: string): number => parseInt(createHash('md5').update(s).digest('hex').slice(0, 8), 16);

export function findDuplicates(docs: SearchDoc[], threshold = 0.8): DuplicatePair[] {
  interface D { rel: string; sig: string; shingles: Set<number>; sketch: number[] }
  const ds: D[] = [];
  for (const d of docs) {
    if (!d.text) continue;
    const w = words(d.text);
    if (w.length < MIN_WORDS) continue;
    const shingles = new Set<number>();
    for (let i = 0; i + SHINGLE <= w.length; i++) shingles.add(h32(w.slice(i, i + SHINGLE).join(' ')));
    const sketch = [...shingles].sort((a, b) => a - b).slice(0, SKETCH);
    ds.push({ rel: d.rel, sig: createHash('sha1').update(w.join(' ')).digest('hex'), shingles, sketch });
  }
  const pairs = new Map<string, DuplicatePair>();
  const add = (x: D, y: D, similarity: number, kind: 'exact' | 'near'): void => {
    const [a, b] = x.rel < y.rel ? [x.rel, y.rel] : [y.rel, x.rel];
    pairs.set(`${a}\0${b}`, { a, b, similarity, kind });
  };
  // Candidates share at least 3 sketch values, then are verified by true Jaccard similarity.
  const bySketch = new Map<number, number[]>();
  ds.forEach((d, i) => {
    const shared = new Map<number, number>();
    for (const s of d.sketch) {
      for (const j of bySketch.get(s) ?? []) shared.set(j, (shared.get(j) ?? 0) + 1);
    }
    for (const [j, n] of shared) {
      const o = ds[j];
      if (n < 3 && Math.min(d.sketch.length, o.sketch.length) >= 3) continue;
      if (d.sig === o.sig) { add(d, o, 1, 'exact'); continue; }
      let inter = 0;
      for (const s of d.shingles) if (o.shingles.has(s)) inter++;
      const jac = inter / (d.shingles.size + o.shingles.size - inter);
      if (jac >= threshold) add(d, o, Math.round(jac * 1000) / 1000, 'near');
    }
    for (const s of d.sketch) {
      const list = bySketch.get(s);
      if (list) list.push(i);
      else bySketch.set(s, [i]);
    }
  });
  return [...pairs.values()].sort((p, q) => q.similarity - p.similarity || p.a.localeCompare(q.a));
}
