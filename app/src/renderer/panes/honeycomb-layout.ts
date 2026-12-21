// Honeycomb map layout (R12b, organic since V1.5.64). Pure. ONE merged honeycomb with no connector lines: every
// folder is a section (its own hex, its files, and a few empty spare cells to grow into). Each section is a round
// blob of hexes. The root blob sits in the middle; every sub-folder's blob grows straight off its parent's blob
// (its folder hex touches the parent) in its own wedge of the circle, so the map branches outward like a flower or
// coral instead of filling a rectangle. Little pockets left between blobs are handed to a neighbouring section as
// spare cells, so the region stays in one piece with no gaps. [[wikilinked]] notes sit next to each other inside a
// folder. Adding a file fills a spare cell of its own section, so no other hexagon moves.
import type { TreeNode } from '../app/types';
import { axialToPixel } from '../design/hex';

export type CellKind = TreeNode['kind'] | 'spare';

export interface HexCell {
  q: number;
  r: number;
  rel: string; // path relative to the vault root, forward slashes ('' = root folder; spares get '<folder>#spareN')
  name: string;
  kind: CellKind;
  depth: number; // folder levels above this item (root folder = 0, its files = 1)
  comb: number; // section (folder) index
  project: number; // index into HoneyMap.projects
}

export interface Comb {
  rel: string;
  name: string;
  depth: number;
  parent: number; // -1 for the root section
  project: number;
  cells: number[]; // indices into HoneyMap.cells; cells[0] is the folder's own hex, spares come last
  spare: number; // empty cells left to grow into
}

export interface Family {
  shallow: string; // fill at the top of the tree
  deep: string; // fill at DEPTH_STEPS levels down
}

export interface Project extends Family {
  key: string; // '' = everything else
  name: string;
  files: number;
  cells: number;
}

export interface HoneyMap {
  cells: HexCell[];
  combs: Comb[];
  projects: Project[];
  at: Map<string, number>; // "q,r" -> cell index
  byRel: Map<string, number>; // rel -> cell index (no spares)
  dividers: Array<[number, number]>; // adjacent cells of different sections: a thick border goes on their shared edge
}

const FORWARD: Array<[number, number]> = [[1, 0], [0, 1], [-1, 1]]; // half the neighbour directions: each pair once
const DIRS: Array<[number, number]> = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]; // all six neighbours
const keyOf = (q: number, r: number): string => `${q},${r}`;
const hexDist = (a: readonly [number, number], b: readonly [number, number]): number =>
  (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[0] + a[1] - b[0] - b[1])) / 2;

/** Cells a section of n items reserves: size classes, so one added file usually fits without moving anything. */
export function capacity(n: number): number {
  let c = 1;
  while (c < n) c += Math.max(2, Math.ceil(c * 0.15));
  return c;
}

type Cell2 = [number, number];

/** Rough radius (world units) of a round blob of n hexes. */
const blobRadius = (n: number): number => Math.sqrt((n * 2.598) / Math.PI) * HEX_SIZE;

/** Grow a round blob of n hexes from `seed`, always taking the free neighbouring cell closest to `target`. */
export function growBlob(occ: ReadonlySet<string>, n: number, seed: Cell2, target: readonly [number, number]): Cell2[] {
  const out: Cell2[] = [seed];
  const mine = new Set<string>([keyOf(seed[0], seed[1])]);
  const frontier = new Map<string, Cell2>();
  const open = ([q, r]: Cell2): void => {
    for (const [dq, dr] of DIRS) {
      const k = keyOf(q + dq, r + dr);
      if (!occ.has(k) && !mine.has(k)) frontier.set(k, [q + dq, r + dr]);
    }
  };
  open(seed);
  while (out.length < n) {
    let best: Cell2 | null = null;
    let bk = '';
    let bd = Infinity;
    for (const [k, c] of frontier) {
      const [x, y] = cellXY({ q: c[0], r: c[1] });
      const d = Math.hypot(x - target[0], y - target[1]);
      if (d < bd - 1e-9) (best = c, bk = k, bd = d);
    }
    if (!best) break;
    frontier.delete(bk);
    mine.add(bk);
    out.push(best);
    open(best);
  }
  return out;
}

