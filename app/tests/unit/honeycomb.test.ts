import { describe, it, expect, beforeAll } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { listTree } from '../../src/main/core/tree-list';
import {
  buildHoneycomb, cellXY, contrast, countMap, depthFill, edgeBetween, HEX_LABEL, HEX_SIZE, legendEntries, luminance,
  growOrder, hexShape, pixelToAxial, projectKey, type HoneyMap,
} from '../../src/renderer/panes/honeycomb-layout';
import { hiveFor } from '../../src/renderer/honey/hive-shape';
import { evolveHoneycomb } from '../../src/renderer/panes/honeycomb-live';
import { Activity, SHOW_MS } from '../../src/renderer/honey/activity';
import { languageOf, typeOf } from '../../src/renderer/honey/file-types';
import { VARIANTS, variantFor, vary } from '../../src/renderer/honey/variety';
import { cellUnder } from '../../src/renderer/honey/placement';
import type { TreeNode } from '../../src/renderer/app/types';

// app/tests/unit -> app -> The Hive -> Projects -> Colin's Dome
const VAULT = path.resolve(__dirname, '..', '..', '..', '..', '..');
const MAP_SRC = path.resolve(__dirname, '..', '..', 'src', 'renderer', 'honey', 'scene.ts');
const DIRS: Array<[number, number]> = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const key = (q: number, r: number): string => `${q},${r}`;

const folder = (name: string, children: TreeNode[]): TreeNode => ({ name, kind: 'folder', children });
const files = (n: number, prefix = 'n'): TreeNode[] => Array.from({ length: n }, (_, i) => ({ name: `${prefix}${i}.md`, kind: 'file' as const }));

/** A copy of the tree with one more file at the front of the folder at `rel`. */
function addFile(node: TreeNode, rel: string, name: string, here = ''): TreeNode {
  if (here === rel) return { ...node, children: [{ name, kind: 'file' }, ...(node.children ?? [])] };
  return { ...node, children: (node.children ?? []).map((c) => (c.kind === 'folder' ? addFile(c, rel, name, here ? `${here}/${c.name}` : c.name) : c)) };
}

/** A copy of the tree without the file or folder at `rel`. */
function drop(node: TreeNode, rel: string, here = ''): TreeNode {
  const at = (c: TreeNode): string => (here ? `${here}/${c.name}` : c.name);
  return { ...node, children: (node.children ?? []).filter((c) => at(c) !== rel).map((c) => (c.kind === 'folder' ? drop(c, rel, at(c)) : c)) };
}

/** Occupied cells form one region: connected, and every empty cell inside the bounding box reaches the outside. */
function regionCheck(m: HoneyMap): { connected: boolean; holes: number } {
  const seen = new Set<string>([key(m.cells[0].q, m.cells[0].r)]);
  const stack = [m.cells[0]];
  while (stack.length) {
    const c = stack.pop()!;
    for (const [dq, dr] of DIRS) {
      const k = key(c.q + dq, c.r + dr);
      const i = m.at.get(k);
      if (i != null && !seen.has(k)) (seen.add(k), stack.push(m.cells[i]));
    }
  }
  let q0 = Infinity, q1 = -Infinity, r0 = Infinity, r1 = -Infinity;
  for (const c of m.cells) [q0, q1, r0, r1] = [Math.min(q0, c.q), Math.max(q1, c.q), Math.min(r0, c.r), Math.max(r1, c.r)];
  [q0, q1, r0, r1] = [q0 - 1, q1 + 1, r0 - 1, r1 + 1];
  const out = new Set<string>([key(q0, r0)]);
  const todo: Array<[number, number]> = [[q0, r0]];
  while (todo.length) {
    const [q, r] = todo.pop()!;
    for (const [dq, dr] of DIRS) {
      const [nq, nr] = [q + dq, r + dr];
      const k = key(nq, nr);
      if (nq < q0 || nq > q1 || nr < r0 || nr > r1 || out.has(k) || m.at.has(k)) continue;
      out.add(k);
      todo.push([nq, nr]);
    }
  }
  let holes = 0;
  for (let q = q0; q <= q1; q++) for (let r = r0; r <= r1; r++) if (!m.at.has(key(q, r)) && !out.has(key(q, r))) holes++;
  return { connected: seen.size === m.cells.length, holes };
}

