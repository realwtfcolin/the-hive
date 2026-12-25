// Honeycomb map layout. Pure. Every folder is a section: its own folder hex in the middle and its files in rings around it,
// as close to a hexagon as their number allows. There are no filler hexes (V1.2.0): a folder with nothing in it is one hex.
// The biggest folder of a project is its middle and the folder tree grows outwards from it, then the projects are packed
// against each other, so the whole map is one connected comb. [[wikilinked]] notes sit next to each other in a folder.
// Small changes on disk do not come through here: honeycomb-live.ts fits them into the map that is on screen.
import type { TreeNode } from '../app/types';
import { axialToPixel } from '../design/hex';

export type CellKind = TreeNode['kind'];

export interface HexCell {
  q: number;
  r: number;
  rel: string; // path relative to the vault root, forward slashes ('' = root folder)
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
  cells: number[]; // indices into HoneyMap.cells; cells[0] is the folder's own hex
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
  byRel: Map<string, number>; // rel -> cell index
  dividers: Array<[number, number]>; // adjacent cells of different sections: a thick border goes on their shared edge
}

const FORWARD: Array<[number, number]> = [[1, 0], [0, 1], [-1, 1]]; // half the neighbour directions: each pair once
export const DIRS: Array<[number, number]> = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]; // all six neighbours
export const hexDist = (a: readonly [number, number], b: readonly [number, number]): number =>
  (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[0] + a[1] - b[0] - b[1])) / 2;

export type Cell2 = [number, number];

/**
 * The most compact patch of exactly n cells: the middle first, then ring after ring. A ring that is not full is one run of
 * neighbouring cells, and it starts beside a corner, so every cell in it touches at least two others where possible.
 */
export function hexShape(n: number): Cell2[] {
  const cells: Cell2[] = [[0, 0]];
  for (let ring = 1; cells.length < n; ring++) {
    const round: Cell2[] = [];
    let [q, r] = [-ring, ring];
    for (const [dq, dr] of DIRS) for (let i = 0; i < ring; i++) (round.push([q, r]), (q += dq), (r += dr));
    cells.push(...round.slice(1), round[0]);
  }
  return cells.slice(0, n);
}

// ---- Colour by project ----------------------------------------------------------------------------

/** Colour families by project folder name (lower case). Projects not listed get an EXTRA family; the rest is NEUTRAL. */
export const PROJECT_COLOURS: Record<string, Family> = {
  'the hive': { shallow: '#f5a800', deep: '#ffcb5c' },
  'network dashboard': { shallow: '#ffe438', deep: '#fff08c' },
  'clip n farm': { shallow: '#b8a51e', deep: '#d2c468' },
  'mc modding': { shallow: '#d9b45a', deep: '#ebd296' },
  'central information network': { shallow: '#9c8b3a', deep: '#bfb176' },
  claude: { shallow: '#be7f1f', deep: '#d9a860' },
};
export const EXTRA_COLOURS: Family[] = [
  { shallow: '#e0cb6e', deep: '#eedfa0' },
  { shallow: '#cfa21c', deep: '#e3c264' },
  { shallow: '#a8803a', deep: '#c9a970' },
];
export const NEUTRAL: Family = { shallow: '#f3e3a6', deep: '#f8ecbe' };
export const HEX_LABEL = '#140b00'; // mirrors --hex-label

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