/** Order a blob as one walk that hugs its edge and spirals in (Warnsdorff), so neighbours in the list are neighbours on the map. */
export function walkBlob(cells: Cell2[]): Cell2[] {
  const left = new Map(cells.map((c) => [keyOf(c[0], c[1]), c] as const));
  const out: Cell2[] = [cells[0]];
  left.delete(keyOf(cells[0][0], cells[0][1]));
  while (left.size) {
    const last = out[out.length - 1];
    let best: Cell2 | null = null;
    let fewest = Infinity;
    for (const [dq, dr] of DIRS) {
      const c = left.get(keyOf(last[0] + dq, last[1] + dr));
      if (!c) continue;
      let free = 0;
      for (const [a, b] of DIRS) if (left.has(keyOf(c[0] + a, c[1] + b))) free++;
      if (free < fewest) (fewest = free, best = c);
    }
    if (!best) {
      let bd = Infinity;
      for (const c of left.values()) {
        const d = hexDist(last, c);
        if (d < bd) (bd = d, best = c);
      }
    }
    out.push(best!);
    left.delete(keyOf(best![0], best![1]));
  }
  return out;
}

// ---- Colour by project ----------------------------------------------------------------------------

/** Colour families by project folder name (lower case). Projects not listed get an EXTRA family; the rest is NEUTRAL. */
export const PROJECT_COLOURS: Record<string, Family> = {
  'the hive': { shallow: '#b07a10', deep: '#ffe6a8' },
  'network dashboard': { shallow: '#1f9ea1', deep: '#c4f7f8' },
  'clip n farm': { shallow: '#6f9a1c', deep: '#e6ffc0' },
  'mc modding': { shallow: '#d0654f', deep: '#ffd6cf' },
  'central information network': { shallow: '#4f8fd6', deep: '#d3e8ff' },
  claude: { shallow: '#9273e0', deep: '#e6dcff' },
};
export const EXTRA_COLOURS: Family[] = [
  { shallow: '#c95aa6', deep: '#ffd3f2' },
  { shallow: '#2f9f73', deep: '#c8ffe8' },
  { shallow: '#a08a1e', deep: '#fff2b0' },
];
export const NEUTRAL: Family = { shallow: '#8a8478', deep: '#ece8df' };
export const HEX_LABEL = '#160f03'; // mirrors --hex-label

/** Project a path belongs to: 'Projects/<name>' or 'Claude' (agents, skills, automation); '' = everything else. */
export function projectKey(rel: string): string {
  const p = rel.split('/');
  if (p[0] === 'Projects' && p.length >= 2) return `Projects/${p[1]}`;
  if (p[0] === 'Claude') return 'Claude';
  return '';
}

/** Legend rows: every project present on the map, with its index into HoneyMap.projects. */
export function legendEntries(m: HoneyMap): Array<Project & { index: number }> {
  return m.projects.map((p, index) => ({ ...p, index })).filter((p) => p.cells > 0);
}

// ---- Layout ---------------------------------------------------------------------------------------

const joinRel = (parent: string, name: string): string => (parent ? `${parent}/${name}` : name);
const isSection = (n: TreeNode): boolean => n.kind === 'folder' || n.kind === 'collapsed';

interface Item {
  name: string;
  kind: CellKind;
  rel: string;
}

/** Files in name order, but a note linked to the one just placed goes next (linked notes end up side by side). */
function chainByLinks(items: Item[], linked: Map<string, Set<string>>): Item[] {
  if (!linked.size || items.length < 3) return items;
  const left = [...items];
  const out: Item[] = [left.shift()!];
  while (left.length) {
    const near = linked.get(out[out.length - 1].rel);
    const i = near ? left.findIndex((it) => near.has(it.rel)) : -1;
    out.push(left.splice(Math.max(0, i), 1)[0]);
  }
  return out;
}

