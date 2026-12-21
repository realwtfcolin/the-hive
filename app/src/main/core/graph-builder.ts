// Builds nodes and edges from already-read notes. Pure: no disk access.
import { parseNote } from './parser';
import { buildLinkIndex, resolveLink } from './links';

export interface NoteInput {
  id: string;
  relPath: string; // forward slashes
  text: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  kind: 'wikilink' | 'index' | 'folder-hub' | 'type-hub';
  ambiguous?: boolean;
}

export interface GraphNote {
  id: string;
  relPath: string;
  title: string;
  name?: string;
  description?: string;
  memoryType?: string;
  frontmatterOk: boolean;
  isIndex: boolean;
}

export interface LinkIssue {
  from: string;
  target: string;
  reason: string;
}

export interface GraphData {
  notes: GraphNote[];
  hubs: { id: string; kind: 'folder' | 'type'; label: string }[];
  edges: GraphEdge[];
  dangling: LinkIssue[];
  ambiguous: (LinkIssue & { candidates: string[] })[];
  stats: { links: number; resolved: number; dangling: number; ambiguous: number };
}

export function buildGraph(inputs: NoteInput[]): GraphData {
  const parsed = inputs.map((n) => {
    const file = n.relPath.slice(n.relPath.lastIndexOf('/') + 1);
    const isIndex = /^memory\.md$/i.test(file);
    return { n, isIndex, p: parseNote(n.text, file, isIndex) };
  });
  const ix = buildLinkIndex(parsed.map(({ n, p }) => ({ id: n.id, relPath: n.relPath, name: p.frontmatter.data.name })));

  const notes: GraphNote[] = parsed.map(({ n, p, isIndex }) => ({
    id: n.id,
    relPath: n.relPath,
    title: p.title,
    name: p.frontmatter.data.name,
    description: p.frontmatter.data.description,
    memoryType: p.frontmatter.data.type,
    frontmatterOk: p.frontmatter.ok,
    isIndex,
  }));

  const edges: GraphEdge[] = [];
  const seen = new Set<string>();
  const add = (e: GraphEdge) => {
    const k = `${e.kind}|${e.from}|${e.to}`;
    if (e.from === e.to || seen.has(k)) return;
    seen.add(k);
    edges.push(e);
  };
  const dangling: GraphData['dangling'] = [];
  const ambiguous: GraphData['ambiguous'] = [];
  const stats = { links: 0, resolved: 0, dangling: 0, ambiguous: 0 };

  for (const { n, p, isIndex } of parsed) {
    for (const link of p.links) {
      stats.links++;
      const r = resolveLink(link, n.relPath, ix);
      const kind = isIndex ? 'index' : 'wikilink';
      if (r.status === 'dangling') {
        stats.dangling++;
        dangling.push({ from: n.id, target: link.target, reason: r.reason });
      } else {
        stats.resolved++;
        if (r.status === 'ambiguous') {
          stats.ambiguous++;
          ambiguous.push({ from: n.id, target: link.target, reason: 'matches several notes', candidates: r.candidates });
        }
        add({ from: n.id, to: r.id, kind, ...(r.ambiguous ? { ambiguous: true } : {}) });
      }
    }
  }

  // One hub per folder and per memory type (never pairwise edges).
  const hubs: GraphData['hubs'] = [];
  const hubIds = new Map<string, string>();
  const hub = (kind: 'folder' | 'type', label: string) => {
    const key = `${kind}:${label}`;
    let id = hubIds.get(key);
    if (!id) {
      id = `hub:${key}`;
      hubIds.set(key, id);
      hubs.push({ id, kind, label });
    }
    return id;
  };
  for (const note of notes) {
    const dir = note.relPath.includes('/') ? note.relPath.slice(0, note.relPath.lastIndexOf('/')) : '.';
    add({ from: hub('folder', dir), to: note.id, kind: 'folder-hub' });
    if (note.memoryType) add({ from: hub('type', note.memoryType), to: note.id, kind: 'type-hub' });
  }

  return { notes, hubs, edges, dangling, ambiguous, stats };
}
