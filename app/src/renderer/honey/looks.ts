// The look of a project: its yellow and its stamp. Shared by the map, the file tree, the legend and the preview.
import { depthFill, EXTRA_COLOURS, NEUTRAL, PROJECT_COLOURS, projectKey, type Family } from '../panes/honeycomb-layout';

export type StampKind = 'hex' | 'nodes' | 'play' | 'spark' | 'ring' | 'block' | 'bars' | 'drop' | 'cross' | 'chevron';

export interface ProjectLook extends Family {
  stamp: StampKind;
}

const STAMPS: Record<string, StampKind> = {
  'the hive': 'hex', 'network dashboard': 'nodes', 'clip n farm': 'play', claude: 'spark', 'mc modding': 'block', 'central information network': 'bars',
};
const EXTRA_STAMPS: StampKind[] = ['drop', 'cross', 'chevron'];

/** Look for a project of the map (its colours are already chosen by the layout). */
export function lookOfProject(p: Family & { key: string }): ProjectLook {
  if (!p.key) return { shallow: p.shallow, deep: p.deep, stamp: 'ring' };
  const name = p.key.slice(p.key.lastIndexOf('/') + 1).toLowerCase();
  const extra = Math.max(0, EXTRA_COLOURS.findIndex((f) => f.shallow === p.shallow));
  return { shallow: p.shallow, deep: p.deep, stamp: STAMPS[name] ?? EXTRA_STAMPS[extra] };
}

const known = new Map<string, ProjectLook>();

/** The map tells the other panes which colours it gave to projects that have no fixed one. */
export function rememberLooks(projects: ReadonlyArray<Family & { key: string }>): void {
  for (const p of projects) known.set(p.key, lookOfProject(p));
}

/** Look for any path in the vault. */
export function lookForRel(rel: string): ProjectLook {
  const key = projectKey(rel);
  const fam = PROJECT_COLOURS[key.slice(key.lastIndexOf('/') + 1).toLowerCase()];
  return known.get(key) ?? lookOfProject({ key, ...(key && fam ? fam : NEUTRAL) });
}

/** Tile colour for any path, with the same lighter-when-deeper step as the map. */
export function fillForRel(rel: string): string {
  const l = lookForRel(rel);
  return depthFill(rel.split('/').length, l.shallow, l.deep);
}
