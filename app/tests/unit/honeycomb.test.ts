import { describe, it, expect, beforeAll } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { listTree } from '../../src/main/core/tree-list';
import {
  buildHoneycomb, cellXY, contrast, countMap, depthFill, edgeBetween, HEX_LABEL, HEX_SIZE, legendEntries, luminance,
  pixelToAxial, type HoneyMap,
} from '../../src/renderer/panes/honeycomb-layout';
import type { TreeNode } from '../../src/renderer/app/types';

// app/tests/unit -> app -> The Hive -> Projects -> Colin's Dome
const VAULT = path.resolve(__dirname, '..', '..', '..', '..', '..');
const MAP_SRC = path.resolve(__dirname, '..', '..', 'src', 'renderer', 'panes', 'HoneycombMap.tsx');
const DIRS: Array<[number, number]> = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const key = (q: number, r: number): string => `${q},${r}`;

const folder = (name: string, children: TreeNode[]): TreeNode => ({ name, kind: 'folder', children });
const files = (n: number, prefix = 'n'): TreeNode[] => Array.from({ length: n }, (_, i) => ({ name: `${prefix}${i}.md`, kind: 'file' as const }));

/** A copy of the tree with one more file at the front of the folder at `rel`. */
function addFile(node: TreeNode, rel: string, name: string, here = ''): TreeNode {
  if (here === rel) return { ...node, children: [{ name, kind: 'file' }, ...(node.children ?? [])] };
  return { ...node, children: (node.children ?? []).map((c) => (c.kind === 'folder' ? addFile(c, rel, name, here ? `${here}/${c.name}` : c.name) : c)) };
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
    expect(src.match(/lineTo\(/g)?.length).toBe(2); // one in the hex outline, one in the divider edges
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

  it('is ONE connected region with no gaps, and every section touches another', () => {
    const kids = Array.from({ length: 30 }, (_, i) => folder(`f${i}`, [...files((i * 7) % 23), ...(i % 4 ? [] : [folder('sub', files(i % 9))])]));
    for (const m of [buildHoneycomb(folder('v', kids)), vaultMap]) {
      const { connected, holes } = regionCheck(m);
      expect(connected).toBe(true);
      expect(holes).toBe(0);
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

  it('lays out the same vault identically, and adding a file moves no other folder', () => {
    const again = buildHoneycomb(vaultTree.root);
    expect(again.cells.map((c) => `${c.rel}@${c.q},${c.r}`)).toEqual(vaultMap.cells.map((c) => `${c.rel}@${c.q},${c.r}`));
    const roomy = vaultMap.combs.filter((c) => c.spare >= 1 && c.rel).slice(0, 25);
    expect(roomy.length).toBeGreaterThan(5);
    for (const c of roomy) {
      const grown = buildHoneycomb(addFile(vaultTree.root, c.rel, '000 new note.md'));
      expect(grown.byRel.has(`${c.rel}/000 new note.md`)).toBe(true);
      const own = vaultMap.combs.indexOf(c);
      let moved = 0;
      for (const cell of vaultMap.cells) {
        if (cell.comb === own) continue;
        const j = cell.kind === 'spare' ? grown.at.get(key(cell.q, cell.r)) : grown.byRel.get(cell.rel);
        const g = j != null ? grown.cells[j] : null;
        if (!g || g.q !== cell.q || g.r !== cell.r || g.rel !== cell.rel) moved++;
      }
      expect(moved).toBe(0); // only the folder's own section changes
    }
  }, 120000);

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

  it('maps a hex centre back to its own cell', () => {
    const map = buildHoneycomb(folder('v', files(40)));
    for (const c of map.cells) expect(pixelToAxial(...cellXY(c)).map((v) => v + 0)).toEqual([c.q + 0, c.r + 0]);
  });
});
