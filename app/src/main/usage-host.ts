// Asks the usage worker, started on first use. Answers come back in the order of the questions.
import * as path from 'node:path';
import { Worker } from 'node:worker_threads';
import type { UsageReport } from './core/usage';

interface Waiting { resolve: (r: UsageReport) => void; reject: (e: Error) => void }
let worker: Worker | null = null;
let waiting: Waiting[] = [];

export function usage(): Promise<UsageReport> {
  if (!worker) {
    const w = new Worker(path.join(__dirname, 'usage-worker.js'));
    const fail = (e: Error): void => {
      if (worker !== w) return;
      worker = null;
      for (const q of waiting.splice(0)) q.reject(e);
    };
    w.on('message', (r: UsageReport) => waiting.shift()?.resolve(r));
    w.on('error', fail);
    w.on('exit', (code) => fail(new Error(`usage worker exit ${code}`)));
    w.unref();
    worker = w;
  }
  return new Promise((resolve, reject) => {
    waiting.push({ resolve, reject });
    worker!.postMessage(null);
  });
}
