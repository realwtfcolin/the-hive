// V1.9.0: the shell is drawn once per zoom level and window size into one stored picture; panning only moves it. While
// zooming or growing the stored picture is stretched, and drawn sharp again when the movement ends.
import { drawShell } from './hive-art';
import { hiveBox, inCavity, type Hive } from './hive-shape';
import type { View } from './scene';

const SETTLE_MS = 160;
const MARGIN = 0.25;

interface Stored { k: number; hive: Hive; cold: boolean; dpr: number; x0: number; y0: number; x1: number; y1: number; w: number; h: number }

export class HiveShell {
  private readonly img = document.createElement('canvas');
  private stored: Stored | null = null;
  private lastK = 0;
  private movedAt = 0;
  private timer = 0;

  /** `again` asks for one more picture, to draw it sharp. */
  constructor(private readonly again: () => void) {}

  destroy(): void {
    clearTimeout(this.timer);
  }

  draw(g: CanvasRenderingContext2D, hive: Hive, view: View, w: number, h: number, dpr: number, cold: boolean, growing: boolean): void {
    const [hw, hh] = [w / 2 / view.k, h / 2 / view.k];
    const inner = { ...hive, a: hive.a - 0.02 * hive.b, b: hive.b * 0.98 };
    const zooming = this.lastK !== 0 && Math.abs(view.k - this.lastK) > this.lastK * 1e-4;
    this.lastK = view.k;
    const now = performance.now();
    if (zooming || growing) this.movedAt = now;
    // only the cavity is in view
    if ([-1, 1].every((i) => [-1, 1].every((j) => inCavity(inner, view.x + i * hw, view.y + j * hh)))) return;

    const box = hiveBox(hive);
    const seen = { x0: view.x - hw, x1: view.x + hw, y0: Math.max(box.y0, view.y - hh), y1: Math.min(box.y1, view.y + hh) };
    if (seen.y1 <= seen.y0) return;
    let s = this.stored;
    const moving = now - this.movedAt < SETTLE_MS;
    const stale = !s || s.cold !== cold || s.dpr !== dpr || s.w !== w || s.h !== h
      || (!moving && (Math.abs(s.k - view.k) > s.k * 1e-4 || s.hive.a !== hive.a || s.hive.b !== hive.b || s.hive.cx !== hive.cx || s.hive.cy !== hive.cy))
      || (!zooming && !growing && Math.abs(s.k - view.k) <= s.k * 1e-4 && (seen.x0 < s.x0 || seen.x1 > s.x1 || seen.y0 < s.y0 || seen.y1 > s.y1));
    if (stale) {
      const x0 = view.x - hw * (1 + 2 * MARGIN);
      const x1 = view.x + hw * (1 + 2 * MARGIN);
      const y0 = Math.max(box.y0, view.y - hh * (1 + 2 * MARGIN));
      const y1 = Math.min(box.y1, view.y + hh * (1 + 2 * MARGIN));
      this.stored = s = { k: view.k, hive, cold, dpr, x0, y0, x1, y1, w, h };
      const k = view.k * dpr;
      this.img.width = Math.max(1, Math.ceil((x1 - x0) * k));
      this.img.height = Math.max(1, Math.ceil((y1 - y0) * k));
      const c = this.img.getContext('2d')!;
      c.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
      drawShell(c, hive, view.k, cold, x0, x1);
    }
    const [sx, sy] = [hive.a / s!.hive.a, hive.b / s!.hive.b];
    const x = (hive.cx + (s!.x0 - s!.hive.cx) * sx - view.x) * view.k + w / 2;
    const y = (hive.cy + (s!.y0 - s!.hive.cy) * sy - view.y) * view.k + h / 2;
    g.drawImage(this.img, x, y, (s!.x1 - s!.x0) * sx * view.k, (s!.y1 - s!.y0) * sy * view.k);
    if (moving && !growing) {
      clearTimeout(this.timer);
      this.timer = window.setTimeout(this.again, SETTLE_MS);
    }
  }
}
