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

/** One change on disk; it glows on the map (mirrors main/changes.ts ChangeItem). */
export interface ChangeItem {
  kind: 'created' | 'modified' | 'deleted' | 'renamed';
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
}

export interface FileInfo {
  rel: string;
  size: number;
  mtimeMs: number;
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

declare global {
  interface Window {
    hive: {
      info: () => Promise<AppInfo>;
      projects: () => Promise<ProjectRoot[]>;
      listTree: (projectId: string) => Promise<TreeResult>;
      readPreview: (projectId: string, rel: string) => Promise<PreviewData>;
      startChanges: (projectId: string) => Promise<ChangeItem[]>;
      fileSizes: (projectId: string) => Promise<FileInfo[]>;
      buildSearch: (projectId: string) => Promise<{ files: number; orphans: number; ms: number }>;
      search: (projectId: string, q: string, filters: SearchFilters, sort: string) => Promise<SearchHit[]>;
      duplicates: (projectId: string) => Promise<DuplicatePair[]>;
      mapLinks: (projectId: string) => Promise<Array<[string, string]>>;
      onChange: (cb: (item: ChangeItem) => void) => () => void;
      onTreeChange: (cb: () => void) => () => void;
      startAgents: (projectId: string) => Promise<void>;
      onAgents: (cb: (list: AgentWork[]) => void) => () => void;
      openFile: (projectId: string, rel: string, mode: 'open' | 'reveal') => Promise<string>;
    };
  }
}