export function buildHoneycomb(root: TreeNode, links: ReadonlyArray<readonly [string, string]> = []): HoneyMap {
  const linked = new Map<string, Set<string>>();
  for (const [a, b] of links) {
    if (a === b) continue;
    (linked.get(a) ?? linked.set(a, new Set()).get(a)!).add(b);
    (linked.get(b) ?? linked.set(b, new Set()).get(b)!).add(a);
  }

  // Sections in depth-first order (children in tree order), so a sub-folder follows its parent on the path.
  const secs: Array<{ node: TreeNode; rel: string; depth: number; parent: number; items: Item[] }> = [];
  const walk = (node: TreeNode, rel: string, depth: number, parent: number): void => {
    const id = secs.length;
    const kids = node.kind === 'folder' ? node.children ?? [] : [];
    const files = kids.filter((c) => !isSection(c)).map((c) => ({ name: c.name, kind: c.kind as CellKind, rel: joinRel(rel, c.name) }));
    secs.push({ node, rel, depth, parent, items: chainByLinks(files, linked) });
    for (const c of kids) if (isSection(c)) walk(c, joinRel(rel, c.name), depth + 1, id);
  };
  walk(root, '', 0, -1);

  const caps = secs.map((s) => capacity(1 + s.items.length));
  const coords = placeSections(secs.map((s) => s.parent), caps);

  const projects: Project[] = [{ key: '', name: 'Everything else', ...NEUTRAL, files: 0, cells: 0 }];
  const projIdx = new Map<string, number>([['', 0]]);
  let extra = 0;
  const projectOf = (rel: string): number => {
    const key = projectKey(rel);
    let i = projIdx.get(key);
    if (i == null) {
      const name = key.slice(key.lastIndexOf('/') + 1);
      const fam = PROJECT_COLOURS[name.toLowerCase()] ?? EXTRA_COLOURS[extra++ % EXTRA_COLOURS.length];
      i = projects.length;
      projects.push({ key, name, ...fam, files: 0, cells: 0 });
      projIdx.set(key, i);
    }
    return i;
  };

  const cells: HexCell[] = [];
  const combs: Comb[] = [];
  const at = new Map<string, number>();
  const byRel = new Map<string, number>();
  secs.forEach((s, id) => {
    let step = 0;
    const project = projectOf(s.rel);
    const spare = caps[id] - 1 - s.items.length;
    const comb: Comb = { rel: s.rel, name: s.node.name, depth: s.depth, parent: s.parent, project, cells: [], spare };
    combs.push(comb);
    const items: Array<Item & { depth: number }> = [
      { name: s.node.name, kind: s.node.kind, rel: s.rel, depth: s.depth },
      ...s.items.map((it) => ({ ...it, depth: s.depth + 1 })),
      ...Array.from({ length: spare }, (_, k) => ({ name: '', kind: 'spare' as const, rel: `${s.rel}#spare${k}`, depth: s.depth + 1 })),
    ];
    for (const it of items) {
      const [q, r] = coords[id][step++];
      const ci = cells.length;
      cells.push({ q, r, rel: it.rel, name: it.name, kind: it.kind, depth: it.depth, comb: id, project });
      comb.cells.push(ci);
      at.set(`${q},${r}`, ci);
      if (it.kind !== 'spare') byRel.set(it.rel, ci);
      if (it.kind === 'file') projects[project].files++;
    }
    projects[project].cells += items.length;
  });

  fillPockets(cells, combs, at, projects);

  const dividers: Array<[number, number]> = [];
  cells.forEach((c, i) => {
    for (const [dq, dr] of FORWARD) {
      const j = at.get(`${c.q + dq},${c.r + dr}`);
      if (j != null && cells[j].comb !== c.comb) dividers.push([i, j]);
    }
  });
  return { cells, combs, projects, at, byRel, dividers };
}

/**
 * Where every section's cells go: one list of axial cells per section (index = section id, parents come before
 * children). The root blob is in the middle; each child gets a wedge of its parent's angle (bigger sub-trees get
 * more), and its blob grows off the parent's blob towards the middle of that wedge, folder hex first (touching the
 * parent). Placed level by level so a parent's neighbours are never crowded out by its grandchildren.
 */
