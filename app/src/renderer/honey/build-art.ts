// A cell being built: the pale outline on the dark comb, the wax rim drawn edge by edge, then the honey rising in it.
import { HEX_SIZE, type HexCell } from '../panes/honeycomb-layout';
import type { Builds } from './build';
import { FILE_TOP, heatColour, heatOf, type Heat } from './heat';
import { hexTrace } from './ink';
import { isNamed, onScreen, TILE, type Scene, type Shot } from './scene';
import { putTile, tileSprite } from './tile-art';

const WAX = '#f3d27a';

export function drawSites(g: CanvasRenderingContext2D, sc: Scene, s: Shot, builds: Builds, now: number, warm: Heat | null): void {
  const r = HEX_SIZE * s.view.k * TILE;
  for (const rel of builds.rels) {
    const i = sc.map.byRel.get(rel);
    const p = builds.progress(rel, now);
    if (i == null || !p) continue;
    const c: HexCell = sc.map.cells[i];
    const [x, y] = onScreen(s, c);
    g.save();
    g.lineWidth = 2;
    g.lineCap = g.lineJoin = 'round';
    hexTrace(g, x, y, r);
    g.fillStyle = '#1a1004';
    g.fill();
    g.globalAlpha = 0.45;
    g.strokeStyle = WAX;
    g.stroke();
    g.globalAlpha = 1;
    // the rim, clockwise from the top corner
    const corner = (n: number): [number, number] => [x + Math.cos(((n * 60 - 90) * Math.PI) / 180) * r, y + Math.sin(((n * 60 - 90) * Math.PI) / 180) * r];
    if (p.walls > 0) {
      g.beginPath();
      g.moveTo(...corner(0));
      for (let n = 0; n < Math.ceil(p.walls); n++) {
        const [ax, ay] = corner(n);
        const [bx, by] = corner(n + 1);
        const part = Math.min(1, p.walls - n);
        g.lineTo(ax + (bx - ax) * part, ay + (by - ay) * part);
      }
      g.stroke();
    }
    if (p.honey > 0) {
      if (warm) {
        hexTrace(g, x, y, r * p.honey);
        g.fillStyle = heatColour(heatOf(warm.cells.get(c) ?? 0, FILE_TOP));
        g.fill();
      } else putTile(g, tileSprite(sc.tiles.get(c)!.art, sc.looks[c.project].stamp, r * s.dpr, isNamed(s)), x, y, r * p.honey);
    }
    g.restore();
  }
}
