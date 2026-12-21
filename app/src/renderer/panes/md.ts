// Tiny, safe markdown parser. Output is plain data (never HTML), so a hostile note cannot inject markup:
// the renderer turns these nodes into React elements, which escape all text. Raw HTML in a note stays literal text.
export type Inline =
  | { t: 'text'; v: string }
  | { t: 'code'; v: string }
  | { t: 'b' | 'i'; c: Inline[] }
  | { t: 'note'; target: string; label: string } // internal link to another note (wikilink or local .md link)
  | { t: 'ext'; href: string; c: Inline[] }; // external link: shown, never navigated (the app is local-only)

export type Block =
  | { t: 'h'; level: number; c: Inline[] }
  | { t: 'p'; c: Inline[] }
  | { t: 'list'; ordered: boolean; items: Inline[][] }
  | { t: 'quote'; c: Block[] }
  | { t: 'code'; lang: string; v: string }
  | { t: 'hr' };

const SAFE_URL = /^(https?:|mailto:)/i;

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  const push = (v: string): void => {
    if (v) out.push({ t: 'text', v });
  };
  // Order matters: code first, then wikilinks, then md links/images, then bold/italic.
  const re = /(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)|!?\[\[([^\[\]\n]+?)\]\]|(!?)\[([^\]\n]*)\]\(([^)\s]*)(?:\s+"[^"]*")?\)|\*\*([^*\n]+?)\*\*|__([^_\n]+?)__|\*([^*\n]+?)\*|(?<![A-Za-z0-9])_([^_\n]+?)_(?![A-Za-z0-9])/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    push(s.slice(last, m.index));
    last = m.index + m[0].length;
    if (m[1] !== undefined) out.push({ t: 'code', v: m[2].trim() });
    else if (m[3] !== undefined) {
      const inner = m[3];
      const pipe = inner.indexOf('|');
      const tgt = (pipe >= 0 ? inner.slice(0, pipe) : inner).split('#')[0].trim();
      const label = pipe >= 0 ? inner.slice(pipe + 1).trim() : inner.trim();
      if (tgt) out.push({ t: 'note', target: tgt, label: label || tgt });
      else push(label);
    } else if (m[6] !== undefined) {
      const isImage = m[4] === '!';
      const label = m[5];
      let href = m[6];
      if (isImage) push(`[image: ${label || href}]`); // images are never fetched
      else if (SAFE_URL.test(href)) out.push({ t: 'ext', href, c: parseInline(label || href) });
      else if (/^[a-z][a-z0-9+.-]*:/i.test(href)) push(label); // javascript:, file:, data:, ...: drop the link, keep the words
      else {
        href = href.split('#')[0];
        try {
          href = decodeURIComponent(href);
        } catch {
          /* keep raw */
        }
        if (/\.md$/i.test(href)) out.push({ t: 'note', target: href, label: label || href });
        else push(label);
      }
    } else if (m[7] !== undefined || m[8] !== undefined) out.push({ t: 'b', c: parseInline((m[7] ?? m[8]) as string) });
    else out.push({ t: 'i', c: parseInline((m[9] ?? m[10]) as string) });
  }
  push(s.slice(last));
  return out;
}

export function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const out: Block[] = [];
  let i = 0;
  const para: string[] = [];
  const flush = (): void => {
    if (para.length) out.push({ t: 'p', c: parseInline(para.join(' ')) });
    para.length = 0;
  };
  while (i < lines.length) {
    const line = lines[i];
    const fence = /^\s*(```+|~~~+)\s*([\w-]*)/.exec(line);
    if (fence) {
      flush();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith(fence[1])) buf.push(lines[i++]);
      i++;
      out.push({ t: 'code', lang: fence[2], v: buf.join('\n') });
      continue;
    }
    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (h) {
      flush();
      out.push({ t: 'h', level: h[1].length, c: parseInline(h[2]) });
      i++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flush();
      out.push({ t: 'hr' });
      i++;
      continue;
    }
    if (/^\s*>/.test(line)) {
      flush();
      const buf: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push({ t: 'quote', c: parseBlocks(buf.join('\n')) });
      continue;
    }
    const li = /^\s*([-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (li) {
      flush();
      const ordered = /\d/.test(li[1]);
      const items: Inline[][] = [];
      while (i < lines.length) {
        const mm = /^\s*([-*+]|\d+[.)])\s+(.*)$/.exec(lines[i]);
        if (!mm || /\d/.test(mm[1]) !== ordered) break;
        let text = mm[2];
        i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) text += ' ' + lines[i++].trim();
        items.push(parseInline(text));
      }
      out.push({ t: 'list', ordered, items });
      continue;
    }
    if (!line.trim()) {
      flush();
      i++;
      continue;
    }
    para.push(line.trim());
    i++;
  }
  flush();
  return out;
}

/** Every link target in a block list, used by tests and by the preview to find unresolved links. */
export function noteTargets(blocks: Block[]): string[] {
  const out: string[] = [];
  const walkI = (xs: Inline[]): void => {
    for (const x of xs) {
      if (x.t === 'note') out.push(x.target);
      else if (x.t === 'b' || x.t === 'i' || x.t === 'ext') walkI(x.c);
    }
  };
  const walkB = (bs: Block[]): void => {
    for (const b of bs) {
      if (b.t === 'h' || b.t === 'p') walkI(b.c);
      else if (b.t === 'list') b.items.forEach(walkI);
      else if (b.t === 'quote') walkB(b.c);
    }
  };
  walkB(blocks);
  return out;
}
