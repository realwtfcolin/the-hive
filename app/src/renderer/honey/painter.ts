// Runs the map's animation. Three layers are kept in off-screen canvases and repainted only when they change: the hive behind
// the map, the tiles, and the names. What moves is drawn between them: a falling drop, the borders of changed files, single
// tiles that light up and fade, the hovered tile and the bees. Nothing runs while the map is still, and nothing runs while the window is hidden.
import type { AgentWork, ChangeItem } from '../app/types';
import { cellXY, type Box, type HexCell } from '../panes/honeycomb-layout';
import { Activity } from './activity';
import { drawBackground } from './background';
import { drawBees, drawQueen, Drifters } from './bee-art';
import { BeeCatcher, type HeldBee } from './bee-catch';
import { beeSounds } from '../sound/bee-sounds';
import { play } from '../sound/sound';
import { Builds } from './build';
import { drawSites } from './build-art';
import { drawMarks } from './cell-marks';
import { CloseUp } from './close-up';
import { drawCurtain, drawDrop } from './drips';
import { inkFor, spreadHeat, toThermal, type Heat } from './heat';
import { clampView, fitView, zoomRange } from './limits';
import { Queen, QUEEN_ID } from './queen';
import { drawRings } from './rings';
import { drawHover, drawSelected, drawText, drawTiles, sectionOutline, whereIs, type Morph, type Scene, type Shot, type View } from './scene';
import { Follower } from './snap';
import { Swarm } from './swarm';
import { Twinkles } from './twinkle';

const ZOOM_MS = 700;
const DROP_EVERY_MS = 12_000;
const DROP_MS = 3_600;
const QUIET_MS = 100; // time between two pictures while only the soft lights move
const SETTLE_MS = 2_600; // the slosh under a resting pointer fades out over this time
const GROW_MS = 800;
const MORPH_MS = 900;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Reduced motion, from Windows or from the app's own Settings switch. */
export const reducedMotion = (): boolean =>
  document.documentElement.dataset.reduceMotion === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The bees at work, without the queen. */
export type Bees = ReturnType<Swarm['count']> & { list: ReturnType<Swarm['working']> };

export class Painter {
  view: View = { x: 0, y: 0, k: 1 };
  home: View = { x: 0, y: 0, k: 1 };
  w = 0;
  h = 0;
  picked = -1;
  project = -1;
  selected: string | null = null;

  private scene: Scene | null = null;
  private back = document.createElement('canvas');
  private tiles = document.createElement('canvas');
  private text = document.createElement('canvas');
  private readonly activity = new Activity();
  private morph: (Morph & { t0: number; many: boolean }) | null = null;
  private readonly twinkles = new Twinkles();
  private readonly swarm = new Swarm();
  private readonly queen = new Queen();
  private readonly builds = new Builds();
  private built = ''; // the cells being built, as last painted
  private readonly follower = new Follower();
  private following = false;
  private readonly closeUp = new CloseUp();
  private fresh = { rels: [] as string[], until: 0 }; // new cells with reduced motion: there at once
  private readonly sounds = beeSounds();
  private readonly catcher = new BeeCatcher((b) => this.onHeld(b));
  private readonly drifters = new Drifters();
  private beesAt = 0; // last time the bees moved
  private told = '';
  private quiet = 0; // timer for the next quiet picture
  private drops = 0;
  private dpr = 1;
  private dirty = true;
  private raf = 0;
  private last = 0;
  private tween: { from: View; to: View; t0: number; soft: boolean } | null = null;
  private focus = 0;
  private shown = { picked: -1, project: -1 }; // what the dimming is about; kept while it fades out
  private heat = new Map<HexCell, number>();
  private hover: HexCell | null = null;
  private hoverAt = 0;
  private section: Path2D | null = null;
  private dropAt = 0;
  private growAt = -1; // -1 = not started, 0 = done
  private readonly timer: number;
  private counts: ReadonlyArray<readonly [string, number]> | null = null; // the heat map is on
  private warm: Heat | null = null;
  private readonly spare = document.createElement('canvas');
  private limit = 0;

