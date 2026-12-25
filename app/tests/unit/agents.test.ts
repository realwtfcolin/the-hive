// Agent detection on made-up transcripts (never real ones), and where the bees go.
import { afterAll, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { AgentWatch, isTranscript, type AgentWork } from '../../src/main/agents';
import { inShell, isWorking, newLog, relIn, takeLine } from '../../src/main/core/agent-log';
import { Swarm, tileOf } from '../../src/renderer/honey/swarm';
import { buildHoneycomb, cellXY } from '../../src/renderer/panes/honeycomb-layout';

const ROOT = path.join(os.tmpdir(), 'made-up-vault');
const T0 = Date.UTC(2026, 0, 1, 12);
const time = (ms: number): string => new Date(ms).toISOString();
let n = 0;
const tool = (at: number, name: string, input: object, id = `t${n++}`): string =>
  JSON.stringify({ parentUuid: 'x', message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }], stop_reason: 'tool_use' }, type: 'assistant', timestamp: time(at), cwd: ROOT });
const result = (at: number, id: string): string =>
  JSON.stringify({ parentUuid: 'x', type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'SECRET-TEXT' }] }, timestamp: time(at), cwd: ROOT });
const end = (at: number): string => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: 'SECRET-TEXT' }], stop_reason: 'end_turn' }, timestamp: time(at), cwd: ROOT });

describe('agent transcripts (V1.3.0)', () => {
  const dirs: string[] = [];
  afterAll(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

  it('takes the tool, the file and the time, and no text', () => {
    const log = newLog();
    takeLine(log, tool(T0, 'Read', { file_path: path.join(ROOT, 'a', 'x.md') }, 'r'));
    expect([log.act, relIn(ROOT, log.file), log.fileAt]).toEqual(['read', 'a/x.md', T0]);
    takeLine(log, result(T0 + 1000, 'r'));
    for (const [name, input] of [['Edit', { file_path: 'b.ts', new_string: 'SECRET-TEXT' }], ['Write', { file_path: 'b.ts', content: 'SECRET-TEXT' }], ['MultiEdit', { file_path: 'b.ts' }], ['NotebookEdit', { notebook_path: 'b.ts' }]] as const) {
      takeLine(log, tool(T0 + 2000, name, input));
      expect([name, log.act, relIn(ROOT, log.file)]).toEqual([name, 'write', 'b.ts']);
    }
    takeLine(log, tool(T0 + 3000, 'Bash', { command: 'echo SECRET-TEXT' }, 'sh'));
    expect(relIn(ROOT, log.file)).toBe('b.ts'); // a command names no file
    expect(inShell(log, T0 + 60_000)).toBe(true);
    takeLine(log, result(T0 + 61_000, 'sh'));
    expect(inShell(log, T0 + 70_000)).toBe(false);
    for (const bad of ['', '{"type":"assistant"', '{"type":"assistant"}', '{"type":"assistant","timestamp":"no"}', '{"type":"custom-title","customTitle":"x"}']) takeLine(log, bad);
    expect(JSON.stringify({ ...log, running: [...log.running] })).not.toContain('SECRET-TEXT');
  });

  it('works while records come in or a tool runs, and stops at the end of a turn', () => {
    const log = newLog();
    takeLine(log, tool(T0, 'Bash', {}, 'long'));
    expect(isWorking(log, T0 + 4 * 60_000)).toBe(true); // a long command
    expect(isWorking(log, T0 + 6 * 60_000)).toBe(false);
    takeLine(log, result(T0, 'long'));
    expect(isWorking(log, T0 + 80_000)).toBe(true);
    expect(isWorking(log, T0 + 100_000)).toBe(false);
    takeLine(log, end(T0));
    expect(isWorking(log, T0 + 10_000)).toBe(false);
  });

  it('knows paths inside the watched folder from others', () => {
    expect(relIn(ROOT, ROOT)).toBe('');
    expect(relIn(ROOT, path.join(ROOT, '..notes', 'a.md'))).toBe('..notes/a.md');
    expect(relIn(ROOT, path.join(ROOT, '..', 'other', 'a.md'))).toBe(null);
    expect(relIn(ROOT, null)).toBe(null);
  });

  it('follows sessions and subagents as they are written, and nothing else', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-agents-'));
    dirs.push(dir);
    const id = '00000000-0000-4000-8000-000000000001';
    expect(isTranscript(`p/${id}.jsonl`)).toBe(true);
    expect(isTranscript(`p/${id}/subagents/agent-a1.jsonl`)).toBe(true);
    expect(isTranscript(`p/${id}/subagents/model-calls/calls.jsonl`)).toBe(false);
    expect(isTranscript('p/memory/notes.jsonl')).toBe(false);
    fs.mkdirSync(path.join(dir, 'p', id, 'subagents'), { recursive: true });
    const main = path.join(dir, 'p', `${id}.jsonl`);
    const sub = path.join(dir, 'p', id, 'subagents', 'agent-a1.jsonl');
    const now = Date.now();
    fs.writeFileSync(main, tool(now, 'Read', { file_path: path.join(ROOT, 'a.md') }) + '\n');
    fs.writeFileSync(sub, tool(now, 'Edit', { file_path: path.join(ROOT, 'b.md') }) + '\n');
    const got: AgentWork[][] = [];
    const w = new AgentWatch(ROOT, (l) => got.push(l), dir);
    await w.tick(now);
    expect(got.at(-1)!.map((a) => [a.file, a.act]).sort()).toEqual([['a.md', 'read'], ['b.md', 'write']]);
    expect(got.at(-1)!.every((a) => a.home === '' && !a.id.includes(id))).toBe(true);
    const line = tool(now + 500, 'Write', { file_path: path.join(ROOT, 'c.md') }) + '\n';
    fs.appendFileSync(main, line.slice(0, 40)); // half a record: wait for the rest
    await w.tick(now + 600);
    expect(got.length).toBe(1);
    fs.appendFileSync(main, line.slice(40));
    await w.tick(now + 700);
    expect(got.at(-1)!.map((a) => a.file).sort()).toEqual(['b.md', 'c.md']);
    fs.appendFileSync(main, end(now + 800) + '\n');
    await w.tick(now + 6_000);
    expect(got.at(-1)!.map((a) => a.file)).toEqual(['b.md']);
    w.stop();
  });
});