function placeSections(parent: number[], caps: number[]): Cell2[][] {
  const n = parent.length;
  const kids: number[][] = parent.map(() => []);
  parent.forEach((p, i) => p >= 0 && kids[p].push(i));
  const weight = [...caps];
  for (let i = n - 1; i > 0; i--) weight[parent[i]] += weight[i];

  const dir = new Array<number>(n).fill(0);
  const span = new Array<number>(n).fill(2 * Math.PI);
  const depth = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    if (!kids[i].length) continue;
    const eff = i === 0 ? 2 * Math.PI : Math.min(2 * Math.PI, Math.max(span[i], Math.min(Math.PI * 1.1, 0.7 * kids[i].length)));
    const total = kids[i].reduce((a, k) => a + Math.sqrt(weight[k]), 0);
    let a = (i === 0 ? -Math.PI : dir[i] - eff / 2);
    for (const k of kids[i]) {
      const share = (eff * Math.sqrt(weight[k])) / total;
      dir[k] = a + share / 2;
      span[k] = share;
      depth[k] = depth[i] + 1;
      a += share;
    }
  }

  const coords: Cell2[][] = new Array(n);
  const occ = new Set<string>();
  const all: Cell2[] = [];
  const order = [...Array(n).keys()].sort((a, b) => depth[a] - depth[b] || a - b);
  for (const id of order) {
    let seed: Cell2 = [0, 0];
    let target: [number, number] = [0, 0];
    if (id > 0) {
      const mine = coords[parent[id]];
      const mid = mine.reduce((s, c) => { const [x, y] = cellXY({ q: c[0], r: c[1] }); return [s[0] + x, s[1] + y]; }, [0, 0]);
      const dist = blobRadius(mine.length) + blobRadius(caps[id]);
      target = [mid[0] / mine.length + Math.cos(dir[id]) * dist, mid[1] / mine.length + Math.sin(dir[id]) * dist];
      const roomAround = (q: number, r: number): number => DIRS.reduce((k, [a, b]) => k + (occ.has(keyOf(q + a, r + b)) ? 0 : 1), 0);
      const nearest = (from: Cell2[], minRoom: number): Cell2 | null => {
        let best: Cell2 | null = null;
        let bd = Infinity;
        for (const [q, r] of from) {
          for (const [dq, dr] of DIRS) {
            if (occ.has(keyOf(q + dq, r + dr)) || roomAround(q + dq, r + dr) < minRoom) continue; // never seed in a sealed pocket
            const [x, y] = cellXY({ q: q + dq, r: r + dr });
            const d = Math.hypot(x - target[0], y - target[1]);
            if (d < bd - 1e-9) (bd = d, best = [q + dq, r + dr]);
          }
        }
        return best;
      };
      seed = nearest(mine, 3) ?? nearest(all, 3) ?? nearest(mine, 1) ?? nearest(all, 1)!;// a boxed-in parent: join the nearest cell of the map instead
    }
    const blob = walkBlob(growBlob(occ, caps[id], seed, target));
    coords[id] = blob;
    for (const c of blob) (occ.add(keyOf(c[0], c[1])), all.push(c));
  }
  return coords;
}

/** Empty cells fully enclosed by the map become spare cells of the neighbouring section, so the map has no gaps. */
function fillPockets(cells: HexCell[], combs: Comb[], at: Map<string, number>, projects: Project[]): void {
  let q0 = Infinity, q1 = -Infinity, r0 = Infinity, r1 = -Infinity;
  for (const c of cells) [q0, q1, r0, r1] = [Math.min(q0, c.q), Math.max(q1, c.q), Math.min(r0, c.r), Math.max(r1, c.r)];
  [q0, q1, r0, r1] = [q0 - 1, q1 + 1, r0 - 1, r1 + 1];
  const out = new Set<string>([keyOf(q0, r0)]);
  const todo: Cell2[] = [[q0, r0]];
  while (todo.length) {
    const [q, r] = todo.pop()!;
    for (const [dq, dr] of DIRS) {
      const [nq, nr] = [q + dq, r + dr];
      const k = keyOf(nq, nr);
      if (nq < q0 || nq > q1 || nr < r0 || nr > r1 || out.has(k) || at.has(k)) continue;
      out.add(k);
      todo.push([nq, nr]);
    }
  }
  let pending: Cell2[] = [];
  for (let r = r0; r <= r1; r++) for (let q = q0; q <= q1; q++) if (!at.has(keyOf(q, r)) && !out.has(keyOf(q, r))) pending.push([q, r]);
  while (pending.length) {
    const left: Cell2[] = [];
    for (const [q, r] of pending) {
      const votes = new Map<number, number>();
      for (const [dq, dr] of DIRS) {
        const j = at.get(keyOf(q + dq, r + dr));
        if (j != null) votes.set(cells[j].comb, (votes.get(cells[j].comb) ?? 0) + 1);
      }
      let owner = -1;
      for (const [c, v] of votes) if (owner < 0 || v > votes.get(owner)! || (v === votes.get(owner) && c < owner)) owner = c;
      if (owner < 0) { left.push([q, r]); continue; }
      const comb = combs[owner];
      const ci = cells.length;
      cells.push({ q, r, rel: `${comb.rel}#spare${comb.cells.length}`, name: '', kind: 'spare', depth: comb.depth + 1, comb: owner, project: comb.project });
      comb.cells.push(ci);
      at.set(keyOf(q, r), ci);
      projects[comb.project].cells++;
    }
    if (left.length === pending.length) break;
    pending = left;
  }
}

