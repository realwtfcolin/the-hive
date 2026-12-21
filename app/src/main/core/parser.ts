// Pure text parsing: frontmatter and links. No disk access.
export interface Frontmatter {
  data: Record<string, string>;
  ok: boolean;
  body: string;
}

export interface RawLink {
  target: string; // note name, file name or path (without heading/alias)
  heading?: string;
  alias?: string;
  syntax: 'wikilink' | 'mdlink';
}

/** Splits a leading `---` block. Broken or missing YAML gives ok=false and the whole text as body. Duplicate keys: last wins. */
export function parseFrontmatter(raw: string): Frontmatter {
  let text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  text = text.replace(/\r\n?/g, '\n');
  if (!text.startsWith('---\n')) return { data: {}, ok: false, body: text };
  const end = text.indexOf('\n---', 4);
  if (end < 0) return { data: {}, ok: false, body: text };
  const block = text.slice(4, end);
  const after = text.indexOf('\n', end + 1);
  const body = after < 0 ? '' : text.slice(after + 1);
  const data: Record<string, string> = {};
  let ok = true;
  for (const line of block.split('\n')) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (/^\s/.test(line)) continue; // nested/continuation line: ignored
    const m = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) {
      ok = false;
      continue;
    }
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"') && v.length > 1) || (v.startsWith("'") && v.endsWith("'") && v.length > 1)) {
      v = v.slice(1, -1);
    }
    data[m[1]] = v;
  }
  return { data, ok, body };
}

/** Removes fenced and inline code so links inside code are ignored. */
function stripCode(s: string): string {
  return s.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
}

/** `[[target#heading|alias]]` links. Embeds `![[x]]` count as links too. */
export function extractWikilinks(body: string): RawLink[] {
  const out: RawLink[] = [];
  const re = /\[\[([^\[\]\n]+?)\]\]/g;
  const text = stripCode(body);
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    let inner = m[1];
    let alias: string | undefined;
    const pipe = inner.indexOf('|');
    if (pipe >= 0) {
      alias = inner.slice(pipe + 1).trim();
      inner = inner.slice(0, pipe);
    }
    let heading: string | undefined;
    const hash = inner.indexOf('#');
    if (hash >= 0) {
      heading = inner.slice(hash + 1).trim();
      inner = inner.slice(0, hash);
    }
    const target = inner.trim();
    if (!target) continue; // [[#heading]] points at the same note
    out.push({ target, heading, alias, syntax: 'wikilink' });
  }
  return out;
}

/** `[label](file.md)` links to local markdown files (used by MEMORY.md indexes). */
export function extractMdLinks(body: string): RawLink[] {
  const out: RawLink[] = [];
  const re = /(?<!!)\[([^\]\n]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  const text = stripCode(body);
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    let t = m[2];
    if (/^[a-z][a-z0-9+.-]*:/i.test(t) || t.startsWith('#')) continue; // url or same-note anchor
    let heading: string | undefined;
    const hash = t.indexOf('#');
    if (hash >= 0) {
      heading = t.slice(hash + 1);
      t = t.slice(0, hash);
    }
    try {
      t = decodeURIComponent(t);
    } catch {
      /* keep raw */
    }
    if (!/\.md$/i.test(t)) continue;
    out.push({ target: t, heading, alias: m[1] || undefined, syntax: 'mdlink' });
  }
  return out;
}

export interface ParsedNote {
  frontmatter: Frontmatter;
  title: string;
  links: RawLink[];
}

export function parseNote(raw: string, fileName: string, isIndex: boolean): ParsedNote {
  const fm = parseFrontmatter(raw);
  const links = extractWikilinks(fm.body);
  if (isIndex) links.push(...extractMdLinks(fm.body));
  const h1 = /^#\s+(.+)$/m.exec(fm.body);
  const title = fm.data.title || fm.data.name || (h1 ? h1[1].trim() : fileName.replace(/\.md$/i, ''));
  return { frontmatter: fm, title, links };
}
