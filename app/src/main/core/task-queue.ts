// THE ONLY WRITE THE HIVE MAKES TO THE WATCHED VAULT (Colin, 2026-12-22): lines under `## New` in Claude/notes/Tasks.md, after
// an explicit click and a confirm that showed those lines. All of them go in with one write, or none. Nothing runs because of it here. The guard test allows this file by
// name and checks that it writes nothing else. Same guarded rewrite as the dashboard's safewrite.js: read, build, check that
// nobody saved meanwhile, write a temporary file next to the note, put it in place in one step.
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Problem } from './problems';
import { queuedKeys, suggestionLine, taskLines, withTasks } from './task-line';

const TASKS = ['Claude', 'notes', 'Tasks.md'];
const TRIES = 4;
const stamp = (s: fs.Stats): string => `${s.mtimeMs}:${s.size}:${s.ino}`;

/** The queue note, or null when it is missing, a link, or not really inside the vault. */
export function tasksFile(vault: string): string | null {
  try {
    const file = path.join(fs.realpathSync(vault), ...TASKS);
    return fs.lstatSync(file).isFile() && fs.realpathSync(file).toLowerCase() === file.toLowerCase() ? file : null;
  } catch {
    return null;
  }
}

export function readQueued(vault: string): Set<string> {
  const file = tasksFile(vault);
  return file ? queuedKeys(fs.readFileSync(file, 'utf8')) : new Set();
}

export interface Queued {
  ok: boolean;
  error?: string;
}

/** `shown` are the lines Colin confirmed: anything else is refused. `between` is for the test: another program saving meanwhile. */
export function queueTask(vault: string, problems: Problem[], shown: string[], between: () => void = () => undefined): Queued {
  return queueLines(vault, taskLines(problems), problems.map((p) => p.key), shown, between);
}

/** The queen's suggestion, confirmed the same way and written by the same code. */
export function queueSuggestion(vault: string, suggestion: Parameters<typeof suggestionLine>[0], shown: string[], between: () => void = () => undefined): Queued {
  return queueLines(vault, [suggestionLine(suggestion)], suggestion.keys, shown, between);
}

function queueLines(vault: string, lines: string[], keys: string[], shown: string[], between: () => void): Queued {
  if (lines.length !== shown.length || lines.some((l, i) => l !== shown[i])) return { ok: false, error: 'This changed since you looked. Please check the new lines.' };
  const file = tasksFile(vault);
  if (!file) return { ok: false, error: 'Claude/notes/Tasks.md was not found.' };
  let error = 'The queue note kept changing. Nothing was written, please try again.';
  for (let i = 0; i < TRIES; i++) {
    const before = stamp(fs.statSync(file));
    let note: string;
    try {
      note = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(fs.readFileSync(file));
    } catch {
      return { ok: false, error: 'The queue note could not be read as text. Nothing was written.' };
    }
    const open = queuedKeys(note);
    if (keys.some((k) => open.has(k)))return { ok: false, error: 'Already in the queue. Nothing was written.' };
    const next = withTasks(note, lines);
    if (!next) return { ok: false, error: 'The queue note has no single "## New" section. Nothing was written.' };
    between();
    const tmp = `${file}.tmp-${process.pid}`;
    try {
      fs.writeFileSync(tmp, next, { flag: 'wx' });
      if (stamp(fs.statSync(file)) === before) {
        fs.renameSync(tmp, file);
        return { ok: true };
      }
    } catch (e) {
      error = `Could not write the queue note (${(e as NodeJS.ErrnoException).code ?? 'error'}). Nothing was changed.`;
    }
    fs.rmSync(tmp, { force: true }); // someone else saved, or the note is locked: start again from the new text
  }
  return { ok: false, error };
}