  constructor(
    private readonly el: HTMLCanvasElement,
    private readonly onBees: (n: Bees) => void = () => undefined,
    private readonly onLimit: (limit: number) => void = () => undefined, // -1 = as far out as it goes, 1 = as far in
    private readonly onHeld: (bee: HeldBee | null) => void = () => undefined,
    private readonly onFollow: (to: View) => void = () => undefined, // snap to action moves the map
  ) {
    this.timer = window.setInterval(() => {
      if (!this.scene || !this.awake() || reducedMotion()) return;
      this.dropAt = performance.now();
      this.drops++;
      this.wake();
    }, DROP_EVERY_MS);
    window.addEventListener('blur', this.rest);
    window.addEventListener('focus', this.rest);
    document.addEventListener('visibilitychange', this.rest);
  }

  destroy(): void {
    clearInterval(this.timer);
    clearTimeout(this.quiet);
    cancelAnimationFrame(this.raf);
    window.removeEventListener('blur', this.rest);
    window.removeEventListener('focus', this.rest);
    document.removeEventListener('visibilitychange', this.rest);
  }

  private awake = (): boolean => document.visibilityState === 'visible' && document.hasFocus();
  private rest = (): void => {
    if (!this.awake()) {
      this.dropAt = 0;
      this.twinkles.clear();
      this.drifters.clear();
    }
    this.wake();
  };

  /** A file was written, added, renamed or deleted: show it. */
  noteChange(item: ChangeItem): void {
    this.swarm.noteChange(item, Date.now());
    if (this.canBuild()) this.builds.note(item, performance.now());
    if (this.activity.note(item, performance.now())) this.wake();
  }

  /** Hidden: a new cell is simply there. With reduced motion too, but it is still noted for the close-up. */
  private canBuild(): boolean {
    return document.visibilityState === 'visible';
  }

  /** Cells of these paths that are new on the map. */
  private appeared(rels: string[]): void {
    const { map } = this.scene!;
    this.builds.appeared(rels.flatMap((rel) => {
      const i = map.byRel.get(rel);
      if (i == null) return [];
      const c = map.cells[i];
      const [x, y] = cellXY(c);
      return [{ rel, folder: c.kind !== 'file', x, y }];
    }), performance.now());
  }

  /** For the ui-smoke: build an existing cell as if its file were new. Nothing is written. */
  demoBuild(rel: string): void {
    if (!this.scene || !this.canBuild()) return;
    this.builds.note({ kind: 'created', path: rel, source: 'live' }, performance.now());
    this.appeared([rel]);
    this.repaint();
  }

  /** Changes per file for the heat map, or null for the normal map. */
  setHeat(counts: ReadonlyArray<readonly [string, number]> | null): void {
    this.counts = counts;
    this.warm = counts && this.scene ? spreadHeat(this.scene.map, counts) : null;
    this.repaint();
  }

  /** Where the view is going, or where it is. */
  get aim(): View {
    return this.tween?.to ?? this.view;
  }
  /** The whole structure, with a little room above it for the buttons at the top of the map. */
  get bounds(): Box | null {
    const b = this.scene?.place.bounds;
    return b ? { ...b, y0: b.y0 - (b.y1 - b.y0) * 0.05 } : null;
  }
  /** Works out the view that shows everything. */
  fit(): View {
    if (this.bounds && this.w) this.home = fitView(this.bounds, this.w, this.h);
    return this.home;
  }
  private inside(v: View): View {
    return this.bounds ? clampView(v, this.bounds, this.w, this.h) : v;
  }

  /** Which Claude Code agents are working, and on what. */
  setAgents(list: AgentWork[]): void {
    this.swarm.setAgents(list, Date.now());
    this.wake();
  }

  /** Where the pointer is on the map, to catch a bee with. */
  point(p: { x: number; y: number } | null): void {
    this.catcher.point(p, Date.now());
    this.wake();
  }
  /** Keyboard: hold a bee. */
  holdBee(id: string | null): void {
    this.catcher.focus(id);
    this.wake();
  }

