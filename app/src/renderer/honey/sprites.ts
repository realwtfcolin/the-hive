// Small canvases for the few things that move on the honey layer: the screen is only repainted where they are, never
// as a whole. Each is placed with a transform and drawn in screen coordinates.
type Ctx = CanvasRenderingContext2D;

export class Sprites {
  readonly el = document.createElement('div');
  dpr = 1;
  private pool: Array<{ c: HTMLCanvasElement; size: string; used: boolean }> = [];

  /** Throws the canvases away: their sizes change with the zoom. */
  reset(): void {
    this.el.replaceChildren();
    this.pool = [];
  }

  /** Start of a picture: all are free again. */
  begin(): void {
    for (const s of this.pool) s.used = false;
  }

  /** A clean w x h canvas at (x, y). */
  use(x: number, y: number, w: number, h: number): Ctx {
    const [px, py, d] = [Math.floor(x), Math.floor(y), this.dpr];
    const size = `${w}x${h}@${d}`;
    let s = this.pool.find((q) => !q.used && q.size === size);
    if (!s) {
      const c = document.createElement('canvas');
      c.width = Math.round(w * d);
      c.height = Math.round(h * d);
      c.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px;will-change:transform`;
      this.el.append(c);
      this.pool.push((s = { c, size, used: false }));
    }
    s.used = true;
    s.c.style.display = '';
    s.c.style.transform = `translate(${px}px,${py}px)`;
    const g = s.c.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, s.c.width, s.c.height);
    g.setTransform(d, 0, 0, d, -px * d, -py * d);
    return g;
  }

  /** End of a picture: the ones not used are hidden. */
  end(): void {
    for (const s of this.pool) if (!s.used) s.c.style.display = 'none';
  }
}
