// The still picture of the map in two layers: the tiles (with outlines and hanging drips) and, above everything, the text.
// Between them the painter draws what moves: the borders of changed files, the ambient light and the hovered tile.
import { cellXY, depthFill, edgeBetween, HEX_SIZE, pixelToAxial, type HexCell, type HoneyMap } from '../panes/honeycomb-layout';
import { labelSpot, type Spot } from './label-spot';
import { dripFor, drawDrip, type Drip } from './drips';
import { layersAt } from './far';
import { drawFolderTag, drawLabel, drawPlate, type OnGroup, type Rect } from './labels';
import type { ProjectLook } from './looks';
import type { Placement } from './placement';
import { hexTrace, shade } from './ink';
import { artFor, drawSlosh, putTile, tileSprite, type TileArt } from './tile-art';

type Ctx = CanvasRenderingContext2D;
export interface View { x: number; y: number; k: number } // world point at the canvas centre, and zoom (px per world unit)

export interface Tile {
  art: TileArt;
  drip: Drip | null;
}
export interface Scene {
  map: HoneyMap;
  place: Placement;
  looks: ProjectLook[];
  tiles: Map<HexCell, Tile>;
  outlines: Path2D[]; // per project, world units
  borders: Path2D; // between two folders of one project
  joints: Path2D; // where two projects touch
  biggest: number[]; // sections, biggest first
  folderSpots: Spot[]; // where each section's name goes
  projectSpots: Array<Spot | null>;
}

/** Tiles on their way after a change on disk. */
export interface Morph {
  from: Map<string, [number, number]>; // where each path was, world units; a path that is not here is new
  gone: Array<{ cell: HexCell; at: [number, number]; look: ProjectLook }>;
  t: number; // 0..1, eased
  settle: number; // opacity of the outlines while many tiles move
}

export interface Shot {
  view: View;
  w: number;
  h: number;
  dpr: number;
  home: View; // whole-vault view
  picked: number; // section the map is zoomed to, or -1
  project: number; // project picked in the legend, or -1
  focus: number; // 0..1, how far the rest is dimmed
  selected: string | null;
  grow: number; // opening animation: world distance the cells have reached, Infinity when done
  morph: Morph | null;
  building?: Set<string>; // cells still being built: drawn by build-art.ts instead
}

export const LABEL_MIN = 38; // hex screen radius (px) from which every hex is labelled
const NAME_MIN_WIDTH = 44; // below that, a section at least this wide on screen (px) shows its name
const DIM = 0.42; // hexes outside the picked project
const DIM_NEAR = 0.78; // other sections of the picked project
const SHADE = 0.8; // how dark a tile that steps back gets
export const TILE = 0.955; // tile radius as a share of its cell

const SIDES: Array<[number, number]> = [[1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1]]; // neighbour across side i
export const kindOf = (c: HexCell): 'file' | 'folder' => (c.kind === 'folder' || c.kind === 'collapsed' ? 'folder' : 'file');

const artOf = (c: HexCell, look: ProjectLook): TileArt => artFor(c.rel, kindOf(c), depthFill(c.depth, look.shallow, look.deep));

function addEdge(p: Path2D, a: HexCell, b: { q: number; r: number }): void {
  const [x1, y1, x2, y2] = edgeBetween(a, b);
  p.moveTo(x1, y1);
  p.lineTo(x2, y2);
}

/** Every hex side of `cells` with nothing of the same group on the other side. */
function outline(m: HoneyMap, cells: Iterable<HexCell>, same: (c: HexCell) => boolean): Path2D {
  const p = new Path2D();
  for (const c of cells) {
    for (const [dq, dr] of SIDES) {
      const j = m.at.get(`${c.q + dq},${c.r + dr}`);
      if (j == null || !same(m.cells[j])) addEdge(p, c, { q: c.q + dq, r: c.r + dr });
    }
  }
  return p;
}
export const sectionOutline = (m: HoneyMap, comb: number): Path2D => outline(m, m.combs[comb].cells.map((i) => m.cells[i]), (c) => c.comb === comb);

