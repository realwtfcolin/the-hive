// V1.7.0: what the queen suggests, by fixed rules from what The Hive already reads. Pure: no model, no network, no
// transcripts. Only file paths, item numbers and counts go into the words; never text from inside a note.
import { createHash } from 'node:crypto';
import type { CostItem } from './context-cost';
import type { Problem } from './problems';
import type { DuplicatePair, SearchDoc } from './search';
import { safeName } from './task-line';

export type SuggestKind = 'issue' | 'optimization' | 'idea';
export type SuggestRole = 'Debugger' | 'Vault Librarian';

export interface Suggestion {
  key: string; // changes when the thing itself changes, so a dismissed one only comes back then
  keys: string[]; // written into the queue line: an open line with one of them means "already queued"
  kind: SuggestKind;
  rel: string; // the file (or folder) it is about; "~/..." lies outside the vault
  noticed: string;
  why: string;
  ask: string; // what the queued task asks for
  role: SuggestRole;
}

export interface SuggestInput {
  docs: SearchDoc[];
  problems: Problem[];
  duplicates: DuplicatePair[];
  costs: Array<Pick<CostItem, 'kind' | 'where' | 'every' | 'used'>>;
}

export const BIG = { instructions: 3_000, memory: 1_500, skill: 5_000 }; // tokens
export const LONG_LINES = 500;
export const LONG_CHARS = 40_000;
export const QUEUE_LINES = 120;
export const QUEUE_CHARS = 16_000;
export const LOOSE_NOTES = 15;
export const EDITED_LINES = 1_000; // V1.9.6: tweak and task files are edited all the time, so they may be long
export const EDITED_CHARS = 150_000;

const hash = (...parts: string[]): string => createHash('sha1').update(parts.join('\0')).digest('hex').slice(0, 8);
const SKIP = /(^|\/)(_[^/]*|\.[^/]*|history|reports|archive|old)\//i;
const QUEUES = /^Claude\/(Agents\/Handoffs|notes\/Tasks)\.md$/i;
const LOGS = /(log|digest|archive|history)[^/]*\.md$/i;
const EDITED = /(^|\/)TWEAKS\.md$|^Claude\/notes\/Tasks\.md$/i;

type Draft = Omit<Suggestion, 'key' | 'keys'> & { rank: number; sign: string; keys?: string[] };

