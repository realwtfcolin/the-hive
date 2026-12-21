// Builds and caches one search index per project root (read-only), and answers search/duplicate queries.
import * as path from 'node:path';
import * as rofs from './core/ro-fs';
import { listFileInfo } from './core/sizes';
import { buildIndex, findDuplicates, search, type DuplicatePair, type SearchDoc, type SearchFilters, type SearchHit, type SearchIndex, type SortKey } from './core/search';
import { buildGraph } from './core/graph-builder';
import { findSensitive, isSensitivePath } from '../renderer/panes/sensitive';

const TEXT_EXT = /\.(md|markdown|txt|json|jsonc|ya?ml|toml|ini|cfg|js|mjs|cjs|ts|tsx|jsx|css|html|sh|ps1|py|log)$/i;

interface Cached {
  index: SearchIndex;
  docs: SearchDoc[];
}

export class SearchService {
  private cache = new Map<string, Cached>();

  async build(root: string): Promise<{ files: number; orphans: number; ms: number }> {
    const t0 = Date.now();
    const infos = await listFileInfo(root);
    const docs: SearchDoc[] = [];
    for (let i = 0; i < infos.length; i += 16) {
      const batch = await Promise.all(
        infos.slice(i, i + 16).map(async (f): Promise<SearchDoc> => {
          const doc: SearchDoc = { rel: f.rel, size: f.size, mtimeMs: f.mtimeMs };
          if (isSensitivePath(f.rel)) return { ...doc, sensitive: true }; // never read into the index
          if (!TEXT_EXT.test(f.rel)) return doc;
          try {
            const { text } = await rofs.readText(path.join(root, f.rel));
            doc.text = text;
            doc.sensitive = findSensitive(text).length > 0;
          } catch {
            /* vanished or unreadable: indexed by name only */
          }
          return doc;
        }),
      );
      docs.push(...batch);
    }
    const index = buildIndex(docs);
    this.cache.set(root, { index, docs });
    return { files: docs.length, orphans: index.orphans.size, ms: Date.now() - t0 };
  }

  query(root: string, q: string, filters: SearchFilters, sort: SortKey): SearchHit[] {
    const c = this.cache.get(root);
    return c ? search(c.index, q, filters, sort) : [];
  }

  /** Resolved [[wikilink]] pairs between notes (rel -> rel) for the honeycomb map; builds the index if needed. */
  async links(root: string): Promise<Array<[string, string]>> {
    if (!this.cache.has(root)) await this.build(root);
    const notes = this.cache.get(root)!.docs.filter((d) => d.text !== undefined && /\.md$/i.test(d.rel));
    const g = buildGraph(notes.map((d) => ({ id: d.rel, relPath: d.rel, text: d.text! })));
    return g.edges.filter((e) => e.kind === 'wikilink' || e.kind === 'index').map((e): [string, string] => [e.from, e.to]);
  }

  duplicates(root: string): DuplicatePair[] {
    const c = this.cache.get(root);
    return c ? findDuplicates(c.docs) : [];
  }
}