export function makeScene(map: HoneyMap, place: Placement, looks: ProjectLook[]): Scene {
  const tiles = new Map<HexCell, Tile>();
  for (const c of map.cells) {
    const below = map.at.has(`${c.q},${c.r + 1}`) || map.at.has(`${c.q - 1},${c.r + 1}`);
    tiles.set(c, {
      art: artOf(c, looks[c.project]),
      drip: below ? null : dripFor(c.rel),
    });
  }
  const [borders, joints] = [new Path2D(), new Path2D()];
  for (const [a, b] of map.dividers) addEdge(map.cells[a].project === map.cells[b].project ? borders : joints, map.cells[a], map.cells[b]);
  return {
    map, place, looks, tiles, borders, joints,
    outlines: map.projects.map((_, p) => outline(map, map.cells.filter((c) => c.project === p), (c) => c.project === p)),
    folderSpots: map.combs.map((c) => labelSpot(c.cells.map((i) => map.cells[i]))!),
    projectSpots: map.projects.map((_, p) => labelSpot(map.cells.filter((c) => c.project === p))),
    biggest: [...map.combs.keys()].sort((a, b) => map.combs[b].cells.length - map.combs[a].cells.length),
  };
}

export const toScreen = (v: View, w: number, h: number, x: number, y: number): [number, number] => [(x - v.x) * v.k + w / 2, (y - v.y) * v.k + h / 2];

/** World position of a cell right now, on its way or at rest. */
export function whereIs(c: HexCell, morph: Morph | null): [number, number] {
  const [x, y] = cellXY(c);
  const from = morph?.from.get(c.rel);
  return from ? [from[0] + (x - from[0]) * morph!.t, from[1] + (y - from[1]) * morph!.t] : [x, y];
}
export const onScreen = (s: Shot, c: HexCell): [number, number] => toScreen(s.view, s.w, s.h, ...whereIs(c, s.morph));

/** Strokes a world-space path with a line width in screen pixels. */
export function strokeWorld(g: Ctx, s: Shot, path: Path2D, colour: string, width: number): void {
  g.save();
  g.translate(s.w / 2 - s.view.x * s.view.k, s.h / 2 - s.view.y * s.view.k);
  g.scale(s.view.k, s.view.k);
  g.lineCap = 'round';
  g.strokeStyle = colour;
  g.lineWidth = width / s.view.k;
  g.stroke(path);
  g.restore();
}

/** Close enough that every tile carries its name? */
export const isNamed = (s: Shot): boolean => HEX_SIZE * s.view.k >= LABEL_MIN;
export const pickedProject = (sc: Scene, s: Shot): number => (s.picked >= 0 ? sc.map.combs[s.picked]?.project ?? -1 : s.project);
/** Opacity of a cell: what is not picked steps back. */
export function alphaOf(c: HexCell, s: Shot, project: number): number {
  if (s.picked < 0 && s.project < 0) return 1;
  if (c.comb === s.picked || (s.picked < 0 && c.project === s.project)) return 1;
  return 1 - (1 - (c.project === project ? DIM_NEAR : DIM)) * s.focus;
}

/** Size of a cell while the map opens or while it is new, 0..1. */
function sizeOf(c: HexCell, sc: Scene, s: Shot): number {
  if (s.morph && !s.morph.from.has(c.rel)) return s.morph.t;
  if (s.grow === Infinity) return 1;
  const b = sc.place.projects[c.project];
  const [x, y] = cellXY(c);
  const t = Math.max(0, Math.min(1, (s.grow - Math.hypot(x - (b.x0 + b.x1) / 2, y - (b.y0 + b.y1) / 2)) / 60));
  return 1 - (1 - t) ** 3;
}

