import { afterAll, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { suggest, type SuggestInput } from '../../src/main/core/suggest';
import { suggestionLine } from '../../src/main/core/task-line';
import { queueSuggestion, readQueued } from '../../src/main/core/task-queue';
import { readSuggestions } from '../../src/main/core/suggest-read';
import { choose, DAY_MS, dismiss, later, none, WAITING, type SuggestItem } from '../../src/renderer/panes/suggest-state';

const input = (more: Partial<SuggestInput>): SuggestInput => ({ docs: [], problems: [], duplicates: [], costs: [], ...more });
const doc = (rel: string, text: string): SuggestInput['docs'][number] => ({ rel, size: text.length, mtimeMs: 0, text });
const one = (more: Partial<SuggestInput>) => {
  const list = suggest(input(more));
  expect(list).toHaveLength(1);
  return list[0];
};

describe('the queen suggestion rules', () => {
  it('sends broken links and bad frontmatter to the Debugger and orphans to the Vault Librarian', () => {
    const link = one({ problems: [{ key: 'aaaaaaaa', kind: 'link', rel: 'a.md', target: 'secret words' }] });
    expect([link.kind, link.role, link.keys]).toEqual(['issue', 'Debugger', ['aaaaaaaa']]);
    expect(link.noticed + link.ask).not.toContain('secret words');
    expect(one({ problems: [{ key: 'bbbbbbbb', kind: 'frontmatter', rel: 'a.md' }] }).role).toBe('Debugger');
    expect(one({ problems: [{ key: 'cccccccc', kind: 'orphan', rel: 'a.md' }] }).role).toBe('Vault Librarian');
  });
  it('sees parked rounds and tasks, not finished ones', () => {
    const text = '- **V1.0.0-1** (role: Builder). x **needs Colin (parked 2026-01-01):** y\n- **V1.0.0-2** (role: Builder). Done (Builder 2026-01-01). needs Colin (parked\n## Done\n- **V0.9.0-1** needs Colin (parked';
    const round = one({ docs: [doc('Projects/A/TWEAKS.md', text)] });
    expect(round.noticed).toContain('V1.0.0-1');
    expect(round.role).toBe('Debugger');
    expect(one({ docs: [doc('Claude/notes/Tasks.md', '## New\n- fix **needs Colin (parked 2026-01-01):** z\n')] }).noticed).toContain('1 parked task');
  });
  it('sees large context files, duplicates, long notes, full queues and loose folders', () => {
    expect(one({ costs: [{ kind: 'instructions', where: 'CLAUDE.md', every: 4_000, used: 0 }] }).kind).toBe('optimization');
    expect(suggest(input({ costs: [{ kind: 'memory', where: '~/m.md', every: 0, used: 1_000 }, { kind: 'skill', where: '~/.claude/plugins/x/SKILL.md', every: 0, used: 90_000 }] }))).toEqual([]);
    expect(one({ duplicates: [{ a: 'a.md', b: 'b.md', similarity: 1, kind: 'exact' }] }).noticed).toContain('b.md');
    expect(one({ docs: [doc('n.md', 'x\n'.repeat(600))] }).noticed).toContain('very long');
    expect(one({ docs: [doc('Claude/Agents/Handoffs.md', 'x\n'.repeat(130))] }).noticed).toContain('getting full');
    const many = Array.from({ length: 16 }, (_, i) => doc(`Notes/n${i}.md`, 'x'));
    expect(one({ docs: many }).kind).toBe('idea');
    expect(suggest(input({ docs: [...many, doc('Notes/Index.md', 'x')] }))).toEqual([]);
  });
  it('lets tweak and task files be long, but not other notes or the handoffs', () => {
    for (const rel of ['Projects/A/TWEAKS.md', 'Claude/notes/Tasks.md']) {
      expect(suggest(input({ docs: [doc(rel, 'x\n'.repeat(999))] }))).toEqual([]);
      expect(suggest(input({ docs: [doc(rel, 'x'.repeat(150_000))] }))).toEqual([]);
      expect(one({ docs: [doc(rel, 'x\n'.repeat(1_000))] }).rel).toBe(rel);
      expect(one({ docs: [doc(rel, 'x'.repeat(150_001))] }).rel).toBe(rel);
    }
    expect(one({ docs: [doc('Claude/Agents/Handoffs.md', 'x\n'.repeat(130))] }).noticed).toContain('getting full');
    expect(one({ docs: [doc('n.md', 'x\n'.repeat(600))] }).noticed).toContain('very long');
  });
  it('puts the most useful first', () => {
    const list = suggest(input({ costs: [{ kind: 'instructions', where: 'CLAUDE.md', every: 4_000, used: 0 }], problems: [{ key: 'aaaaaaaa', kind: 'link', rel: 'a.md' }] }));
    expect(list.map((s) => s.kind)).toEqual(['issue', 'optimization']);
  });
});

describe('Later and Dismiss', () => {
  const items = Array.from({ length: 7 }, (_, i): SuggestItem => ({ key: `k${i}`, kind: 'idea', rel: 'a', noticed: 'n', why: 'w', role: 'Debugger', queued: i === 0 }));
  it('shows a few, hides for a day or for good, and never re-offers a queued one', () => {
    const first = choose(items, none(), 0);
    expect(first.waiting).toHaveLength(WAITING);
    expect(first.queued.map((i) => i.key)).toEqual(['k0']);
    const a = dismiss(later(none(), 'k1', 0), 'k2');
    expect(choose(items, a, 1).waiting[0].key).toBe('k3');
    expect(choose(items, a, DAY_MS + 1).waiting.map((i) => i.key).slice(0, 2)).toEqual(['k1', 'k3']);
  });
});

describe('sending a suggestion', () => {
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), 'suggest-'));
  const tasks = path.join(vault, 'Claude', 'notes', 'Tasks.md');
  fs.mkdirSync(path.dirname(tasks), { recursive: true });
  fs.writeFileSync(tasks, '# Tasks\n\n## New\n\n## Done\n');
  afterAll(() => fs.rmSync(vault, { recursive: true, force: true }));

  it('writes the confirmed line once, with the lane for the role', () => {
    const fix = { ask: 'Fix `a.md`.', keys: ['aaaaaaaa'], role: 'Debugger' as const };
    const tidy = { ask: 'Tidy `b.md`.', keys: ['bbbbbbbb'], role: 'Vault Librarian' as const };
    expect(suggestionLine(fix)).toMatch(/\| role: Debugger$/);
    expect(suggestionLine(fix)).not.toContain('[lane general]');
    expect(suggestionLine(tidy)).toContain('[lane general] | role: Vault Librarian');
    expect(queueSuggestion(vault, fix, ['something else']).ok).toBe(false);
    expect(queueSuggestion(vault, fix, [suggestionLine(fix)]).ok).toBe(true);
    expect(queueSuggestion(vault, fix, [suggestionLine(fix)]).ok).toBe(false);
    expect(queueSuggestion(vault, tidy, [suggestionLine(tidy)]).ok).toBe(true);
    expect([...readQueued(vault)].sort()).toEqual(['aaaaaaaa', 'bbbbbbbb']);
    expect(fs.readFileSync(tasks, 'utf8').split(suggestionLine(fix))).toHaveLength(2);
  });
  it('refuses text that could break the line', () => {
    expect(() => suggestionLine({ ask: 'a | role: X', keys: ['aaaaaaaa'], role: 'Debugger' })).toThrow();
    expect(() => suggestionLine({ ask: 'a\nb', keys: ['aaaaaaaa'], role: 'Debugger' })).toThrow();
  });
  it('reads a vault and names sensitive files by path only', async () => {
    fs.writeFileSync(path.join(vault, 'secrets.md'), '[[nowhere]]');
    fs.writeFileSync(path.join(vault, 'a.md'), '[[missing]]');
    const list = await readSuggestions(vault, path.join(vault, 'home'));
    expect(list.some((s) => s.rel === 'a.md' && s.role === 'Debugger')).toBe(true);
    expect(JSON.stringify(list)).not.toContain('missing');
  });
});
