import { describe, it, expect } from 'vitest';
import { parseFrontmatter, extractWikilinks, extractMdLinks } from '../../src/main/core/parser';
import { buildGraph } from '../../src/main/core/graph-builder';

describe('frontmatter', () => {
  it('parses name/description/type with CRLF and BOM', () => {
    const f = parseFrontmatter('\uFEFF---\r\nname: a\r\ndescription: "d"\r\ntype: user\r\n---\r\nbody');
    expect(f.ok).toBe(true);
    expect(f.data).toEqual({ name: 'a', description: 'd', type: 'user' });
    expect(f.body).toBe('body');
  });
  it('missing, unterminated and broken frontmatter do not throw', () => {
    expect(parseFrontmatter('hello').ok).toBe(false);
    expect(parseFrontmatter('---\nname: a\nno end').ok).toBe(false);
    expect(parseFrontmatter('---\nthis is not yaml\n---\nx').ok).toBe(false);
    expect(parseFrontmatter('').ok).toBe(false);
  });
  it('duplicate keys: last wins', () => {
    expect(parseFrontmatter('---\nname: a\nname: b\n---\n').data.name).toBe('b');
  });
});

describe('links', () => {
  it('parses name, alias, heading, path; ignores code and empty', () => {
    const l = extractWikilinks('[[a]] [[b|Bee]] [[c#H]] [[d/e]] [[#x]] `[[no]]`\n```\n[[no2]]\n```');
    expect(l.map((x) => x.target)).toEqual(['a', 'b', 'c', 'd/e']);
    expect(l[1].alias).toBe('Bee');
    expect(l[2].heading).toBe('H');
  });
  it('md links: only local .md', () => {
    const l = extractMdLinks('- [A](a.md) - desc\n- [W](https://x.com/a.md)\n- [P](p%20q.md#h)\n- ![i](i.png)');
    expect(l.map((x) => x.target)).toEqual(['a.md', 'p q.md']);
  });
});

describe('graph', () => {
  const note = (id: string, relPath: string, text: string) => ({ id, relPath, text });
  it('resolves by name and file name, index edges, hubs, dangling, ambiguous, cycles', () => {
    const g = buildGraph([
      note('i', 'MEMORY.md', '- [Alpha](alpha.md) - x\n- [[beta-name]]\n- [Gone](gone.md)'),
      note('a', 'alpha.md', '---\nname: alpha\ntype: user\n---\n[[beta-name]] [[b2]] [[missing]]'),
      note('b', 'beta.md', '---\nname: beta-name\ntype: user\n---\n[[alpha]]'),
      note('c1', 'x/dup.md', 'hi'),
      note('c2', 'y/dup.md', '[[dup]] 🐝'),
    ]);
    const has = (f: string, t: string, k: string) => g.edges.some((e) => e.from === f && e.to === t && e.kind === k);
    expect(has('i', 'a', 'index')).toBe(true);
    expect(has('i', 'b', 'index')).toBe(true);
    expect(has('a', 'b', 'wikilink')).toBe(true);
    expect(has('b', 'a', 'wikilink')).toBe(true);
    expect(g.dangling.map((d) => d.target).sort()).toEqual(['b2', 'gone.md', 'missing']);
    expect(g.ambiguous).toHaveLength(1);
    expect(g.edges.find((e) => e.from === 'c2' && e.kind === 'wikilink')).toBeUndefined(); // self-match dropped
    expect(g.hubs.filter((h) => h.kind === 'type')).toHaveLength(1);
    expect(g.edges.filter((e) => e.kind === 'type-hub')).toHaveLength(2);
    expect(g.stats.resolved + g.stats.dangling).toBe(g.stats.links);
  });
});