export interface Item {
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

export interface Section {
  node: TreeNode;
  rel: string;
  depth: number;
  parent: number;
  items: Item[]; // its files, in the order they are placed
}

/** Every folder of the tree as a section, parents before their sub-folders. */
export function collectSections(root: TreeNode, links: ReadonlyArray<readonly [string, string]>): Section[] {
  const linked = new Map<string, Set<string>>();
  for (const [a, b] of links) {
    if (a === b) continue;
    (linked.get(a) ?? linked.set(a, new Set()).get(a)!).add(b);
    (linked.get(b) ?? linked.set(b, new Set()).get(b)!).add(a);
  }

  // Sections in depth-first order (children in tree order), so a sub-folder follows its parent on the path.
  const secs: Section[] = [];
  const walk = (node: TreeNode, rel: string, depth: number, parent: number): void => {
    const id = secs.length;
    const kids = node.kind === 'folder' ? node.children ?? [] : [];
    const files = kids.filter((c) => !isSection(c)).map((c) => ({ name: c.name, kind: c.kind as CellKind, rel: joinRel(rel, c.name) }));
    secs.push({ node, rel, depth, parent, items: chainByLinks(files, linked) });
    for (const c of kids) if (isSection(c)) walk(c, joinRel(rel, c.name), depth + 1, id);
  };
  walk(root, '', 0, -1);
  return secs;
}

/** A fresh map of the whole tree. With `prev`, the map that was on screen, every project stays about where it was. */
export function buildHoneycomb(root: TreeNode, links: ReadonlyArray<readonly [string, string]> = [], prev?: HoneyMap): HoneyMap {
  const secs = collectSections(root, links);
  const shapes = secs.map((s) => hexShape(1 + s.items.length));
  const was = new Map<string, Cell2>();
  prev?.projects.forEach((p, i) => p.cells && was.set(p.key, middleOf(prev.cells.filter((c) => c.project === i).map((c) => [c.q, c.r]))));
  return assemble(secs, placeSections(secs.map((s) => s.parent), secs.map((s) => projectKey(s.rel)), secs.map((s) => s.items.length), shapes, was));
}

/** The finished map: coords[section] = the folder's hex, then one hex per item. */
export function assemble(secs: Section[], coords: Cell2[][]): HoneyMap {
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
    const comb: Comb = { rel: s.rel, name: s.node.name, depth: s.depth, parent: s.parent, project, cells: [] };
    combs.push(comb);
    const items: Array<Item & { depth: number }> = [
      { name: s.node.name, kind: s.node.kind, rel: s.rel, depth: s.depth },
      ...s.items.map((it) => ({ ...it, depth: s.depth + 1 })),
    ];
    for (const it of items) {
      const [q, r] = coords[id][step++];
      const ci = cells.length;
      cells.push({ q, r, rel: it.rel, name: it.name, kind: it.kind, depth: it.depth, comb: id, project });
      comb.cells.push(ci);
      at.set(`${q},${r}`, ci);
      byRel.set(it.rel, ci);
      if (it.kind === 'file') projects[project].files++;
    }
    projects[project].cells += items.length;
  });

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
 * The order folders are placed in. Every connected piece of a project's tree starts at its centre, the folder with the
 * most items (ties: shallower, then path order), then walks out to parents and sub-folders, biggest hexagon first.
 * `toward` is the tree neighbour nearer the centre, which the folder has to touch (-1 = this folder is a centre).
 */
export function growOrder(parent: number[], project: string[], items: number[], size: number[]): Array<{ id: number; toward: number }> {
  const depth: number[] = [];
  const near: number[][] = parent.map(() => []);
  parent.forEach((p, i) => {
    depth.push(p < 0 ? 0 : depth[p] + 1);
    if (p >= 0 && project[p] === project[i]) (near[i].push(p), near[p].push(i));
  });
  const biggest = (by: number[], a: number, b: number): number => by[b] - by[a] || depth[a] - depth[b] || a - b;
  const done = new Set<number>();
  const order: Array<{ id: number; toward: number }> = [];
  for (const start of [...parent.keys()].sort((a, b) => biggest(items, a, b))) {
    if (done.has(start)) continue;
    const open = [{ id: start, toward: -1 }];
    while (open.length) {
      open.sort((a, b) => biggest(size, a.id, b.id));
      const next = open.shift()!;
      done.add(next.id);
      order.push(next);
      for (const id of near[next.id]) if (!done.has(id)) open.push({ id, toward: next.id });
    }
  }
  return order;
}

