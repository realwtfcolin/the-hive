import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { newLedger, takeUsage, usageReport } from '../../src/main/core/usage';
import { readUsage } from '../../src/main/core/usage-read';

const NOW = new Date(2026, 11, 15).getTime();
const line = (id: string, at: Date, input: number, output = 0, extra: object = {}): string =>
  JSON.stringify({ type: 'assistant', timestamp: at.toISOString(), cwd: 'C:\\work\\Demo', message: { id, model: 'm1', usage: { input_tokens: input, output_tokens: output, cache_creation_input_tokens: 2, cache_read_input_tokens: 3 }, content: [{ type: 'text', text: 'SECRET TEXT' }] }, ...extra });
const dec = (day: number): Date => new Date(2026, 11, day, 12);

describe('token usage', () => {
  it('counts a repeated message once, adds subagents to their session and keeps no text', () => {
    const l = newLedger();
    takeUsage(l, 'p/s1.jsonl', line('a', dec(1), 10, 1));
    takeUsage(l, 'p/s1.jsonl', line('a', dec(1), 10, 7)); // the finished reply
    takeUsage(l, 'p/s2.jsonl', line('a', dec(2), 10, 7)); // a resumed session copies it
    takeUsage(l, 'p/s1/subagents/agent-x.jsonl', line('b', dec(3), 100, 0, { cwd: 'C:\\other' }));
    takeUsage(l, 'p/s1.jsonl', 'broken "usage" "type":"assistant"');
    const r = usageReport(l, NOW);
    expect(r).toMatchObject({ sessions: 1, average: 127 });
    expect(r.month).toEqual([expect.objectContaining({ project: 'Demo', model: 'm1', total: 127, input: 110, output: 7, cacheWrite: 4, cacheRead: 6, length: 2 * 86_400_000 })]);
    expect(JSON.stringify([...l.msgs, ...l.sessions, r])).not.toContain('SECRET');
  });

  it('ranks only the messages of this calendar month, the average takes every session', () => {
    const l = newLedger();
    takeUsage(l, 'p/old.jsonl', line('a', new Date(2026, 10, 30, 23, 59), 995));
    takeUsage(l, 'p/both.jsonl', line('b', new Date(2026, 10, 30, 23, 59), 500));
    takeUsage(l, 'p/both.jsonl', line('c', new Date(2026, 11, 1, 0, 1), 5));
    takeUsage(l, 'p/new.jsonl', line('d', dec(2), 95));
    const r = usageReport(l, NOW);
    expect(r.month.map((s) => [s.id, s.total])).toEqual([['p/new', 100], ['p/both', 10]]);
    expect(r).toMatchObject({ sessions: 3, average: Math.round((1000 + 515 + 100) / 3) });
  });

  it('reads only what was added, and leaves a half-written line for later', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-usage-'));
    const file = path.join(dir, 's.jsonl');
    const state = { ledger: newLedger(), offsets: new Map<string, number>() };
    const next = line('b', dec(2), 20);
    fs.writeFileSync(file, `${line('a', dec(1), 10)}\n${next.slice(0, 30)}`);
    await readUsage(state, dir, (rel) => rel.endsWith('.jsonl'));
    expect(state.ledger.msgs.size).toBe(1);
    fs.appendFileSync(file, `${next.slice(30)}\n`);
    await readUsage(state, dir, (rel) => rel.endsWith('.jsonl'));
    expect(usageReport(state.ledger, NOW).month[0]?.total).toBe(40);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
