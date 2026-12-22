// Reads which file a Claude Code agent is working on from its session transcript. Pure. Of every record it keeps only the
// tool's name and file path, the working folder, the time and whether a tool is still running. Never any text.
import * as path from 'node:path';

export type Act = 'write' | 'read' | 'other';
export interface AgentLog {
  cwd: string | null;
  file: string | null; // absolute path of the last file it read or wrote
  act: Act;
  fileAt: number; // when that was
  seen: number; // time of its newest record
  running: Map<string, boolean>; // tools without a result yet; true = a shell command
  shellAt: number; // when the last shell command ended
  ended: boolean; // its turn is over
  since: number; // when it began the work it is doing now
  longer: boolean; // it began before that: the start of the transcript was not read
}

/** Working = a record in the last WINDOW_MS, or a tool that is still running (long builds and tests write nothing). */
export const WINDOW_MS = 90_000;
export const RUNNING_MS = 5 * 60_000;
export const ENDED_MS = 4_000;
const MAX_LINE = 1024 * 1024; // longer records are copies of whole requests

const WRITES = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const SHELLS = new Set(['Bash', 'PowerShell']);
const READS = new Set(['Read', 'NotebookRead', 'Grep', 'Glob', 'LS']);

export const newLog = (): AgentLog => ({ cwd: null, file: null, act: 'other', fileAt: 0, seen: 0, running: new Map(), shellAt: 0, ended: false, since: 0, longer: false });

/** Takes one line of a transcript. Unknown, broken or half-written lines are skipped. */
export function takeLine(log: AgentLog, line: string): void {
  if (line.length > MAX_LINE || !/"type":\s*"(assistant|user)"/.test(line) || line.startsWith('{"type":"api-request')) return;
  let o: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    o = JSON.parse(line);
  } catch {
    return;
  }
  if (o?.type !== 'assistant' && o?.type !== 'user') return;
  const at = Date.parse(o.timestamp);
  if (!Number.isFinite(at)) return;
  // A new stretch of work: the first record, or the first after a turn ended or a long silence.
  if (!log.since) log.since = at;
  else if (log.ended || at - log.seen > RUNNING_MS) [log.since, log.longer] = [at, false];
  log.seen = Math.max(log.seen, at);
  if (typeof o.cwd === 'string') log.cwd = o.cwd;
  const parts: any[] = Array.isArray(o.message?.content) ? o.message.content : []; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (o.type === 'user') {
    log.ended = false;
    for (const p of parts) {
      if (p?.type !== 'tool_result') continue;
      if (log.running.get(p.tool_use_id)) log.shellAt = at;
      log.running.delete(p.tool_use_id);
    }
    return;
  }
  for (const p of parts) {
    if (p?.type !== 'tool_use') continue;
    log.running.set(String(p.id), SHELLS.has(p.name));
    const act: Act = WRITES.has(p.name) ? 'write' : READS.has(p.name) ? 'read' : 'other';
    const file = p.input?.file_path ?? p.input?.notebook_path ?? p.input?.path;
    if (act === 'other' || typeof file !== 'string' || !file) continue;
    log.file = path.isAbsolute(file) || !log.cwd ? file : path.join(log.cwd, file);
    log.act = act;
    log.fileAt = at;
  }
  const why = o.message?.stop_reason;
  log.ended = why === 'end_turn' || why === 'stop_sequence' || why === 'refusal';
  if (log.ended) log.running.clear();
}

export function isWorking(log: AgentLog, now: number): boolean {
  const age = now - log.seen;
  return age < (log.ended ? ENDED_MS : log.running.size ? RUNNING_MS : WINDOW_MS);
}

/** Is a shell command of this agent running, or did one just end? Its writes carry no file path. */
export const inShell = (log: AgentLog, now: number): boolean => now - log.shellAt < 4_000 || [...log.running.values()].includes(true);

/** Path inside the watched folder with forward slashes ('' = the folder itself), or null when it is outside. */
export function relIn(root: string, file: string | null): string | null {
  if (!file) return null;
  const rel = path.relative(root, file);
  return rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel) ? null : rel.split(path.sep).join('/');
}