export interface Patch {
  cells: Cell2[];
  taken: Set<number>;
}
export const num = (q: number, r: number): number => q * 100_000 + r;
export const shift = (cells: Cell2[], [q, r]: Cell2): Cell2[] => cells.map(([a, b]) => [a + q, b + r] as Cell2);
const middleOf = (cells: Cell2[]): Cell2 => cells.reduce((m, c) => [m[0] + c[0] / cells.length, m[1] + c[1] / cells.length], [0, 0]);
export const addTo = (p: Patch, cells: Cell2[]): void => cells.forEach((c) => (p.cells.push(c), p.taken.add(num(c[0], c[1]))));

/** Width to height of the finished map (V1.10.0): a beehive is taller than it is wide. */
export const TALL = 0.75;

/**
 * The free spot for `cells` that touches one of `from`: nearest to `target`, with `pull` hexes of distance forgiven per
 * shared edge and `cost` hexes added. Only spots within `slack` hexes of the nearest one are compared. Null when
 * nothing fits there. `tall` is the width to height it grows towards: a hex sideways counts for more than one up or down.
 */
export function bestSpot(cells: Cell2[], from: Cell2[], onto: Patch, target: Cell2, pull: number, slack = Infinity, cost?: (at: Cell2) => number, tall = TALL): Cell2 | null {
  const [across, along] = [1 / Math.sqrt(tall), Math.sqrt(tall)];
  const inside = new Set(cells.map(([q, r]) => num(q, r)));
  const rim = cells.filter(([q, r]) => DIRS.some(([a, b]) => !inside.has(num(q + a, r + b))));
  // The cell across every outer edge (a cell that faces two edges is in here twice).
  const outline = rim.flatMap(([q, r]) => DIRS.map(([a, b]) => [q + a, r + b] as Cell2).filter(([a, b]) => !inside.has(num(a, b))));
  const edges = outline.length;
  const mean = middleOf(cells);
  const free = new Map<number, Cell2>();
  for (const [q, r] of from)
    for (const [a, b] of DIRS) if (!onto.taken.has(num(q + a, r + b))) free.set(num(q + a, r + b), [q + a, r + b]);

  const tried = new Set<number>();
  const spots: Array<[number, number, number]> = []; // q, r, distance to the target in hexes
  for (const [fq, fr] of free.values()) {
    for (const [oq, or] of rim) {
      const [q, r] = [fq - oq, fr - or];
      if (tried.has(num(q, r))) continue;
      tried.add(num(q, r));
      const [x, y] = axialToPixel(q + mean[0] - target[0], r + mean[1] - target[1], 1);
      spots.push([q, r, Math.hypot(x * across, y * along)]);
    }
  }
  const fits = (q: number, r: number): boolean => !cells.some(([a, b]) => onto.taken.has(num(q + a, r + b)));
  let limit = Infinity;
  if (slack < Infinity) {
    for (const [q, r, d] of spots) if (d < limit && fits(q, r)) limit = d;
    limit += slack;
  }
  let best: Cell2 | null = null;
  let bestScore = Infinity;
  for (const [q, r, d] of spots) {
    if (d > limit || d - pull * edges >= bestScore || !fits(q, r)) continue; // (cannot win even with every edge shared)
    let shared = 0;
    if (pull) for (const [a, b] of outline) if (onto.taken.has(num(q + a, r + b))) shared++;
    if (d - pull * shared >= bestScore) continue;
    const score = d - pull * shared + (cost?.([q, r]) ?? 0);
    if (score < bestScore - 1e-9) (bestScore = score, best = [q, r]);
  }
  return best;
}

/** The cells right around a patch. */
function ringOf(cells: Cell2[]): Cell2[] {
  const seen = new Set(cells.map(([q, r]) => num(q, r)));
  const out: Cell2[] = [];
  for (const [q, r] of cells) {
    for (const [a, b] of DIRS) {
      const c = num(q + a, r + b);
      if (!seen.has(c)) (seen.add(c), out.push([q + a, r + b]));
    }
  }
  return out;
}