  /** Snap to action: keep every place that is being worked on in view. */
  setFollow(on: boolean): void {
    this.following = on;
    this.follower.reset();
    this.closeUp.cancel();
    this.wake();
  }
  get follows(): boolean {
    return this.following;
  }
  private follow(now: number): void {
    if (!this.following || !this.scene || !this.bounds || this.growAt !== 0) return;
    const { map } = this.scene;
    const rels = now < this.fresh.until ? this.fresh.rels : this.builds.rels;
    const built = rels.flatMap((rel) => map.cells[map.byRel.get(rel) ?? -1] ?? []);
    const others = (): HexCell[] => [...this.swarm.places(map, Date.now()), ...this.activity.spots(map, now).map((s) => s.cell).filter((c) => !this.closeUp.seen(c.rel, now))];
    let to = this.closeUp.step(now, { built, others, view: this.view, bounds: this.bounds, w: this.w, h: this.h });
    if (to) this.follower.reset(); // after the close-up, or for it: the next look starts over
    else if (!this.closeUp.active) to = this.follower.next(others(), this.bounds, this.w, this.h, now);
    if (!to) return;
    this.onFollow(to);
    this.zoomTo(to, true);
  }

  /** What the map is doing, for the ui-smoke. */
  state(): { building: number; queen:{ sx: number; sy: number; watching: boolean }; following: boolean; glowing: string[]; ringing: boolean; moving: boolean; twinkling: number; bees: Array<{ id: string; x: number; y: number; busy: boolean; landed: boolean; leaving: boolean; sx: number; sy: number }> } {
    const now = performance.now();
    return {
      building: this.builds.count,
      queen: { sx: (this.queen.x - this.view.x) * this.view.k + this.w / 2, sy: (this.queen.y - this.view.y) * this.view.k + this.h / 2, watching: this.queen.watching },
      following: this.following,
      glowing: this.scene ? this.activity.spots(this.scene.map, now).map((p) => (p.gone ? `deleted in ${p.cell.rel}` : p.cell.rel)) : [],
      ringing: this.activity.active && !reducedMotion(),
      moving: !!this.morph,
      twinkling: this.twinkles.count,
      bees: [...this.swarm.bees.values()].map(({ id, x, y, busy, landed, leaving }) => ({ id, x, y, busy, landed, leaving, sx: (x - this.view.x) * this.view.k + this.w / 2, sy: (y - this.view.y) * this.view.k + this.h / 2 })),
    };
  }

  setScene(s: Scene): void {
    const old = this.scene;
    if (old && this.growAt === 0 && !reducedMotion()) {
      // Every tile travels from where it is now to its new place; new ones grow in, removed ones fade out.
      const from = new Map(old.map.cells.map((c) => [c.rel, whereIs(c, this.morph)] as const));
      const gone = old.map.cells.filter((c) => !s.map.byRel.has(c.rel)).map((cell) => ({ cell, at: from.get(cell.rel)!, look: old.looks[cell.project] }));
      const moved = s.map.cells.filter((c) => {
        const [a, b] = [from.get(c.rel), whereIs(c, null)];
        return !!a && Math.hypot(a[0] - b[0], a[1] - b[1]) > 1;
      }).length;
      this.morph = { from, gone, t: 0, settle: 0, t0: performance.now(), many: moved > s.map.cells.length * 0.1 };
    } else this.morph = null;
    this.scene = s;
    if (old && this.canBuild()) this.appeared(s.map.cells.filter((c) => !old.map.byRel.has(c.rel)).map((c) => c.rel));
    this.warm = this.counts ? spreadHeat(s.map, this.counts) : null;
    this.heat.clear();
    this.twinkles.clear();
    this.hover = null;
    this.section = null;
    if (this.growAt < 0) this.growAt = reducedMotion() ? 0 : performance.now();
    this.repaint();
  }

  resize(w: number, h: number): void {
    this.dpr = window.devicePixelRatio || 1;
    this.w = w;
    this.h = h;
    for (const c of [this.el, this.back, this.tiles, this.text]) {
      c.width = Math.round(w * this.dpr);
      c.height = Math.round(h * this.dpr);
    }
    this.repaint();
  }

  setHover(cell: HexCell | null, sectionChanged: boolean): void {
    this.hover = cell;
    this.hoverAt = performance.now();
    if (sectionChanged) this.section = cell && this.scene ? sectionOutline(this.scene.map, cell.comb) : null;
    this.wake();
  }

