// V1.8.2 living honey on its own layer, between the comb behind the map and the tiles: the map is never redrawn for it.
// Only a band along the top is repainted (about 8 times a second); drops, glints and ooze are small canvases of their
// own, at most 24 pictures a second. Nothing runs while the window is hidden or minimised or another view lies over the
// map, and it stands still under reduce motion and with Animations off.
import type { CombView } from './background';
import { CombLife } from './comb-life';
import { Drops, layDrips } from './honey-cycle';
import { drawDrops, drawTop, LIP_W, lipRect, makeLip, type Lip, type Spot } from './honey-top';
import { Sprites } from './sprites';

export type HoneyMode = 'full' | 'light' | 'still';
export const honeyMode = (animations: string | undefined, reduced: boolean): HoneyMode =>
  reduced || animations === 'off' ? 'still' : animations === 'light' ? 'light' : 'full';

const FRAME_MS = 1000 / 24; // under the cap of 30, to spare the processor
const SLOW_MS = 125; // the lip and the comb move by a few pixels a second

export class HoneyLayer {
  readonly el = document.createElement('div');
  private readonly band = document.createElement('canvas');
  private readonly comb_ = new Sprites();
  private readonly falls = new Sprites();
  private readonly life = new CombLife();
  private lip: Lip | null = null;
  private drops: Drops | null = null;
  private comb: CombView = { w: 0, h: 0, dx: 0, dy: 0, zoom: 1 };
  private cold = false;
  private dpr = 1;
  private spot: (Spot & { ratio: number }) | null = null; // the hive's ceiling on screen
  private within: (x: number, y: number) => boolean = () => true;
  private t = 0; // seconds of honey that has run; it does not move on while stopped
  private last = 0;
  private slowAt = 0;
  private timer = 0;
  private raf = 0;
  private readonly watch = new MutationObserver(() => this.refresh());
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly reduced: () => boolean, private readonly taken: (x: number, y: number) => boolean) {
    this.el.className = 'honeycomb-under honey-live';
    this.el.setAttribute('aria-hidden', 'true');
    this.band.style.cssText = 'position:absolute;left:0;top:0';
    this.el.append(this.comb_.el, this.band, this.falls.el);
    this.watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-animations', 'data-reduce-motion'] });
    this.motion.addEventListener('change', this.refresh);
    document.addEventListener('visibilitychange', this.refresh);
  }

  /** Puts the layer in front of `before`, and watches for another view being laid over the map. */
  attach(before: HTMLElement): void {
    before.before(this.el);
    const stage = before.closest('section');
    if (stage) this.watch.observe(stage, { attributes: true, attributeFilter: ['inert'] });
  }

  destroy(): void {
    this.stop();
    this.watch.disconnect();
    this.motion.removeEventListener('change', this.refresh);
    document.removeEventListener('visibilitychange', this.refresh);
    this.el.remove();
  }

  resize(w: number, h: number, dpr: number): void {
    this.dpr = this.comb_.dpr = this.falls.dpr = dpr;
    this.comb = { ...this.comb, w, h };
    this.drops ??= new Drops(layDrips(LIP_W).filter((d) => d.x > 50 && d.x < LIP_W - 70), 800);
    this.drops.to(this.t);
    this.refresh();
  }

  /** The map was repainted: where the comb lies now, and whether the heat map is on. */
  setView(dx: number, dy: number, zoom: number, cold: boolean, spot: Spot & { ratio: number }, within: (x: number, y: number) => boolean): void {
    const recolour = cold !== this.cold;
    const old = this.spot;
    const moved = !old || old.x !== spot.x || old.y !== spot.y || old.unit !== spot.unit || old.ratio !== spot.ratio;
    if (old && old.unit !== spot.unit) this.falls.reset();
    this.spot = spot;
    this.within = within;
    if (!this.lip || Math.abs(this.lip.ratio - spot.ratio) > 0.005) this.lip = makeLip(LIP_W, spot.ratio);
    if (this.drops) this.drops.height = 1.9 * spot.ratio * 500; // from the ceiling to the floor
    this.comb = { ...this.comb, dx, dy, zoom };
    this.cold = cold;
    if (recolour) this.refresh();
    else if (moved && this.shown) {
      this.lipPicture(); // it moves with the hive, at once
      this.falls.begin();
      this.falls.end();
      this.slowAt = 0;
      if (!this.raf) this.raf = requestAnimationFrame(this.frame);
    } else this.slowAt = 0; // the glints and the ooze move with the comb at the next picture
  }

  private get mode(): HoneyMode {
    return honeyMode(document.documentElement.dataset.animations, this.reduced());
  }
  private get shown(): boolean {
    return document.visibilityState === 'visible' && !this.el.closest('[inert]');
  }

  private stop(): void {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.raf);
    this.timer = this.raf = 0;
  }

  private refresh = (): void => {
    this.stop();
    this.last = this.slowAt = 0;
    this.el.dataset.mode = this.shown ? this.mode : 'stopped';
    if (this.shown) this.raf = requestAnimationFrame(this.frame);
  };

  /** Zoomed in until the lip is over 120 px thick: it stands still and nothing drips. */
  private get lipMode(): HoneyMode {
    return this.spot && this.spot.unit * 40 > 120 ? 'still' : this.mode;
  }

  /** Draws the part of the lip that is on screen, if the ceiling is in view. */
  private lipPicture(): void {
    const { spot, lip, drops, dpr } = this;
    const g = this.band.getContext('2d');
    if (!g || !spot || !lip || !drops) return;
    const r = lipRect(lip);
    const x0 = Math.floor(Math.max(0, spot.x + r.x0 * spot.unit));
    const x1 = Math.ceil(Math.min(this.comb.w, spot.x + r.x1 * spot.unit));
    const y0 = Math.floor(Math.max(0, spot.y + r.y0 * spot.unit));
    const y1 = Math.ceil(Math.min(this.comb.h, spot.y + r.y1 * spot.unit));
    const seen = x1 > x0 && y1 > y0;
    this.band.style.display = seen ? '' : 'none';
    if (!seen) return;
    const [pw, ph] = [Math.round((x1 - x0) * dpr), Math.round((y1 - y0) * dpr)];
    if (this.band.width !== pw || this.band.height !== ph) {
      [this.band.width, this.band.height] = [pw, ph];
      this.band.style.width = `${x1 - x0}px`;
      this.band.style.height = `${y1 - y0}px`;
    }
    this.band.style.transform = `translate(${x0}px,${y0}px)`;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, pw, ph);
    const u = spot.unit * dpr;
    g.setTransform(u, 0, 0, u, (spot.x - x0) * dpr - (LIP_W / 2) * u, (spot.y - y0) * dpr);
    drawTop(g, lip, drops, this.cold, this.lipMode === 'still');
  }

  private frame = (now: number): void => {
    this.raf = 0;
    clearTimeout(this.timer);
    this.timer = 0;
    if (!this.drops || !this.lip || !this.spot || !this.shown) return;
    const mode = this.mode;
    if (this.last && mode !== 'still') this.t += Math.min(0.2, (now - this.last) / 1000);
    this.last = now;
    this.drops.to(this.t);
    if (now - this.slowAt >= SLOW_MS - 8) {
      this.slowAt = now;
      this.lipPicture();
      this.comb_.begin();
      if (mode === 'full') this.life.draw(this.comb_, this.comb, this.t, this.cold, this.taken, this.within);
      else this.life.clear();
      this.comb_.end();
    }
    this.falls.begin();
    const lipSeen = this.band.style.display !== 'none' && this.lipMode !== 'still';
    if (lipSeen) drawDrops(this.falls, this.lip, this.drops, this.spot, this.cold);
    this.falls.end();
    this.el.dataset.t = this.t.toFixed(2);
    this.el.dataset.drops = String(this.drops.air.length);
    if (mode === 'still') return;
    // fast only while something falls or lets go; a swelling drop is as slow as the lip
    const fast = lipSeen && (this.drops.air.length > 0 || this.drops.sites.some((s) => s.phase === 'stretch' || s.phase === 'break'));
    this.timer = window.setTimeout(() => ((this.timer = 0), (this.raf = requestAnimationFrame(this.frame))), (fast ? FRAME_MS : SLOW_MS) - 8);
  };
}