type Step = ReturnType<typeof growOrder>[number];

/** Ways to weigh a spot: [sparing other folders' slots, slots for its own sub-folders, hexes forgiven per shared edge]. */
const WEIGHTS = [[2, 1, 0.15], [8, 4, 0.45], [4, 4, 0.15], [1, 1, 0.45]];

/**
 * Grows one connected piece from its centre (the first step, at 0,0): every folder against its tree neighbour and as
 * close to the centre as it fits. `score` counts what is wrong with the result: folders that found no spot against
 * their neighbour, and directions (of 36) in which the centre lies open.
 */
function growPiece(steps: Step[], shapes: Cell2[][], [spare, ownRoom, pull]: number[]): { coords: Map<number, Cell2[]>; score: number } {
  const coords = new Map<number, Cell2[]>();
  const patch: Patch = { cells: [], taken: new Set() };
  // Slots: the cells around a folder where the middle of a small (7 cell) neighbour still fits. `need` is how many of them
  // its tree neighbours that are not placed yet will use: their width, with half as much again to spare.
  const width = (id: number): number => Math.sqrt(12 * shapes[id].length - 3) / 2;
  const need = new Map<number, number>(steps.map(({ id }) => [id, 0]));
  for (const { id, toward } of steps) if (toward >= 0) need.set(toward, need.get(toward)! + width(id));
  const wide = new Map(steps.map(({ id }) => [id, [...shapes[id], ...ringOf(shapes[id])]])); // a slot in here is lost when the folder is placed
  const slotRing = new Map([...wide].map(([id, cells]) => [id, ringOf(cells)]));
  const slots = (id: number, at: Cell2): Cell2[] =>
    shift(slotRing.get(id)!, at).filter(([q, r]) => !patch.taken.has(num(q, r)) && !DIRS.some(([a, b]) => patch.taken.has(num(q + a, r + b))));

  let apart = 0;
  for (const { id, toward } of steps) {
    let spot: Cell2 = [0, 0];
    if (toward >= 0) {
      need.set(toward, need.get(toward)! - width(id));
      const scarce = new Map<number, number>(); // slots of folders that are short of them
      for (const [i, cells] of coords) {
        const open = need.get(i)! > 1 ? slots(i, cells[0]) : [];
        if (open.length < need.get(i)!) for (const [q, r] of open) scarce.set(num(q, r), (scarce.get(num(q, r)) ?? 0) + 1);
      }
      const cost = ([q, r]: Cell2): number =>
        spare * wide.get(id)!.reduce((sum, [a, b]) => sum + (scarce.get(num(q + a, r + b)) ?? 0), 0) +
        (need.get(id) ? ownRoom * Math.max(0, need.get(id)! - slots(id, [q, r]).length) : 0);
      const beside = bestSpot(shapes[id], coords.get(toward)!, patch, [0, 0], pull, Infinity, cost);
      if (!beside) apart++;
      // Walled in: the free spot closest to its tree neighbour.
      spot = beside ?? bestSpot(shapes[id], patch.cells, patch, coords.get(toward)![0], 0, Infinity, cost)!;
    }
    coords.set(id, shift(shapes[id], spot));
    addTo(patch, coords.get(id)!);
  }

  const covered = new Set<number>();
  for (const [q, r] of patch.cells.slice(shapes[steps[0].id].length)) {
    const [x, y] = axialToPixel(q, r, 1);
    const half = Math.asin(Math.min(1, 0.87 / Math.hypot(x, y)));
    for (const a of [-half, 0, half]) covered.add((Math.floor(((Math.atan2(y, x) + a) * 18) / Math.PI) + 72) % 36);
  }
  return { coords, score: 2 * apart + 36 - covered.size };
}