  /** Jump to a view (pan, wheel, refit) and stop any running zoom. */
  show(v: View): void {
    this.tween = null;
    this.view = this.inside(v);
    this.repaint();
  }

  /** `soft` = start fast and settle slowly, for moves nobody asked for just now. */
  zoomTo(target: View, soft = false): void {
    const to = this.inside(target);
    if (reducedMotion()) return this.show(to);
    this.tween = { from: { ...this.view }, to, t0: performance.now(), soft };
    this.repaint();
  }

  repaint(): void {
    this.dirty = true;
    this.wake();
  }

  private wake(): void {
    clearTimeout(this.quiet);
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  }

  private begin(c: HTMLCanvasElement): CanvasRenderingContext2D {
    const g = c.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    return g;
  }

  private stepView(now: number): void {
    if (!this.tween) return;
    const { from, to, t0, soft } = this.tween;
    const t = clamp01((now - t0) / ZOOM_MS);
    const e = soft ? 1 - (1 - t) ** 4 : t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    const k = Math.exp(Math.log(from.k) + (Math.log(to.k) - Math.log(from.k)) * e);
    // Pan in step with the zoom, so the target moves in a straight line on screen.
    const p = Math.abs(to.k - from.k) < from.k * 0.01 ? e : (1 / k - 1 / from.k) / (1 / to.k - 1 / from.k);
    this.view = { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p, k };
    this.dirty = true;
    if (t === 1) {
      this.view = to;
      this.tween = null;
    }
  }