function dividerCheck(m: HoneyMap): void {
  const want = new Set<string>();
  m.cells.forEach((c, i) => {
    for (const [dq, dr] of DIRS) {
      const j = m.at.get(key(c.q + dq, c.r + dr));
      if (j != null && m.cells[j].comb !== c.comb) want.add(`${Math.min(i, j)}-${Math.max(i, j)}`);
    }
  });
  const got = new Set(m.dividers.map(([a, b]) => `${Math.min(a, b)}-${Math.max(a, b)}`));
  expect(got.size).toBe(m.dividers.length); // each edge once
  expect(got).toEqual(want); // exactly the edges between different folders, none inside one folder
}

let vaultTree: Awaited<ReturnType<typeof listTree>>;
let vaultMap: HoneyMap;

describe('merged honeycomb (R12b)', () => {
  beforeAll(async () => {
    vaultTree = await listTree(VAULT);
    vaultMap = buildHoneycomb(vaultTree.root);
  }, 120000);

  it('draws no connector lines: the only line segments are shared hex edges', () => {
    const src = fs.readFileSync(MAP_SRC, 'utf8');
    expect(src).not.toMatch(/linkPairs|\.parent\]/);
    expect(src.match(/lineTo\(/g)?.length).toBe(1); // addEdge, from edgeBetween
    for (const [a, b] of vaultMap.dividers) {
      const A = vaultMap.cells[a];
      const B = vaultMap.cells[b];
      expect(DIRS.some(([dq, dr]) => A.q + dq === B.q && A.r + dr === B.r)).toBe(true); // neighbours only
      const [x1, y1, x2, y2] = edgeBetween(A, B);
      for (const C of [A, B]) {
        const [cx, cy] = cellXY(C);
        expect(Math.hypot(x1 - cx, y1 - cy)).toBeCloseTo(HEX_SIZE, 6); // both ends are corners of both hexes
        expect(Math.hypot(x2 - cx, y2 - cy)).toBeCloseTo(HEX_SIZE, 6);
      }
    }
  });

  it('is ONE connected map, and every section touches another', () => {
    const kids = Array.from({ length: 30 }, (_, i) => folder(`f${i}`, [...files((i * 7) % 23), ...(i % 4 ? [] : [folder('sub', files(i % 9))])]));
    for (const m of [buildHoneycomb(folder('v', kids)), vaultMap]) {
      const { connected } = regionCheck(m);
      expect(connected).toBe(true);
      const touches = new Set<number>();
      for (const [a, b] of m.dividers) touches.add(m.cells[a].comb).add(m.cells[b].comb);
      expect(touches.size).toBe(m.combs.length);
    }
  });

  it('is organic, not a rectangle: sub-folders branch off their parent and the shape leaves its bounding box ragged', () => {
    const tree = folder('v', [
      folder('A', [...files(12), folder('A1', files(20)), folder('A2', [...files(6), folder('A2x', files(9))])]),
      folder('B', [...files(15), folder('B1', files(10))]),
      folder('C', files(18)),
      ...files(4),
    ]);
    const m = buildHoneycomb(tree);
    const touching = (a: number, b: number): boolean => m.dividers.some(([i, j]) => (m.cells[i].comb === a && m.cells[j].comb === b) || (m.cells[i].comb === b && m.cells[j].comb === a));
    m.combs.forEach((c, i) => c.parent >= 0 && expect(touching(i, c.parent)).toBe(true)); // each folder links straight off its parent
    for (const t of [m, vaultMap]) {
      let q0 = Infinity, q1 = -Infinity, r0 = Infinity, r1 = -Infinity;
      for (const c of t.cells) [q0, q1, r0, r1] = [Math.min(q0, c.q), Math.max(q1, c.q), Math.min(r0, c.r), Math.max(r1, c.r)];
      expect(t.cells.length / ((q1 - q0 + 1) * (r1 - r0 + 1))).toBeLessThan(0.7); // a filled rectangle would be near 1
    }
  });

  it("puts every file and folder of the Colin's Dome vault on the map", () => {
    const n = countMap(vaultMap);
    expect(vaultTree.files).toBeGreaterThan(100);
    expect(n.combs).toBe(vaultTree.folders);
    expect(n.files).toBe(vaultTree.files);
    expect(vaultMap.at.size).toBe(vaultMap.cells.length); // one uniform grid: no two hexes share a cell
  });

  it('puts a divider exactly on the edges between different folders', () => {
    dividerCheck(vaultMap);
    dividerCheck(buildHoneycomb(folder('v', [folder('a', files(9)), folder('b', files(4)), ...files(5)])));
  });

  it('lays out the same vault identically', () => {
    const again = buildHoneycomb(vaultTree.root);
    expect(again.cells.map((c) => `${c.rel}@${c.q},${c.r}`)).toEqual(vaultMap.cells.map((c) => `${c.rel}@${c.q},${c.r}`));
  });

  it('fits live changes into the map: other folders stay, removed files leave no gap, all stays one comb (V1.2.0)', () => {
    const own = (m: HoneyMap, rel: string) => m.combs.find((c) => c.rel === rel)!.cells.map((i) => m.cells[i]);
    const others = (m: HoneyMap, rel: string) => m.cells.filter((c) => m.combs[c.comb].rel !== rel).map((c) => `${c.rel}@${c.q},${c.r}`);
    const folders = vaultMap.combs.filter((c) => c.rel && c.cells.length > 3 && vaultMap.cells[c.cells[0]].kind === 'folder').slice(0, 40);
    expect(folders.length).toBeGreaterThan(5);
    let fitted = 0;
    for (const c of folders) {
      const rel = `${c.rel}/000 new note.md`;
      const tree = addFile(vaultTree.root, c.rel, '000 new note.md');
      const grown = evolveHoneycomb(vaultMap, tree);
      if (!grown) continue; // boxed in: the app lays the map out afresh
      fitted++;
      expect(grown.byRel.has(rel)).toBe(true);
      expect(others(grown, c.rel)).toEqual(others(vaultMap, c.rel));
      expect(grown.at.size).toBe(grown.cells.length);
      expect(regionCheck(grown).connected).toBe(true);
      const back = evolveHoneycomb(grown, vaultTree.root);
      if (back) {
        expect(back.byRel.has(rel)).toBe(false);
        expect(own(back, c.rel).length).toBe(c.cells.length);
        expect(regionCheck(back).connected).toBe(true);
      }
    }
    expect(fitted).toBeGreaterThan(folders.length / 2);

    const small = buildHoneycomb(folder('v', [folder('a', files(20)), folder('b', files(8))]));
    const more = evolveHoneycomb(small, folder('v', [folder('a', files(20)), folder('b', files(8)), folder('c', files(2))]))!;
    expect(own(more, 'c').length).toBe(3); // a new folder docks on
    expect(regionCheck(more).connected).toBe(true);
    expect(evolveHoneycomb(more, drop(folder('v', [folder('a', files(20)), folder('b', files(8)), folder('c', files(2))]), 'c'))!.combs.length).toBe(3);
  }, 120000);

  it('shows live writes for a short while, and a delete at its folder (V1.4.0)', () => {
    const m = buildHoneycomb(folder('v', [folder('a', files(3))]));
    const act = new Activity();
    expect(act.note({ kind: 'modified', path: 'a/n0.md', source: 'startup' }, 0)).toBe(false); // older changes do not show
    act.note({ kind: 'modified', path: 'a/n1.md', source: 'live' }, 0);
    act.note({ kind: 'deleted', path: 'a/old.md', source: 'live' }, 0);
    expect(act.spots(m, 10).map((p) => [p.cell.rel, p.gone])).toEqual([['a/n1.md', false], ['a', true]]);
    const later = act.spots(m, SHOW_MS - 1000);
    expect(later[0].v).toBeLessThan(1);
    expect(act.spots(m, SHOW_MS + 1)).toEqual([]);
    expect(act.active).toBe(false);
  });

  it('colours each project with its own family, lighter when deeper, and lists every project in the legend', () => {
    const v = folder('v', [
      folder('Projects', [
        folder('The Hive', [...files(3), folder('app', [folder('src', files(2))])]),
        folder('Network Dashboard', files(4)),
        folder('Clip N Farm', files(2)),
        folder('Zeta Lab', files(1)),
      ]),
      folder('Claude', [folder('Agents', files(3))]),
      folder('Misc', files(2)),
      { name: 'CLAUDE.md', kind: 'file' },
    ]);
    const m = buildHoneycomb(v);
    const names = legendEntries(m).map((p) => p.name).sort();
    expect(names).toEqual(['Claude', 'Clip N Farm', 'Everything else', 'Network Dashboard', 'The Hive', 'Zeta Lab']);
    expect(new Set(m.projects.map((p) => p.shallow)).size).toBe(m.projects.length); // one colour per project
    const proj = (rel: string) => m.projects[m.cells[m.byRel.get(rel)!].project].name;
    expect(proj('Projects/The Hive/app/src/n0.md')).toBe('The Hive');
    expect(proj('Claude/Agents/n1.md')).toBe('Claude');
    expect(proj('Misc/n0.md')).toBe('Everything else');
    const hive = legendEntries(m).find((p) => p.name === 'The Hive')!;
    expect(hive.files).toBe(5);
    const top = m.cells[m.byRel.get('Projects/The Hive/n0.md')!];
    const deep = m.cells[m.byRel.get('Projects/The Hive/app/src/n0.md')!];
    expect(luminance(depthFill(deep.depth, hive.shallow, hive.deep))).toBeGreaterThan(luminance(depthFill(top.depth, hive.shallow, hive.deep)));
    for (const p of m.projects) {
      for (let d = 1; d < 7; d++) expect(luminance(depthFill(d + 1, p.shallow, p.deep))).toBeGreaterThan(luminance(depthFill(d, p.shallow, p.deep)));
      expect(contrast(HEX_LABEL, p.shallow)).toBeGreaterThanOrEqual(4.5); // labels stay readable at both ends
      expect(contrast(HEX_LABEL, p.deep)).toBeGreaterThanOrEqual(4.5);
    }
    const real = legendEntries(vaultMap).map((p) => p.name);
    for (const n of ['The Hive', 'Network Dashboard', 'Clip N Farm', 'Claude', 'Everything else']) expect(real).toContain(n);
  });

  it('grows each project from its biggest folder outwards along the folder tree (V1.0.2)', () => {
    const m = buildHoneycomb(folder('v', [
      folder('Projects', [
        // The biggest folder is a sub-folder (core), and a big one (heavy) sits two levels below it.
        folder('Alpha', [
          ...files(8),
          folder('core', [
            ...files(60),
            folder('mid', [...files(5), folder('heavy', files(45))]),
            ...[24, 20, 18, 18, 14, 10, 6].map((n, i) => folder(`c${i}`, files(n))),
          ]),
          ...[22, 16, 9].map((n, i) => folder(`t${i}`, files(n))),
        ]),
        // The biggest folder is the project's top folder.
        folder('Beta', [...files(40), ...[18, 16, 14, 12, 10, 8, 7, 6, 6].map((n, i) => folder(`b${i}`, files(n)))]),
      ]),
      ...files(3),
    ]));
    const comb = (rel: string): number => m.combs.findIndex((c) => c.rel === rel);
    const own = m.combs.map((c) => c.cells.length - 1);
    const order = growOrder(m.combs.map((c) => c.parent), m.combs.map((c) => projectKey(c.rel)), own, m.combs.map((c) => c.cells.length));
    expect(order.length).toBe(m.combs.length);

    for (const [proj, centre] of [['Projects/Alpha', 'Projects/Alpha/core'], ['Projects/Beta', 'Projects/Beta']]) {
      const mid = comb(centre);
      const first = order.find((o) => projectKey(m.combs[o.id].rel) === proj)!;
      expect(first).toEqual({ id: mid, toward: -1 }); // the biggest folder is placed first
      // Inside its section: looking out from it, folders of the same project are in the way all around. Only a seam between
      // two hexagons may be open: never 20 degrees or more, as the smallest folder (7 cells) is 25 to 32 wide there.
      const [x, y] = cellXY(m.cells[m.combs[mid].cells[0]]);
      const open: number[] = [];
      for (let deg = 0; deg < 360; deg += 5) {
        let hit = false;
        for (let d = 0; d < 60 * HEX_SIZE && !hit; d += HEX_SIZE / 2) {
          const [q, r] = pixelToAxial(x + d * Math.cos((deg * Math.PI) / 180), y + d * Math.sin((deg * Math.PI) / 180));
          const i = m.at.get(key(q, r));
          hit = i != null && m.cells[i].comb !== mid && m.cells[i].project === m.combs[mid].project;
        }
        if (!hit) open.push(deg);
      }
      const wideGap = open.filter((d) => [5, 10, 15, 20].every((k) => open.includes((d + k) % 360)));
      expect(wideGap, `${centre} is open at ${open} degrees`).toEqual([]);
    }

    const touching = new Set(m.dividers.flatMap(([a, b]) => [`${m.cells[a].comb}-${m.cells[b].comb}`, `${m.cells[b].comb}-${m.cells[a].comb}`]));
    for (const { id, toward } of order) if (toward >= 0) expect(touching.has(`${id}-${toward}`), m.combs[id].rel).toBe(true);
    // The tree wins over size: heavy is the second biggest, but it waits for mid and hangs off it.
    const place = (rel: string): number => order.findIndex((o) => o.id === comb(rel));
    expect(place('Projects/Alpha/core/mid/heavy')).toBe(place('Projects/Alpha/core/mid') + 1);
    expect(order[place('Projects/Alpha/core/mid/heavy')].toward).toBe(comb('Projects/Alpha/core/mid'));
    // Biggest first among the centre's own neighbours.
    const ring = order.filter((o) => o.toward === comb('Projects/Alpha/core')).map((o) => m.combs[o.id].cells.length);
    expect(ring).toEqual([...ring].sort((a, b) => b - a));
  });

  it('gives every section all its cells on random folder trees, as one connected map', () => {
    for (let seed = 1; seed <= 60; seed++) {
      let s = seed, made = 0;
      const rnd = (): number => (s = (s * 48271) % 2147483647) / 2147483647;
      const make = (d: number): TreeNode => {
        const name = `d${made++}`;
        const own = files(Math.floor(rnd() * 30));
        const kids = d < 4 ? Array.from({ length: Math.floor(rnd() * (d === 0 ? 8 : 6)) }, () => (made < 160 ? make(d + 1) : null)) : [];
        return folder(name, [...own, ...kids.filter((k): k is TreeNode => k !== null)]);
      };
      const m = buildHoneycomb(make(0));
      expect(m.at.size, `seed ${seed}`).toBe(m.cells.length); // no two hexes on one spot
      expect(regionCheck(m).connected, `seed ${seed}`).toBe(true);
    }
  }, 60000);

  it('is taller than it is wide, like a beehive, for small and large trees (V1.10.0)', () => {
    const tree = (projects: number, folders: number, each: number): TreeNode => folder('v', [
      folder('Projects', Array.from({ length: projects }, (_, p) => folder(`P${p}`, [
        ...files(each + p), ...Array.from({ length: folders }, (__, i) => folder(`f${i}`, files((i * 7 + p * 3) % (each * 2)))),
      ]))),
      ...files(4),
    ]);
    const maps: Array<[string, HoneyMap]> = [
      ['small', buildHoneycomb(tree(3, 3, 5))], ['middle', buildHoneycomb(tree(5, 8, 10))], ['large', buildHoneycomb(tree(7, 25, 16))], ['vault', vaultMap],
    ];
    const span = (v: number[]): number => v.reduce((a, b) => Math.max(a, b)) - v.reduce((a, b) => Math.min(a, b)) + 2 * HEX_SIZE;
    const got = maps.map(([name, m]) => {
      const at = m.cells.map(cellXY);
      const h = hiveFor(at);
      return { name, cells: m.cells.length, map: span(at.map((p) => p[0])) / span(at.map((p) => p[1])), hive: h.a / h.b };
    });
    for (const g of got) {
      expect(g.map, JSON.stringify(got)).toBeLessThanOrEqual(0.85);
      expect(g.hive, JSON.stringify(got)).toBeLessThanOrEqual(0.85);
    }
  }, 60000);

  it('keeps every project where it was when a change does not fit and the map is laid out afresh (V1.10.0)', () => {
    const middle = (m: HoneyMap, project: string): [number, number] => {
      const at = m.cells.filter((c) => m.projects[c.project].key === project).map(cellXY);
      return [at.reduce((n, p) => n + p[0], 0) / at.length, at.reduce((n, p) => n + p[1], 0) / at.length];
    };
    const same = buildHoneycomb(vaultTree.root, [], vaultMap);
    expect(same.cells.map((c) => `${c.rel}@${c.q},${c.r}`)).toEqual(vaultMap.cells.map((c) => `${c.rel}@${c.q},${c.r}`));
    for (const grows of vaultMap.projects.filter((p) => p.cells > 0 && p.key)) {
      let tree: TreeNode = vaultTree.root;
      for (let i = 0; i < 4; i++) tree = addFile(tree, grows.key, `00${i} new.md`);
      const m = buildHoneycomb(tree, [], vaultMap);
      expect(regionCheck(m).connected).toBe(true);
      for (const p of vaultMap.projects.filter((x) => x.cells > 0)) {
        const [a, b] = [middle(vaultMap, p.key), middle(m, p.key)];
        expect(Math.hypot(a[0] - b[0], a[1] - b[1]) / HEX_SIZE, `${p.name} moved when ${grows.name} grew`).toBeLessThan(12);
      }
    }
  }, 60000);

  it('packs every folder as a compact hexagon of exactly its own hexes, without spare ones (V1.2.0)', () => {
    for (let n = 1; n <= 200; n++) {
      const shape = hexShape(n);
      expect(shape.length).toBe(n);
      expect(new Set(shape.map(([q, r]) => key(q, r))).size).toBe(n);
      expect(shape[0]).toEqual([0, 0]);
      // Full rings, and only the last one may have room left.
      const ring = shape.map(([q, r]) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)));
      const last = Math.max(...ring);
      for (let k = 1; k < last; k++) expect(ring.filter((v) => v === k).length).toBe(6 * k);
    }
    for (const c of vaultMap.combs) expect(c.cells.length).toBe(1 + c.cells.slice(1).filter((i) => vaultMap.cells[i].rel).length);
    expect(vaultMap.cells.length).toBe(vaultTree.files + vaultTree.folders);
  });

  it('lets every project touch another one, and the pointer finds every hex (V1.2.0)', () => {
    const touching = new Set<number>();
    for (const [a, b] of vaultMap.dividers) {
      const [p, q] = [vaultMap.cells[a].project, vaultMap.cells[b].project];
      if (p !== q) touching.add(p).add(q);
    }
    vaultMap.projects.forEach((p, i) => p.cells && expect(touching.has(i), p.name).toBe(true));
    for (const c of vaultMap.cells) expect(cellUnder(vaultMap, ...cellXY(c), 0)).toBe(c);
  });

  it('mixes the shades inside a project, but every tile stays closest to its own project (V1.2.1)', () => {
    const rgb = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const far = (a: string, b: string): number => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
    const ps = legendEntries(vaultMap);
    for (const p of ps) {
      const top = depthFill(1, p.shallow, p.deep);
      for (let v = 0; v < VARIANTS.length; v++) {
        const c = vary(top, v);
        for (const o of ps) if (o !== p) expect(far(c, top), `${p.name} ${v} against ${o.name}`).toBeLessThan(far(c, depthFill(1, o.shallow, o.deep)));
        for (let d = 1; d < 8; d++) expect(contrast(HEX_LABEL, vary(depthFill(d, p.shallow, p.deep), v)), `${p.name} ${v}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const c of vaultMap.combs.filter((x) => x.cells.length > 15)) expect(new Set(c.cells.map((i) => variantFor(vaultMap.cells[i].rel))).size).toBeGreaterThan(2);
  });

  it('knows the kind of a file from its name (V1.2.1)', () => {
    const names = ['a/README.md', 'x.test.ts', 'x.mjs', 'Run.cmd', 'x.css', 'x.html', 'x.svg', 'x.PNG', 'x.json', 'a/.gitignore', 'x.js.bak', 'x.log', 'LICENSE'];
    expect(names.map(typeOf)).toEqual(['markdown', 'code', 'code', 'code', 'web', 'web', 'picture', 'picture', 'data', 'data', 'other', 'other', 'other']);
  });

  it('labels a code file with its language (V1.9.7)', () => {
    const table = { js: 'JS', mjs: 'JS', cjs: 'JS', jsx: 'JSX', ts: 'TS', mts: 'TS', cts: 'TS', tsx: 'TSX', py: 'PY', ps1: 'PS1', cmd: 'CMD', bat: 'BAT', sh: 'SH', vbs: 'VBS', java: 'JAVA', kt: 'KT', rs: 'RS', go: 'GO', c: 'C', cpp: 'C++', h: 'H', cs: 'C#', lua: 'LUA', sql: 'SQL' };
    for (const [end, label] of Object.entries(table)) expect(languageOf(`a/x.${end}`), end).toBe(label);
    expect(['X.PS1', 'README.md', 'x.css', 'x.json', 'LICENSE'].map(languageOf)).toEqual(['PS1', '', '', '', '']);
  });

  it('maps a hex centre back to its own cell', () => {
    const map = buildHoneycomb(folder('v', files(40)));
    for (const c of map.cells) expect(pixelToAxial(...cellXY(c)).map((v) => v + 0)).toEqual([c.q + 0, c.r + 0]);
  });
});