export function drawTiles(g: Ctx, sc: Scene, s: Shot): void {
  const { map: m, looks } = sc;
  const rs = HEX_SIZE * s.view.k;
  const r = rs * TILE;
  const project = pickedProject(sc, s);
  const shown: Array<[HexCell, number, number, number, number]> = [];
  for (const c of m.cells) {
    if (s.building?.has(c.rel)) continue;
    const [x, y] = onScreen(s, c);
    if (x < -rs || y < -rs * 3 || x > s.w + rs || y > s.h + rs) continue;
    const size = sizeOf(c, sc, s);
    if (size > 0) shown.push([c, x, y, size, alphaOf(c, s, project)]);
  }
  if (rs > 3) {
    for (const [c, x, y, size, a] of shown) {
      const { drip, art } = sc.tiles.get(c)!;
      if (!drip || size < 1) continue;
      g.globalAlpha = a;
      drawDrip(g, drip, art.fill, x, y, r);
    }
  }
  if (s.morph) {
    for (const { cell, at, look } of s.morph.gone) {
      const [x, y] = toScreen(s.view, s.w, s.h, ...at);
      g.globalAlpha = 1 - s.morph.t;
      putTile(g, tileSprite(artOf(cell, look), look.stamp, r * s.dpr, isNamed(s)), x, y, r * (1 - s.morph.t * 0.6));
    }
  }
  for (const [c, x, y, size, a] of shown) {
    const t = sc.tiles.get(c)!;
    g.globalAlpha = 1;
    putTile(g, tileSprite(t.art, looks[c.project].stamp, r * s.dpr, isNamed(s)), x, y, r * size);
    if (a === 1) continue;
    g.globalAlpha = (1 - a) * SHADE; // in the shade, not see-through: the comb behind must not mix with the name
    g.fillStyle = '#1a1004';
    hexTrace(g, x, y, r * size);
    g.fill();
  }
  g.globalAlpha = 1;
  if (s.grow < Infinity) return;

  // A dark border between folders, an outline in its yellow around each project, and a bead of honey where projects meet.
  const rest = s.morph?.settle ?? 1;
  const layers = layersAt(s.view.k, s.home.k);
  g.globalAlpha = rest * layers.borders;
  if (rs >= 2.5 && layers.borders > 0) strokeWorld(g, s, sc.borders, '#1a1004', Math.max(1.5, Math.min(7, rs * 0.2)));
  sc.outlines.forEach((path, p) => {
    g.globalAlpha = rest * (project >= 0 && project !== p ? 1 - 0.58 * s.focus : 1);
    strokeWorld(g, s, path, shade(looks[p].shallow, 0.35), 2 + layers.outline);
  });
  g.globalAlpha = rest * (project >= 0 ? 1 - 0.4 * s.focus : 1);
  strokeWorld(g, s, sc.joints, '#5a2e02', Math.max(5, Math.min(12, rs * 0.34)));
  strokeWorld(g, s, sc.joints, '#ffb52e', Math.max(3, Math.min(8, rs * 0.22)));
  g.globalAlpha = rest;
  if (s.picked >= 0 && m.combs[s.picked]) strokeWorld(g, s, sectionOutline(m, s.picked), '#fff4cf', 3);
  g.globalAlpha = 1;
}

/** Names and plates, on their own layer: nothing is ever drawn over them. */
export function drawText(g: Ctx, sc: Scene, s: Shot, ink?: (c: HexCell) => string): Rect[] {
  if (s.grow < Infinity) return [];
  const rs = HEX_SIZE * s.view.k;
  const project = pickedProject(sc, s);
  const { files } = layersAt(s.view.k, s.home.k);
  if (files > 0) {
    for (const c of sc.map.cells) {
      if (s.building?.has(c.rel)) continue; // the name comes when the cell is done
      const [x, y] = onScreen(s, c);
      if (x < -rs || y < -rs || x > s.w + rs || y > s.h + rs || sizeOf(c, sc, s) < 0.9) continue;
      g.globalAlpha = files * (1 - (1 - alphaOf(c, s, project)) * 0.3); // the tile is darker already; its name stays readable
      drawLabel(g, c, x, y, rs * TILE, ink?.(c));
    }
  }
  const taken = drawNames(g, sc, s);
  g.globalAlpha = 1;
  return taken;
}