  private frame = (now: number): void => {
    this.raf = 0;
    const g = this.el.getContext('2d');
    if (!g || !this.scene || !this.w || !this.h) return;
    const still = reducedMotion();
    const dropping = !!this.dropAt && !still && now - this.dropAt < DROP_MS;
    const ringing = this.activity.active && !still;
    if ((dropping || ringing || this.builds.count || this.queen.gliding || this.swarm.pace() === 30) && !this.dirty && !this.heat.size && !this.hover && now - this.last < 30) return this.wake(); // drop, borders or bees alone: 30 fps
    const dt = Math.min(50, now - this.last);
    this.last = now;
    if (!dropping) this.dropAt = 0;
    this.follow(now);
    this.stepView(now);

    const focused = this.picked >= 0 || this.project >= 0;
    if (focused) this.shown = { picked: this.picked, project: this.project };
    const goal = focused ? 1 : 0;
    if (this.focus !== goal) {
      this.focus += (goal - this.focus) * (still ? 1 : Math.min(1, dt / 120));
      if (Math.abs(goal - this.focus) < 0.01) this.focus = goal;
      this.dirty = true;
    }
    if (!focused && this.focus === 0) this.shown = { picked: -1, project: -1 };

    let grow = Infinity;
    if (this.growAt > 0) {
      const t = (now - this.growAt) / GROW_MS;
      if (t < 1 && !still) grow = Math.max(0, t) * 420;
      else this.growAt = 0;
      this.dirty = true;
    }

    if (this.morph) {
      const t = clamp01((now - this.morph.t0) / MORPH_MS);
      this.morph.t = 1 - (1 - t) ** 3;
      this.morph.settle = this.morph.many ? t ** 2 : 1;
      if (t === 1) this.morph = null;
      this.dirty = true;
    }

    if (this.hover && !this.heat.has(this.hover)) this.heat.set(this.hover, 0);
    let lifting = false;
    for (const [c, v] of this.heat) {
      const to = c === this.hover ? 1 : 0;
      let n = still ? to : v + (to - v) * Math.min(1, dt / 70);
      if (Math.abs(to - n) < 0.01) n = to;
      if (n !== to) lifting = true;
      if (n) this.heat.set(c, n);
      else this.heat.delete(c);
    }
    const calm = clamp01(1 - (now - this.hoverAt) / SETTLE_MS);

    if (still && this.builds.count) {
      this.fresh = { rels: this.builds.rels, until: now + 3_000 };
      this.builds.clear();
    }
    const building = this.builds.rels.join('\n');
    if (building !== this.built) [this.built, this.dirty] = [building, true];

    const shot: Shot = {
      building: new Set(this.builds.rels),
      view: this.view, w: this.w, h: this.h, dpr: this.dpr, home: this.home, ...this.shown, focus: this.focus, selected: this.selected, grow, morph: this.morph,
    };
    if (this.dirty) {
      this.dirty = false;
      const { view: v, home, w, h } = this;
      const back = this.begin(this.back);
      drawBackground(back, w, h, (v.x - home.x) * home.k, (v.y - home.y) * home.k, v.k / home.k);
      drawCurtain(back, w, this.dpr);
      const [tiles, text] = [this.begin(this.tiles), this.begin(this.text)];
      drawTiles(tiles, this.scene, shot);
      drawText(text, this.scene, shot, this.warm ? inkFor(this.scene, this.warm) : undefined);
      if (this.warm) toThermal(back, tiles, text, this.spare, this.scene, shot, this.warm);
    }
    const twinkling = !still && grow === Infinity && this.awake() && !this.warm; // a tile that lights up would look like heat
    if (twinkling) this.twinkles.step(this.scene, shot, now);
    else this.twinkles.clear();
    const layer = (img: HTMLCanvasElement): void => g.drawImage(img, 0, 0, this.w, this.h);
    if (twinkling || (this.warm && this.awake() && !still)) this.drifters.step(now, this.w, this.h);
    const { map } = this.scene;
    const [clock, pass] = [Date.now(), Math.min(120, now - this.beesAt)];
    this.catcher.step(this.swarm, this.view, this.w, this.h, clock, this.queen);
    if (grow === Infinity) {
      this.swarm.step(map, this.view, this.w, this.h, clock, pass, still);
      const job = this.builds.step(now, this.queen, this.view.k);
      this.queen.step(map, this.swarm.area(map, clock), this.view, this.w, this.h, clock, pass, still, this.swarm.held === QUEEN_ID, job);
    }
    this.beesAt = now;
    this.begin(this.el);
    layer(this.back);
    if (dropping && !this.warm) drawDrop(g, this.h, (now - this.dropAt) / DROP_MS, this.drops);
    this.drifters.draw(g, this.w, this.dpr, now);
    layer(this.tiles);
    this.twinkles.draw(g, this.scene, shot, now);
    drawSites(g, this.scene, shot, this.builds, now, this.warm);
    if (this.activity.active) drawRings(g, this.scene, shot, this.activity.spots(this.scene.map, now).filter((p) => p.gone || !shot.building!.has(p.cell.rel)), now, still);
    const marks = grow === Infinity ? this.swarm.marks(map, clock) : [];
    drawMarks(g, shot, marks, now, still);
    if (document.visibilityState === 'visible') for (const s of this.sounds(now, { building: this.builds.count > 0 || now < this.fresh.until, marks })) play(s);
    drawSelected(g, this.scene, shot);
    drawHover(g, this.scene, shot, new Map([...this.heat].filter(([c]) => !shot.building!.has(c.rel))),this.section, calm, still, now, !!this.warm, this.hover);
    drawBees(g, this.swarm, this.view, this.w, this.h, this.dpr, now, still);
    drawQueen(g, this.queen, this.view, this.w, this.h, this.dpr, now, still);
    layer(this.text);
    this.el.dataset.scale = this.view.k.toFixed(5);

    const [lo, hi] = this.bounds ? zoomRange(this.bounds, this.w, this.h) : [0, Infinity];
    const limit = this.view.k <= lo * 1.001 ? -1 : this.view.k >= hi * 0.999 ? 1 : 0;
    if (limit !== this.limit) this.onLimit((this.limit = limit));

    const list = this.swarm.working();
    const text = JSON.stringify(list);
    if (this.told !== text) {
      this.told = text;
      this.onBees({ ...this.swarm.count(), list });
    }
    const pace = still ? 0 : this.swarm.pace();
    if (pace === 30 || this.builds.count || (this.queen.gliding && this.awake()) || this.tween || this.focus !== goal || this.growAt > 0 || this.morph || lifting || dropping || ringing || (this.hover && calm > 0 && !still)) this.wake();
    else if (this.swarm.bees.size || pace || this.activity.active || (this.awake() && !still)) this.quiet = window.setTimeout(() => this.wake(), still ? 1_000 : this.drifters.flying ? 50 : QUIET_MS);
  };
}
