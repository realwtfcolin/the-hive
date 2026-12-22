// The quiet life of the map: single tiles, picked at random all over the screen, slowly light up and fade again. Pale and
// inside the tile, so it cannot be taken for the orange glow of activity, which also spreads around it.
import { HEX_SIZE, type HexCell } from '../panes/honeycomb-layout';
import { hexTrace } from './ink';
import { alphaOf, onScreen, pickedProject, type Scene, type Shot } from './scene';

const LIFE_MS: [number, number] = [2_600, 5_200];
const PEAK = 0.4;

interface Light {
  cell: HexCell;
  t0: number;
  life: number;
  peak: number;
}

export class Twinkles {
  private lights: Light[] = [];
  private next = 0;

  get count(): number {
    return this.lights.length;
  }
  clear(): void {
    this.lights = [];
  }

  /** Lets old lights go and starts a new one now and then: about one tile in fifty is lit. */
  step(sc: Scene, s: Shot, now: number): void {
    this.lights = this.lights.filter((l) => now - l.t0 < l.life);
    if (now < this.next) return;
    const seen = sc.map.cells.filter((c) => {
      const [x, y] = onScreen(s, c);
      return x > 0 && y > 0 && x < s.w && y < s.h;
    });
    const want = Math.min(28, Math.max(3, seen.length / 50));
    this.next = now + ((LIFE_MS[0] + LIFE_MS[1]) / 2 / want) * (0.5 + Math.random());
    const cell = seen[Math.floor(Math.random() * seen.length)];
    if (!cell || this.lights.some((l) => l.cell === cell)) return;
    this.lights.push({ cell, t0: now, life: LIFE_MS[0] + Math.random() * (LIFE_MS[1] - LIFE_MS[0]), peak: PEAK * (0.6 + Math.random() * 0.4) });
  }

  draw(g: CanvasRenderingContext2D, sc: Scene, s: Shot, now: number): void {
    const r = HEX_SIZE * s.view.k * 0.9;
    const project = pickedProject(sc, s);
    g.fillStyle = '#fffbe6';
    for (const l of this.lights) {
      const [x, y] = onScreen(s, l.cell);
      g.globalAlpha = Math.sin((Math.PI * (now - l.t0)) / l.life) ** 2 * l.peak * alphaOf(l.cell, s, project);
      hexTrace(g, x, y, r, 0.1);
      g.fill();
    }
    g.globalAlpha = 1;
  }
}
