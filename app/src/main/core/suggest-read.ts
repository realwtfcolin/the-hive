// Reads the vault (read-only, secrets taken out, sensitive files by name only) and works out the suggestions. Runs in the
// health worker, off the main thread.
import { contextCost } from './context-cost';
import { listProblems } from './problems';
import { findDuplicates } from './search';
import { suggest, type Suggestion } from './suggest';
import { VaultDocs } from './vault-docs';

const TRASH = /(^|\/)(_to_delete|\.trash)\//i;

export async function readSuggestions(root: string, home?: string): Promise<Suggestion[]> {
  const docs = (await new VaultDocs(root).docs()).filter((d) => !TRASH.test(d.rel));
  const costs = (await contextCost(root, home)).items;
  return suggest({ docs, costs, problems: listProblems(docs), duplicates: findDuplicates(docs.filter((d) => /\.md$/i.test(d.rel))) });
}
