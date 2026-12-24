// Token numbers from Claude Code's session transcripts. Pure. Of every record it keeps only the usage numbers, the model,
// the time and the working folder. Never any message text or title.

export interface Msg {
  session: string; // <project>/<session>; its subagents share it
  at: number;
  input: number;
  output: number;
  cacheWrite: number;
  cacheRead: number;
}
export interface SessionInfo { cwd: string | null; model: string | null; main: boolean }
export interface Ledger {
  msgs: Map<string, Msg>; // by message id: each message counts once, wherever and however often it is logged
  sessions: Map<string, SessionInfo>;
}
export interface SessionUse {
  id: string;
  project: string;
  model: string;
  start: number;
  length: number;
  total: number;
  input: number;
  output: number;
  cacheWrite: number;
  cacheRead: number;
}
export interface UsageReport {
  sessions: number; // all sessions with a log on this computer
  average: number; // tokens per session, over all of them
  month: SessionUse[]; // this calendar month, the most tokens first; only this month's messages count
}

export const newLedger = (): Ledger => ({ msgs: new Map(), sessions: new Map() });

/** <project>/<session>.jsonl and <project>/<session>/subagents/... belong to one session. */
export const sessionOf = (rel: string): string => rel.split('/').slice(0, 2).join('/').replace(/\.jsonl$/i, '');

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** Takes one line of a transcript. Lines without usage, broken or half-written are skipped. */
export function takeUsage(ledger: Ledger, rel: string, line: string): void {
  if (!line.includes('"usage"') || !/"type":\s*"assistant"/.test(line)) return;
  let o: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    o = JSON.parse(line);
  } catch {
    return;
  }
  const u = o?.message?.usage;
  const at = Date.parse(o?.timestamp);
  if (o?.type !== 'assistant' || !u || !Number.isFinite(at)) return;
  const id = String(o.message.id ?? o.requestId ?? o.uuid ?? '');
  if (!id) return;
  const session = sessionOf(rel);
  const old = ledger.msgs.get(id);
  // A repeated line carries the same numbers, or a larger output count once the reply is finished.
  const msg: Msg = {
    session: old?.session ?? session,
    at: old?.at ?? at,
    input: Math.max(old?.input ?? 0, num(u.input_tokens)),
    output: Math.max(old?.output ?? 0, num(u.output_tokens)),
    cacheWrite: Math.max(old?.cacheWrite ?? 0, num(u.cache_creation_input_tokens)),
    cacheRead: Math.max(old?.cacheRead ?? 0, num(u.cache_read_input_tokens)),
  };
  ledger.msgs.set(id, msg);
  const main = !rel.includes('/subagents/');
  const info = ledger.sessions.get(msg.session) ?? { cwd: null, model: null, main: false };
  // The session's own log says where it works and on which model; a subagent's only until that is known.
  if (msg.session === session && (main || !info.main)) {
    if (typeof o.cwd === 'string') info.cwd = o.cwd;
    if (typeof o.message.model === 'string' && !o.message.model.startsWith('<')) info.model = o.message.model;
    info.main ||= main;
  }
  ledger.sessions.set(msg.session, info);
}

interface Sum { first: number; last: number; input: number; output: number; cacheWrite: number; cacheRead: number }
const total = (s: Sum): number => s.input + s.output + s.cacheWrite + s.cacheRead;

function add(into: Map<string, Sum>, m: Msg): void {
  const s = into.get(m.session) ?? { first: m.at, last: m.at, input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };
  s.first = Math.min(s.first, m.at);
  s.last = Math.max(s.last, m.at);
  s.input += m.input;
  s.output += m.output;
  s.cacheWrite += m.cacheWrite;
  s.cacheRead += m.cacheRead;
  into.set(m.session, s);
}

export function usageReport(ledger: Ledger, now: number): UsageReport {
  const d = new Date(now);
  const from = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const to = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
  const all = new Map<string, Sum>();
  const month = new Map<string, Sum>();
  for (const m of ledger.msgs.values()) {
    add(all, m);
    if (m.at >= from && m.at < to) add(month, m);
  }
  const used = [...all.values()].filter((s) => total(s) > 0);
  return {
    sessions: used.length,
    average: used.length ? Math.round(used.reduce((n, s) => n + total(s), 0) / used.length) : 0,
    month: [...month]
      .filter(([, s]) => total(s) > 0)
      .map(([key, s]) => {
        const info = ledger.sessions.get(key);
        const { first, last, ...split } = s;
        // start and length are the whole session's, also when it began last month
        const whole = all.get(key) ?? s;
        return { id: key, project: info?.cwd?.split(/[\\/]/).filter(Boolean).pop() ?? 'Unknown folder', model: info?.model ?? '', start: whole.first, length: whole.last - whole.first, total: total(s), ...split };
      })
      .sort((a, b) => b.total - a.total || b.start - a.start),
  };
}
