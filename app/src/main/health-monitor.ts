// Keeps the heartbeat's memory health current: once shortly after start, then after changes, at most once a minute.
import * as path from 'node:path';
import { Worker } from 'node:worker_threads';
import type { Health } from './core/health';
import { discoverProjects } from './core/tree-list';

const START_MS = 3_000;
const GAP_MS = 60_000;

/** Counting a whole vault takes over a second, so it runs off the main thread (health-worker.ts). */
const inWorker = (root: string): Promise<Health> =>
  new Promise((resolve, reject) => {
    const w = new Worker(path.join(__dirname, 'health-worker.js'), { workerData: root });
    w.once('message', resolve);
    w.once('error', reject);
    w.once('exit', (code) => code && reject(new Error(`health worker exit ${code}`)));
  });

export function startHealthMonitor(report: (h: Health) => void): { changed: () => void; stop: () => void } {
  let timer: NodeJS.Timeout | null = null;
  let last = 0;
  const run = async (): Promise<void> => {
    timer = null;
    last = Date.now();
    try {
      const list = await discoverProjects();
      const root = (list.find((p) => p.kind === 'vault') ?? list[0])?.rootPath;
      if (root) report(await inWorker(root));
    } catch {
      /* unreadable right now: the last value stays */
    }
  };
  const schedule = (ms: number): void => {
    if (timer) return;
    timer = setTimeout(() => void run(), ms);
    timer.unref();
  };
  schedule(START_MS);
  return {
    changed: () => schedule(Math.max(START_MS, last + GAP_MS - Date.now())),
    stop: () => {
      if (timer) clearTimeout(timer);
    },
  };
}
