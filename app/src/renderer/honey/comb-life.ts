// V1.8.2 living background: a short glint sliding over the honey in a comb cell, and now and then a cell that runs over.
// It belongs to the comb behind the map and moves with it. The comb itself stays still.
import { honeyCells, type CombView, type HoneyCell } from './background';
import { random, TAU } from './ink';
import type { Sprites } from './sprites';

type Ctx = CanvasRenderingContext2D;
interface Run { key: string; col: number; row: number; from: number; wide: number; reach: number }

export class CombLife {
  private readonly rand = random(31);
  private glints: Run[] = [];
  private ooze: Run | null = null;
  private nextGlint = 3;
  private nextOoze = 12;

  clear(): void {
    this.glints = [];
    this.ooze = null;
  }

  /** `taken` = a tile lies over this point: such cells are only used when there is no other. */
  draw(sprites: Sprites, v: CombView, t: number, cold: boolean, taken: (x: number, y: number) => boolean, within: (x: number, y: number) => boolean = () => true): void {
    this.glints = this.glints.filter((q) => t - q.from < 4);
    if (this.ooze && t - this.ooze.from >= 24) this.ooze = null;
    const wantGlint = t >= this.nextGlint && !cold;
    const wantOoze = t >= this.nextOoze && !this.ooze;
    if (!this.glints.length && !this.ooze && !wantGlint && !wantOoze) return;
    const cells = honeyCells(v);
    const pick = (): HoneyCell | undefined => {
      const seen = cells.filter((c) => c.x > 0 && c.x < v.w && c.y > 0 && c.y < v.h && within(c.x, c.y) && within(c.x, c.y + c.r * 0.6 + 60)); // a run stays inside
      const clear = seen.filter((c) => !taken(c.x, c.y));
      const list = (clear.length ? clear : seen).filter((c) => !this.glints.some((q) => Math.abs(q.col - c.col) <= 1 && Math.abs(q.row - c.row) <= 1));
      return list[Math.floor(this.rand() * list.length)];
    };
    const run = (c: HoneyCell): Run => ({ key: `${c.col},${c.row}`, col: c.col, row: c.row, from: t, wide: 8 + this.rand() * 2, reach: 40 + this.rand() * 20 });
    if (wantGlint) {
      this.nextGlint = t + 3 + this.rand() * 3;
      const c = this.glints.length < 2 ? pick() : undefined;
      if (c) this.glints.push(run(c));
    }
    if (wantOoze) {
      this.nextOoze = t + 40 + this.rand() * 30;
      const c = pick();
      if (c) this.ooze = run(c);
    }
    const byKey = new Map(cells.map((c) => [`${c.col},${c.row}`, c]));
    for (const q of this.glints) {
      const c = byKey.get(q.key);
      if (!c || cold) continue;
      const p = (t - q.from) / 4;
      const x = c.x + (p - 0.5) * c.r * 0.9;
      const y = c.y + c.r * (0.77 - 1.54 * c.level + 0.14);
      const g: Ctx = sprites.use(x - 24, y - 4, 48, 8);
      g.lineCap = 'round';
      g.strokeStyle = `rgba(255,226,150,${0.3 * Math.sin(p * Math.PI)})`;
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(x - c.r * 0.14, y);
      g.lineTo(x + c.r * 0.14, y);
      g.stroke();
    }
    const o = this.ooze;
    const c = o && byKey.get(o.key);
    if (!o || !c || !within(c.x, c.y + c.r * 0.6 + o.reach)) return;
    const age = t - o.from;
    const long = o.reach * Math.min(1, age / 14);
    const y = c.y + c.r * 0.6;
    const half = o.wide / 2;
    const g: Ctx = sprites.use(c.x - 14, y - 2, 28, 72);
    g.lineCap = 'round';
    g.globalAlpha = 0.55 *(age > 18 ? Math.max(0, 1 - (age - 18) / 6) : 1);
    g.fillStyle = cold ? (age < 14 ? '#4a36c0' : '#2a1c78') : age < 14 ? '#eea628' : '#b26208';
    g.beginPath();
    g.moveTo(c.x - half * 1.8, y);
    g.quadraticCurveTo(c.x - half * 0.6, y + 4, c.x - half * 0.7, y + long - half);
    g.arc(c.x, y + long, half, Math.PI, TAU, true);
    g.quadraticCurveTo(c.x + half * 0.6, y + 4, c.x + half * 1.8, y);
    g.fill();
    g.strokeStyle = cold ? '#cfc6ff' : '#ffe296';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(c.x - half * 0.3, y + 4);
    g.lineTo(c.x - half * 0.3, y + Math.max(5, long - 2));
    g.stroke();
  }
}