/** Zoomed out: a plate per project, and the folder names that still fit next to them. */
function drawNames(g: Ctx, sc: Scene, s: Shot): Rect[] {
  const { map: m, place: pl, looks } = sc;
  const taken: Rect[] = [];
  /** The middle of a group on screen, and whether a screen point is still on the group. */
  const middle = (spot: Spot): [number, number, OnGroup] => {
    const [ax, ay] = onScreen(s, spot.cell);
    const [wx, wy] = cellXY(spot.cell);
    const on: OnGroup = (x, y) => spot.keys.has(pixelToAxial(wx + (x - ax) / s.view.k, wy + (y - ay) / s.view.k).join(','));
    return [ax + spot.dx * s.view.k, ay + spot.dy * s.view.k, on];
  };
  const { plates: over, folders } = layersAt(s.view.k, s.home.k);
  if (over > 0) {
    m.projects.forEach((p, i) => {
      const spot = sc.projectSpots[i];
      if (!p.cells || !spot) return;
      const [x, y, on] = middle(spot);
      g.globalAlpha = over;
      taken.push(drawPlate(g, p.name, looks[i].stamp, looks[i].shallow, x, y, taken, on));
    });
  }
  if (folders <= 0) return taken;
  g.globalAlpha = folders;
  for (const i of sc.biggest) {
    const b = pl.combs[i];
    const room = (b.x1 - b.x0) * s.view.k;
    const [x, y, on] = middle(sc.folderSpots[i]);
    if (room < NAME_MIN_WIDTH || x < 0 || y < 0 || x > s.w || y > s.h) continue;
    drawFolderTag(g, m.combs[i].name || 'vault', x, y, room * 0.95, taken, on);
  }
  return taken;
}

/** The white ring around the selected file. */
export function drawSelected(g: Ctx, sc: Scene, s: Shot): void {
  const i = s.selected != null ? sc.map.byRel.get(s.selected) : undefined;
  if (i == null || s.grow < Infinity) return;
  const [x, y] = onScreen(s, sc.map.cells[i]);
  hexTrace(g, x, y, Math.max(HEX_SIZE * s.view.k * TILE, 7) + 1);
  g.lineJoin = 'round';
  g.lineWidth = 7;
  g.strokeStyle = '#140b00';
  g.stroke();
  g.lineWidth = 3;
  g.strokeStyle = '#ffffff';
  g.stroke();
}

/** Hovered tiles: lifted (0..1; `plain` = only their border, for the heat map), honey sloshing while `calm` > 0. The names stay above them, on the text layer. */
export function drawHover(g: Ctx, sc: Scene, s: Shot, heat: Map<HexCell, number>, section: Path2D | null, calm: number, still: boolean, now: number, plain = false, hover: HexCell | null = null): void {
  if (section && hover) {
    // Far out a folder has no border of its own: the pointer lights its whole project.
    const inner = layersAt(s.view.k, s.home.k).borders;
    g.globalAlpha = inner;
    if (inner > 0) strokeWorld(g, s, section, '#fff4cf', 2);
    g.globalAlpha = 1 - inner;
    if (inner < 1) strokeWorld(g, s, sc.outlines[hover.project], '#fff4cf', 2);
    g.globalAlpha = 1;
  }
  const rs = HEX_SIZE * s.view.k;
  for (const [c, lift] of heat) {
    const [x, y] = onScreen(s, c);
    const r = rs * TILE * (still ? 1 : 1 + lift * (rs > 18 ? 0.1 : 0.5));
    const t = sc.tiles.get(c);
    if (!t) continue;
    if (!plain) putTile(g, tileSprite(t.art, sc.looks[c.project].stamp, r * s.dpr, isNamed(s)), x, y, r);
    if (!plain && !still && rs > 18 && kindOf(c) === 'file' && calm > 0) drawSlosh(g, x, y, r, lift * calm, now, t.art.fill);
    g.globalAlpha = lift;
    hexTrace(g, x, y, r);
    g.lineWidth = 2;
    g.strokeStyle = '#ffffff';
    g.stroke();
    g.globalAlpha = 1;
  }
}
