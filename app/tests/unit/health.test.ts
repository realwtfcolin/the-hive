import { describe, it, expect } from 'vitest';
import { computeHealth } from '../../src/main/core/health';
import type { SearchDoc } from '../../src/main/core/search';

const doc = (rel: string, text?: string): SearchDoc => ({ rel, size: text?.length ?? 0, mtimeMs: 0, text });
const words = Array.from({ length: 40 }, (_, i) => `word${i}`).join(' ');

describe('memory health', () => {
  it('counts orphans, duplicate pairs and warnings (broken links, broken frontmatter)', () => {
    const h = computeHealth([
      doc('a.md', '[[b]] [[missing]]'),
      doc('b.md', 'linked'),
      doc('lonely.md', 'nothing links here'),
      doc('bad.md', '---\nnot yaml at all\n---\n[[b]]'),
      doc('copy1.md', `[[b]] ${words}`),
      doc('copy2.md', `[[b]] ${words}`),
      doc('photo.png'),
    ]);
    expect(h).toEqual({ orphans: 1, duplicates: 1, warnings: 2 });
  });

  it('does not count an embed of an existing picture as a broken link', () => {
    const h = computeHealth([doc('a/one.md', '![[sub/photo.png]] [[b]]'), doc('a/sub/photo.png'), doc('b.md', '[[one]]')]);
    expect(h.warnings).toBe(0);
  });

  it('ignores the trash folder', () => {
    const h = computeHealth([doc('_to_delete/old.md', '[[gone]]'), doc('_to_delete/x/old2.md', words), doc('keep.md', words)]);
    expect(h).toEqual({ orphans: 1, duplicates: 0, warnings: 0 });
  });
});
