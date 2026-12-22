import { parentPort, workerData } from 'node:worker_threads';
import { readHealth } from './core/health-read';

void readHealth(String(workerData)).then((h) => parentPort?.postMessage(h));