function parked(docs: SearchDoc[]): Draft[] {
  const out: Draft[] = [];
  for (const d of docs) {
    if (!d.text) continue;
    if (/^Projects\/[^/]+\/TWEAKS\.md$/i.test(d.rel)) {
      for (const line of d.text.split(/^## Done/m)[0].split(/\r?\n/)) {
        const id = /^- \*\*(V\d+\.\d+\.\d+-\d+)\*\*.*needs Colin \(parked/.exec(line)?.[1];
        if (!id || /Done \([A-Za-z ]+ \d{4}-\d\d-\d\d/.test(line)) continue;
        out.push({ rank: 0, sign: id, kind: 'issue', rel: d.rel, role: 'Debugger', noticed: `${id} is parked in \`${d.rel}\`.`, why: 'It will not be built until its blocker is fixed.', ask: `Look into why ${id} in \`${d.rel}\` is parked and fix the cause. Do not re-run it until the cause has changed.` });
      }
    } else if (/^Claude\/notes\/Tasks\.md$/i.test(d.rel)) {
      const n = d.text.split(/^## Done/m)[0].split(/\r?\n/).filter((l) => l.startsWith('- ') && l.includes('**needs Colin (parked')).length;
      if (n) out.push({ rank: 1, sign: String(n), kind: 'issue', rel: d.rel, role: 'Debugger', noticed: `${n} parked ${n === 1 ? 'task' : 'tasks'} in \`${d.rel}\`.`, why: 'Parked tasks wait until someone fixes the blocker.', ask: `Check the parked tasks in \`${d.rel}\` and fix what blocks them. Do not re-run one until its cause has changed.` });
    }
  }
  return out;
}

function broken(problems: Problem[]): Draft[] {
  const by = new Map<string, Problem[]>();
  for (const p of problems) {
    const at = `${p.kind}\0${p.rel}`;
    by.set(at, [...(by.get(at) ?? []), p]);
  }
  return [...by.values()].map((list): Draft => {
    const { kind, rel } = list[0];
    const keys = list.slice(0, 10).map((p) => p.key);
    const base = { rel, keys, sign: list.map((p) => p.key).join(' ') };
    if (kind === 'link') {
      const n = list.length;
      return { ...base, rank: 2, kind: 'issue', role: 'Debugger', noticed: `${n} broken ${n === 1 ? 'link' : 'links'} in \`${rel}\`.`, why: 'Following it leads nowhere.', ask: `Fix the broken ${n === 1 ? 'link' : 'links'} in \`${rel}\`.` };
    }
    if (kind === 'frontmatter') return { ...base, rank: 3, kind: 'issue', role: 'Debugger', noticed: `The frontmatter of \`${rel}\` cannot be read.`, why: 'Its title and tags are lost.', ask: `Fix the unreadable frontmatter in \`${rel}\`.` };
    return { ...base, rank: 8, kind: 'issue', role: 'Vault Librarian', noticed: `\`${rel}\` is an orphan note.`, why: 'Nothing links to it, so it is easily forgotten.', ask: `Link the orphan note \`${rel}\` from a fitting hub, or say why it should stay alone. Do not delete it.` };
  });
}

function big(costs: SuggestInput['costs']): Draft[] {
  const out: Draft[] = [];
  for (const c of costs) {
    if (c.kind !== 'instructions' && c.kind !== 'memory' && c.kind !== 'skill') continue;
    if (/(^|\/)(plugins|skills\/synced)\//i.test(c.where)) continue; // not Colin's to shorten (synced skills are overwritten)
    const tokens = Math.max(c.every, c.used);
    if (tokens <= BIG[c.kind]) continue;
    const what = c.kind === 'instructions' ? 'CLAUDE.md' : c.kind === 'memory' ? 'memory note' : 'skill';
    out.push({ rank: c.every ? 4 : 5, sign: String(Math.floor(tokens / 1_000)), kind: 'optimization', rel: c.where, role: 'Vault Librarian', noticed: `The ${what} \`${c.where}\` is large, about ${tokens} tokens.`, why: c.every ? 'Every session pays for it.' : 'Each use pays for it.', ask: `Shorten the ${what} \`${c.where}\` without losing rules or facts.` });
  }
  return out;
}

function long(docs: SearchDoc[]): Draft[] {
  const out: Draft[] = [];
  for (const d of docs) {
    if (d.text === undefined || !/\.md$/i.test(d.rel) || SKIP.test(d.rel)) continue;
    const lines = d.text.split('\n').length;
    const sign = String(Math.floor(d.text.length / 8_000));
    const queue = QUEUES.test(d.rel);
    const [maxLines, maxChars] = EDITED.test(d.rel) ? [EDITED_LINES, EDITED_CHARS] : queue ? [QUEUE_LINES, QUEUE_CHARS] : [LONG_LINES, LONG_CHARS];
    const over = lines > maxLines || d.text.length > maxChars;
    if (queue) {
      if (over)out.push({ rank: 4, sign, kind: 'optimization', rel: d.rel, role: 'Vault Librarian', noticed: `\`${d.rel}\` is getting full, ${lines} lines.`, why: 'Every run that reads it pays for the old lines.', ask: `Tidy \`${d.rel}\`: close or drop finished lines, keep every open one.` });
    } else if (!LOGS.test(d.rel) && over) {
      out.push({ rank: 7, sign, kind: 'optimization', rel: d.rel, role: 'Vault Librarian', noticed: `\`${d.rel}\` is very long, ${lines} lines.`, why: 'Reading it costs a lot and things get lost in it.', ask: `Split or shorten the long note \`${d.rel}\` without losing facts.` });
    }
  }
  return out;
}

const copies = (pairs: DuplicatePair[]): Draft[] =>
  pairs
    .filter((p) => !SKIP.test(p.a) && !SKIP.test(p.b) && /\.md$/i.test(p.a) && /\.md$/i.test(p.b) && safeName(p.b))
    .map((p) => ({ rank: 6, sign: `${p.b} ${p.kind}`, kind: 'optimization', rel: p.a, role: 'Vault Librarian', noticed: `\`${p.a}\` and \`${p.b}\` are ${p.kind === 'exact' ? 'the same' : 'nearly the same'}.`, why: 'Two copies drift apart.', ask: `Merge the duplicate notes \`${p.a}\` and \`${p.b}\`. Delete nothing; move the spare one to _to_delete.` }));

function loose(docs: SearchDoc[]): Draft[] {
  const folders = new Map<string, string[]>();
  for (const d of docs) {
    const cut = d.rel.lastIndexOf('/');
    if (cut < 0 || !/\.md$/i.test(d.rel) || SKIP.test(d.rel)) continue;
    const dir = d.rel.slice(0, cut);
    folders.set(dir, [...(folders.get(dir) ?? []), d.rel.slice(cut + 1, -3).toLowerCase()]);
  }
  return [...folders]
    .filter(([dir, names]) => names.length > LOOSE_NOTES && !names.some((n) => /(^|[ _-])(index|home|hub|readme|moc)$/.test(n) || n === dir.slice(dir.lastIndexOf('/') + 1).toLowerCase()))
    .map(([dir, names]) => ({ rank: 9, sign: String(Math.floor(names.length / 10)), kind: 'idea', rel: dir, role: 'Vault Librarian', noticed: `\`${dir}\` holds ${names.length} notes and no index.`, why: 'An index note would make them easy to find.', ask: `Add a short index note to the folder \`${dir}\`.` }));
}

/** Most useful first. Files whose names cannot be written to the queue safely are left to the Problems view. */
export function suggest(input: SuggestInput, most = 60): Suggestion[] {
  const all = [...parked(input.docs), ...broken(input.problems), ...big(input.costs), ...long(input.docs), ...copies(input.duplicates), ...loose(input.docs)];
  return all
    .filter((d) => safeName(d.rel))
    .sort((a, b) => a.rank - b.rank || (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0))
    .slice(0, most)
    .map(({ rank, sign, keys, ...s }) => {
      const key = hash(String(rank), s.rel, sign);
      return { ...s, key, keys: keys ?? [hash(String(rank), s.rel, s.noticed.replace(/\d+ (lines|tokens|notes)/g, ''))] };
    });
}
