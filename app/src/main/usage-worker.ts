// Sums token usage off the main thread. It stays alive, so each later request reads only what is new.
import { parentPort } from 'node:worker_threads';
import { agentsDir, isTranscript } from './agents';
import { newLedger, usageReport } from './core/usage';
import { readUsage, type UsageState } from './core/usage-read';

const state: UsageState = { ledger: newLedger(), offsets: new Map() };
let chain: Promise<void> = Promise.resolve();

parentPort?.on('message', () => {
  chain = chain.then(async () => {
    await readUsage(state, agentsDir(), isTranscript);
    parentPort?.postMessage(usageReport(state.ledger, Date.now()));
  });
});
