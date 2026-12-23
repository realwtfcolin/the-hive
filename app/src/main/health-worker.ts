import { parentPort, workerData } from 'node:worker_threads';
import { readHealth } from './core/health-read';
import { readSuggestions } from './core/suggest-read';

// A plain path counts the memory health; { suggest: path } works out the queen's suggestions.
const job = workerData as string | { suggest: string };
void (typeof job === 'string' ? readHealth(job) : readSuggestions(job.suggest)).then((r) => parentPort?.postMessage(r));