/** Counts for the "everything is on the map" check (spare cells are not counted). */
export function countMap(m: HoneyMap): { combs: number; files: number; links: number } {
  let files = 0;
  let links = 0;
  for (const c of m.cells) {
    if (c.kind === 'file') files++;
    else if (c.kind === 'link') links++;
  }
  return { combs: m.combs.length, files, links };
}

// ---- Depth shading -------------------------------------------------------------------------------

export const DEPTH_STEPS = 6; // levels after which the hex stops getting lighter
export const HEX_SHALLOW = '#b07a10'; // mirrors --hex-shallow
export const HEX_DEEP = '#ffe6a8'; // mirrors --hex-deep

const toRgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** Fill for a hex at this depth: one lighter step per folder level, capped at DEPTH_STEPS. */
export function depthFill(depth: number, shallow = HEX_SHALLOW, deep = HEX_DEEP): string {
  const t = Math.min(Math.max(depth - 1, 0), DEPTH_STEPS) / DEPTH_STEPS;
  const a = toRgb(shallow);
  const b = toRgb(deep);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// ---- Geometry helpers for the canvas -------------------------------------------------------------

export const HEX_SIZE = 10; // world units (circumradius)

export const cellXY = (c: { q: number; r: number }): [number, number] => axialToPixel(c.q, c.r, HEX_SIZE);

/** The edge two neighbouring hexes share, as a world-space segment [x1, y1, x2, y2] (both ends are hex corners). */
export function edgeBetween(a: { q: number; r: number }, b: { q: number; r: number }): [number, number, number, number] {
  const [ax, ay] = cellXY(a);
  const [bx, by] = cellXY(b);
  const d = Math.hypot(bx - ax, by - ay);
  const px = (-(by - ay) / d) * (HEX_SIZE / 2);
  const py = ((bx - ax) / d) * (HEX_SIZE / 2);
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  return [mx + px, my + py, mx - px, my - py];
}

/** World point -> the axial cell it falls in (pointy-top hexes). */
export function pixelToAxial(x: number, y: number): [number, number] {
  const fq = ((Math.sqrt(3) / 3) * x - y / 3) / HEX_SIZE;
  const fr = ((2 / 3) * y) / HEX_SIZE;
  const fs = -fq - fr;
  let q = Math.round(fq);
  let r = Math.round(fr);
  const s = Math.round(fs);
  const dq = Math.abs(q - fq);
  const dr = Math.abs(r - fr);
  const ds = Math.abs(s - fs);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return [q, r];
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** World bounds of a set of cells (whole hexes). */
export function cellsBox(m: HoneyMap, idx: Iterable<number>): Box {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const i of idx) {
    const [x, y] = cellXY(m.cells[i]);
    x0 = Math.min(x0, x - HEX_SIZE);
    y0 = Math.min(y0, y - HEX_SIZE);
    x1 = Math.max(x1, x + HEX_SIZE);
    y1 = Math.max(y1, y + HEX_SIZE);
  }
  return Number.isFinite(x0) ? { x0, y0, x1, y1 } : { x0: -1, y0: -1, x1: 1, y1: 1 };
}

/** World bounds of the whole map. */
export const mapBounds = (m: HoneyMap): Box => cellsBox(m, m.cells.keys());
