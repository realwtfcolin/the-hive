// Renderer-side copies of the shapes main sends over IPC (kept in sync with main/core/tree-list.ts).
export interface AppInfo {
  version: string;
  electron: string;
  dataDir: string;
  blockedRequests: number;
}

export interface ProjectRoot {
  id: string;
  label: string;
  rootPath: string;
  kind: 'memory' | 'vault' | 'folder';
}

export interface TreeNode {
  name: string;
  kind: 'folder' | 'file' | 'collapsed' | 'link';
  count?: number;
  children?: TreeNode[];
}

export interface TreeResult {
  root: TreeNode;
  files: number;
  folders: number;
  ms: number;
  capped: boolean;
}

export interface PreviewData {
  kind: 'text' | 'image' | 'binary' | 'missing';
  name: string;
  rel: string;
  ext: string;
  size: number;
  mtimeMs: number;
  isMarkdown: boolean;
  frontmatter: Record<string, string>;
  body: string;
  raw: string;
  truncated: boolean;
  linkMap: Record<string, string>;
  backlinks: Array<{ rel: string; title: string }>;
  canOpen: boolean;
  error?: string;
}

export interface DiffLine {
  op: 'add' | 'del' | 'same';
  text: string;
}

/** One change on disk; it shows on the map (mirrors main/changes.ts ChangeItem). */
export interface ChangeItem {
  kind: 'created' | 'modified' | 'deleted' | 'renamed';
  twin?: boolean; // created: may be the first half of a move
  path: string;
  from?: string;
  size?: number;
  time: number;
  source: 'live' | 'rescan' | 'startup' | 'mtime';
  diff?: { lines: DiffLine[]; added: number; removed: number };
  diffAvailable: boolean;
}

/** A Claude Code agent at work (mirrors src/main/agents.ts). */
export interface AgentWork {
  id: string;
  file: string | null;
  home: string | null;
  act: 'write' | 'read' | 'other';
  shell: boolean;
  at: number;
  sub: boolean; // a subagent, not a session
  since: number; // when it began the work it is doing now
  longer: boolean; // it began earlier than that: its transcript was not read from the start
}

/** Changes per file in the last 7 days (mirrors src/main/heat.ts). */
export interface HeatData {
  since: number;
  counts: Array<[string, number]>;
}

/** Something wrong in the notes (mirrors src/main/core/problems.ts). */
export interface ProblemItem {
  key: string;
  kind: 'link' | 'orphan' | 'frontmatter';
  rel: string;
  line?: number;
  target?: string;
  queued: boolean; // a Debugger task for it is waiting
  blocked: boolean; // its file name cannot be written to the queue safely
}

/** What Claude loads, in estimated tokens (mirrors src/main/core/context-cost.ts). */
export interface CostItem {
  id: string;
  kind: 'instructions' | 'memory' | 'skill' | 'agent' | 'vault';
  name: string;
  where: string;
  every: number;
  used: number;
}
export interface CostReport {
  items: CostItem[];
  every: number;
  used: number;
}

export interface SearchHit {
  rel: string;
  score: number;
  snippet: string;
  size: number;
  mtimeMs: number;
  sensitive: boolean;
}

export interface SearchFilters {
  project?: string;
  type?: string;
  changedWithinMs?: number;
  orphansOnly?: boolean;
  sensitiveOnly?: boolean;
}

export interface DuplicatePair {
  a: string;
  b: string;
  similarity: number;
  kind: 'exact' | 'near';
}

export interface DeleteTarget { rel: string; dir: boolean; files: number; folders: number; bytes: number }
export interface DeleteOutcome { rel: string; ok: boolean; error?: string }
export interface DeletePlan { ok: boolean; token?: string; items?: DeleteTarget[]; refused?: DeleteOutcome[]; error?: string }

declare global {
  interface Window {
    __hiveOpen?: (rel: string) => void; // for the ui-smoke
    hive: {
      info: () => Promise<AppInfo>;
      projects: () => Promise<ProjectRoot[]>;
      listTree: (projectId: string) => Promise<TreeResult>;
      readPreview: (projectId: string, rel: string) => Promise<PreviewData>;
      readPicture: (projectId: string, rel: string) => Promise<{ url?: string; error?: string }>;
      startChanges: (projectId: string) => Promise<ChangeItem[]>;
      heat: (projectId: string) => Promise<HeatData>;
      problems: (projectId: string) => Promise<{ items: ProblemItem[]; most: number; canQueue: boolean }>;
      planFix: (projectId: string, keys: string[]) => Promise<{ ok: boolean; lines?: string[]; error?: string }>;
      queueFix: (projectId: string, keys: string[], lines: string[]) => Promise<{ ok: boolean; error?: string }>;
      suggestions: (projectId: string) => Promise<{ items: import('../panes/suggest-state').SuggestItem[]; canQueue: boolean }>;
      planSuggestion: (projectId: string, key: string) => Promise<{ ok: boolean; lines?: string[]; error?: string }>;
      queueSuggestion: (projectId: string, key: string, lines: string[]) => Promise<{ ok: boolean; error?: string }>;
      cost: (projectId: string) => Promise<CostReport>;
      usage: () => Promise<import('../../main/core/usage').UsageReport>;
      readCost: (id: string) => Promise<{ text: string; truncated: boolean }>;
      buildSearch: (projectId: string) => Promise<{ files: number; orphans: number; ms: number }>;
      search: (projectId: string, q: string, filters: SearchFilters, sort: string) => Promise<SearchHit[]>;
      duplicates: (projectId: string) => Promise<DuplicatePair[]>;
      mapLinks: (projectId: string) => Promise<Array<[string, string]>>;
      onChange: (cb: (item: ChangeItem) => void) => () => void;
      onTreeChange: (cb: () => void) => () => void;
      startAgents: (projectId: string) => Promise<void>;
      onAgents: (cb: (list: AgentWork[]) => void) => () => void;
      toggleFullscreen: () => Promise<boolean>;
      onFullscreen: (cb: (on: boolean) => void) => () => void;
      updateWaiting: () => Promise<boolean>; // a newer build of the app is ready
      restart: () => Promise<boolean>;
      openDashboard: () => Promise<{ ok: boolean; error?: string }>;
      onRefreshKey: (cb: () => void) => () => void;
      openFile: (projectId: string, rel: string, mode: 'open' | 'reveal') => Promise<string>;
      planDelete: (projectId: string, rel: string | string[] | null) => Promise<DeletePlan>; // null = everything inside _to_delete
      runDelete: (token: string) => Promise<{ ok: boolean; results?: DeleteOutcome[]; error?: string }>;
    };
  }
}