describe('bees (V1.3.0)', () => {
  const map = buildHoneycomb({ name: 'v', kind: 'folder', children: [{ name: 'a', kind: 'folder', children: ['x.md', 'y.md', 'z.md'].map((name) => ({ name, kind: 'file' as const })) }] });
  const view = { x: 0, y: 0, k: 4 };
  const work = (id: string, file: string | null, act: AgentWork['act'], at: number, shell = false): AgentWork => ({ id, file, home: '', act, shell, at, sub: false, since: T0, longer: false });
  const run = (s: Swarm, from: number, ms: number, still = false): void => {
    for (let t = from; t < from + ms; t += 33) s.step(map, view, 800, 600, t, 33, still);
  };
  const near = (s: Swarm, id: string, rel: string): number => {
    const [x, y] = cellXY(map.cells[map.byRel.get(rel)!]);
    return Math.hypot(s.bees.get(id)!.x - x, s.bees.get(id)!.y - y);
  };

  it('sends one bee per agent to its file, beside each other, and away when the agent stops', () => {
    const s = new Swarm();
    s.setAgents([work('1', 'a/x.md', 'write', T0), work('2', 'a/x.md', 'read', T0), work('3', null, 'other', 0)], T0);
    run(s, T0, 5000);
    expect(s.count()).toMatchObject({ all: 3, agents: 3 });
    const [one, two] = [s.bees.get('1')!, s.bees.get('2')!];
    expect(near(s, '1', 'a/x.md')).toBeLessThan(10);
    expect(near(s, '2', 'a/x.md')).toBeLessThan(10);
    expect(Math.hypot(one.x - two.x, one.y - two.y)).toBeGreaterThan(5);
    expect([one.busy, two.busy, two.landed]).toEqual([true, false, true]);
    s.setAgents([work('2', 'a/x.md', 'read', T0)], T0 + 5000);
    expect(s.count().all).toBe(1);
    run(s, T0 + 5000, 5000);
    expect([...s.bees.keys()]).toEqual(['2']);
  });

  it('sends a visitor to a change nobody claims, or the agent whose command made it', () => {
    const s = new Swarm();
    s.setAgents([work('1', 'a/x.md', 'write', T0)], T0);
    s.noteChange({ path: 'a/x.md', source: 'live' }, T0); // the agent's own write
    s.noteChange({ path: 'a/y.md', source: 'live' }, T0);
    s.noteChange({ path: 'a/z.md', source: 'mtime' }, T0); // an old change
    run(s, T0, 5000);
    expect(s.count()).toMatchObject({ all: 2, agents: 1 });
    run(s, T0 + 5000, 12_000);
    expect(s.count()).toMatchObject({ all: 1, agents: 1 });
    s.setAgents([work('1', 'a/x.md', 'write', T0, true)], T0 + 20_000);
    s.noteChange({ path: 'a/z.md', source: 'live' }, T0 + 20_000);
    run(s, T0 + 20_000, 5000);
    expect(s.count().all).toBe(1);
    expect(near(s, '1', 'a/z.md')).toBeLessThan(10);
  });

  it('flies in and out by the left and right edges only, at any window size and zoom', () => {
    for (const [w, h, k] of [[800, 600, 4], [1920, 1080, 1], [420, 900, 9]]) {
      const s = new Swarm();
      const at = { x: 0, y: 0, k };
      const off = (id: string): number => (Math.abs(s.bees.get(id)!.x) * k) - w / 2;
      const high = (id: string): number => Math.abs(s.bees.get(id)!.y) * k;
      s.setAgents([work('1', 'a/x.md', 'write', T0), work('2', 'a/y.md', 'write', T0)], T0);
      s.step(map, at, w, h, T0, 0, false);
      for (const id of ['1', '2']) {
        expect(off(id)).toBeGreaterThan(40);
        expect(high(id)).toBeLessThan(h / 2);
      }
      expect(s.bees.get('1')!.x * s.bees.get('2')!.x).toBeLessThan(0); // one from each side
      for (let t = T0; t < T0 + 8000; t += 33) s.step(map, at, w, h, t, 33, false);
      s.setAgents([], T0 + 8000);
      const last = new Map<string, { off: number; high: number }>();
      for (let t = T0 + 8000; t < T0 + 20_000 && s.bees.size; t += 33) {
        s.step(map, at, w, h, t, 33, false);
        for (const id of s.bees.keys()) {
          expect(high(id)).toBeLessThan(h / 2);
          last.set(id, { off: off(id), high: high(id) });
        }
      }
      expect(s.bees.size).toBe(0);
      for (const end of last.values()) expect(end.off).toBeGreaterThan(20); // last seen at a side edge
    }
  });

  it('draws the bees after every word on the map, and flies none behind the hive', () => {
    const src = (name: string): string => fs.readFileSync(new URL(`../../src/renderer/honey/${name}`, import.meta.url), 'utf8');
    const painter = src('painter.ts');
    for (const words of ['layer(this.text)', 'drawCarries(g,', 'this.say(g,']) {
      expect(painter.indexOf(words)).toBeGreaterThan(-1);
      expect(painter.indexOf('drawBees(g,')).toBeGreaterThan(painter.indexOf(words));
      expect(painter.indexOf('drawQueen(g,')).toBeGreaterThan(painter.indexOf(words));
    }
    expect(painter + src('bee-art.ts')).not.toMatch(/drifter|dark: true/i);
  });

  it('draws the bees once more on a click-through canvas above the suggestion button', () => {
    const src = (path: string): string => fs.readFileSync(new URL(`../../src/renderer/${path}`, import.meta.url), 'utf8');
    const mark = src('panes/QueenMark.tsx');
    expect(mark.indexOf('className="queen-over"')).toBeGreaterThan(mark.indexOf('className="queen-mark"'));
    expect(src('app/panels.css')).toMatch(/\.queen-over \{[^}]*z-index: 1;[^}]*pointer-events: none;/);
    const painter = src('honey/painter.ts');
    const over = painter.slice(painter.indexOf('drawOverMark(this.markerOver'));
    expect(over.indexOf('drawBees(top,')).toBeGreaterThan(-1);
    expect(over.indexOf('drawQueen(top,')).toBeGreaterThan(over.indexOf('drawBees(top,'));
  });

  it('sits still with reduced motion, and finds the folder of a file that is gone', () => {
    const s = new Swarm();
    s.setAgents([work('1', 'a/y.md', 'write', T0)], T0);
    run(s, T0, 100, true);
    const { x, y } = s.bees.get('1')!;
    run(s, T0 + 100, 1000, true);
    expect([s.bees.get('1')!.x, s.bees.get('1')!.y]).toEqual([x, y]);
    expect(near(s, '1', 'a/y.md')).toBeLessThan(10);
    expect(tileOf(map, 'a/gone/deep.md')!.rel).toBe('a');
  });
});