/** Half the height of the smallest barrel, TALL wide for its height, that holds these cells. Smaller = a better fit. */
function barrel(cells: Cell2[]): number {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const at = cells.map(([q, r]) => axialToPixel(q, r, 1));
  for (const [x, y] of at) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
  return at.reduce((most, [x, y]) => Math.max(most, (Math.abs(x - mx) / TALL) ** 2.5 + Math.abs(y - my) ** 2.5), 0) ** 0.4;
}

/** How strongly the projects are stacked upwards and downwards; the packing that fits a tall hive best is used. */
const STACKS = [TALL, 0.6, 0.45, 0.9];
const WORSE = 1.12; // how much bigger the hive may be for keeping the projects where they were

/**
 * Where every section's cells go: one list of axial cells per section (index = section id). Each project is grown on its
 * own from its biggest folder outwards (see growOrder and growPiece), with the weights that suit it best. The finished
 * projects are then packed against each other, above and below before beside: loose folders first, then the biggest.
 * `was` = the middle of each project on the map before: they stay there, unless that no longer makes a good hive.
 */
function placeSections(parent: number[], project: string[], items: number[], shapes: Cell2[][], was: Map<string, Cell2>): Cell2[][] {
  const size = new Map<string, number>();
  project.forEach((p, i) => size.set(p, (size.get(p) ?? 0) + shapes[i].length));
  const rank = [...size.keys()].sort((a, b) => Number(b === '') - Number(a === '') || size.get(b)! - size.get(a)! || a.localeCompare(b));

  const coords: Cell2[][] = new Array(shapes.length);
  const pieces = new Map<string, number[][]>(rank.map((p) => [p, []]));
  const order = growOrder(parent, project, items, shapes.map((s) => s.length));
  for (let from = 0, to = 1; from < order.length; from = to++) {
    while (to < order.length && order[to].toward >= 0) to++; // one connected piece: a centre and what follows from it
    const steps = order.slice(from, to);
    let best = growPiece(steps, shapes, WEIGHTS[0]);
    for (const w of WEIGHTS.slice(1)) {
      const other = best.score ? growPiece(steps, shapes, w) : best;
      if (other.score < best.score) best = other;
    }
    for (const [id, cells] of best.coords) coords[id] = cells;
    pieces.get(project[steps[0].id])!.push(steps.map((s) => s.id));
  }

  const pack = (tall: number, stay?: Map<string, Cell2>): { coords: Cell2[][]; size: number } => {
    const placed = [...coords];
    const dock = (list: number[], onto: Patch, old?: Cell2): void => {
      const cells = list.flatMap((id) => placed[id]);
      const mid = middleOf(cells);
      const spot: Cell2 = onto.cells.length
        ? bestSpot(cells, onto.cells, onto, old ?? [0, 0], old ? 0 : 0.6, old ? Infinity : 4, undefined, tall)!
        : old ? [Math.round(old[0] - mid[0]), Math.round(old[1] - mid[1])] : [0, 0];
      for (const id of list) addTo(onto, (placed[id] = shift(placed[id], spot)));
    };
    const map: Patch = { cells: [], taken: new Set() };
    for (const p of rank) {
      const group: Patch = { cells: [], taken: new Set() };
      for (const list of pieces.get(p)!) dock(list, group);
      dock(pieces.get(p)!.flat(), map, stay?.get(p));
    }
    return { coords: placed, size: barrel(map.cells) };
  };
  const fresh = STACKS.map((tall) => pack(tall)).reduce((best, other) => (other.size < best.size - 1e-6 ? other : best));
  const same = was.size ? pack(TALL, was) : fresh;
  return same.size <= fresh.size * WORSE ? same.coords : fresh.coords;
}

/** Counts for the "everything is on the map" check. */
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
export const HEX_SHALLOW = '#f5a800'; // mirrors --hex-shallow
export const HEX_DEEP = '#ffcb5c'; // mirrors --hex-deep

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
