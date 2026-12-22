// Which Claude Code agents are working right now, and on which file of the watched folder: one bee on the map for each.
// Read-only on Claude Code's session transcripts (one JSONL file per session and per subagent). Only bytes added since the
// last look are read, agent-log.ts takes the tool name and path out of them, and nothing of them is kept, logged or sent on.
import * as os from 'node:os';
import * as path from 'node:path';
import type { FSWatcher } from 'node:fs';
import { createHash } from 'node:crypto';
import { inShell, isWorking, newLog, relIn, RUNNING_MS, takeLine, type Act, type AgentLog } from './core/agent-log';
import * as ro from './core/ro-fs';

export interface AgentWork {
  id: string; // a hash, not the session id
  file: string | null; // path in the watched folder; null = none yet, or a file outside it
  home: string | null; // the agent's working folder in the watched folder; null = outside it
  act: Act;
  shell: boolean; // running a shell command, which can write files without naming them
  at: number;
  sub: boolean; // a subagent, not a session
  since: number; // when it began the work it is doing now
  longer: boolean; // it began earlier: the start of its transcript was not read
}

const TICK_MS = 1_000;
const RESCAN_MS = 60_000; // full look at the folder, in case a change event was missed
const FIRST_BYTES = 1024 * 1024; // how far back a transcript is read the first time
const MOST_BYTES = 4 * 1024 * 1024;
// <project>/<session>.jsonl and <project>/<session>/subagents/.../agent-<id>.jsonl; other .jsonl files are not transcripts
const TRANSCRIPT = /^[^/]+\/([0-9a-f-]{36}\.jsonl|[0-9a-f-]{36}\/subagents\/(.+\/)?agent-[^/]+\.jsonl)$/i;
export const isTranscript = (rel: string): boolean => TRANSCRIPT.test(rel);

/** THE_HIVE_AGENTS_DIR (tests) or Claude Code's own folder. */
export const agentsDir = (env: NodeJS.ProcessEnv = process.env): string =>
  env.THE_HIVE_AGENTS_DIR || path.join(env.USERPROFILE || os.homedir(), '.claude', 'projects');

interface Tail {
  offset: number;
  log: AgentLog;
}

export class AgentWatch {
  private tails = new Map<string, Tail>();
  private dirty = new Set<string>();
  private watcher: FSWatcher | null = null;
  private timer: NodeJS.Timeout | null = null;
  private scanned = 0;
  private busy = false;
  private sent = '[]';

  constructor(
    private readonly root: string,
    private readonly send: (list: AgentWork[]) => void,
    private readonly dir: string = agentsDir(),
  ) {}

  start(): void {
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    this.timer.unref?.();
    void this.tick();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.watcher?.close();
    this.watcher = null;
  }

  async tick(now: number = Date.now()): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      if (!this.watcher && this.timer) this.listen();
      if (now - this.scanned >= RESCAN_MS) {
        this.scanned = now;
        await this.scan(now);
      }
      const todo = new Set([...this.dirty, ...this.tails.keys()]);
      this.dirty.clear();
      await Promise.all([...todo].map((rel) => this.read(rel)));
      for (const [rel, t] of this.tails) if (now - t.log.seen > RUNNING_MS) this.tails.delete(rel);
      const list = this.working(now);
      const text = JSON.stringify(list);
      if (text !== this.sent) {
        this.sent = text;
        this.send(list);
      }
    } finally {
      this.busy = false;
    }
  }

  private working(now: number): AgentWork[] {
    return [...this.tails]
      .filter(([, t]) => isWorking(t.log, now))
      .map(([rel, { log }]) => ({
        id: createHash('sha1').update(rel).digest('hex').slice(0, 12),
        file: relIn(this.root, log.file) || null,
        home: relIn(this.root, log.cwd),
        act: log.act,
        shell: inShell(log, now),
        at: log.fileAt,
        sub: rel.includes('/subagents/'),
        since: log.since,
        longer: log.longer,
      }))
      .sort((a, b) => (a.id < b.id ? -1 : 1));
  }

  private listen(): void {
    try {
      this.watcher = ro.watch(this.dir, { recursive: true }, (_ev, name) => {
        const rel = String(name ?? '').replace(/\\/g, '/');
        if (isTranscript(rel)) this.dirty.add(rel);
      });
      this.watcher.on('error', () => {
        this.watcher?.close();
        this.watcher = null;
      });
    } catch {
      this.watcher = null; // no Claude Code folder (yet): the next tick tries again
    }
  }

  /** Finds transcripts that changed recently. */
  private async scan(now: number, here = '', depth = 0): Promise<void> {
    let entries;
    try {
      entries = await ro.readdir(path.join(this.dir, here));
    } catch {
      return;
    }
    await Promise.all(
      entries.map(async (e) => {
        const rel = here ? `${here}/${e.name}` : e.name;
        if (e.isDirectory()) {
          if (depth !== 2 || e.name === 'subagents') if (depth < 4) await this.scan(now, rel, depth + 1);
        } else if (isTranscript(rel) && !this.tails.has(rel)) {
          const s = await ro.stat(path.join(this.dir, rel)).catch(() => null);
          if (s && now - s.mtimeMs < RUNNING_MS) this.dirty.add(rel);
        }
      }),
    );
  }

  /** Reads what was added to one transcript since the last look. */
  private async read(rel: string): Promise<void> {
    const file = path.join(this.dir, rel);
    try {
      const { size } = await ro.stat(file);
      let t = this.tails.get(rel);
      if (!t || size < t.offset) this.tails.set(rel, (t = { offset: Math.max(0, size - FIRST_BYTES), log: newLog() }));
      if (!t.log.since) t.log.longer = t.offset > 0;
      if (size === t.offset) return;
      if (size - t.offset > MOST_BYTES) t.offset = size - FIRST_BYTES;
      const bytes = await ro.readRange(file, t.offset, size - t.offset);
      const end = bytes.lastIndexOf(10) + 1; // a half-written last line waits for the next look
      for (const line of bytes.subarray(0, end).toString('utf8').split('\n')) takeLine(t.log, line);
      t.offset += end;
    } catch {
      this.tails.delete(rel); // gone or locked: the next change brings it back
    }
  }
}
