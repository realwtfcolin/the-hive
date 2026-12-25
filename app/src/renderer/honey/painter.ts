// Runs the map's animation. Three layers are kept in off-screen canvases and repainted only when they change: the hive behind
// the map, the tiles, and the names. What moves is drawn between them: the borders of changed files, single
// tiles that light up and fade and the hovered tile. The bees go on top of everything. Nothing runs while the map is still, and nothing runs while the window is hidden.
// The comb behind the map and the living honey are canvases of their own under this one (honey-layer.ts).
import type { AgentWork, ChangeItem } from '../app/types';
import { cellXY, pixelToAxial, type Box, type HexCell, type HoneyMap } from '../panes/honeycomb-layout';
import { Carries } from './carry';
import { drawCarries, type CellLook } from './carry-art';
import { Activity } from './activity';
import { drawBackground } from './background';
import { drawBees, drawQueen } from './bee-art';
import { drawOverMark } from './queen-over';
import { BeeCatcher, type HeldBee } from './bee-catch';
import { beeSounds } from '../sound/bee-sounds';
import { play } from '../sound/sound';
import { Builds, type Job } from './build';
import { drawSites } from './build-art';
import { drawMarks } from './cell-marks';
import { CloseUp } from './close-up';
import { drawSurround } from './hive-art';
import { doorsOf, hiveBox, inCavity, mixHive, nextHive, type Hive } from './hive-shape';
import { HiveShell } from './hive-shell';
import { HoneyLayer } from './honey-layer';
import type { Rect } from './labels';
import { drawBubble, moodOf, Talker } from './queen-talk';
import { inkFor, spreadHeat, toThermal, type Heat } from './heat';
import { clampView, fitView, zoomRange } from './limits';
import { Queen, QUEEN_ID } from './queen';
import { drawPath, spread } from './queen-path';
import { drawRings } from './rings';
import { drawHover, drawSelected, drawText, drawTiles, sectionOutline, whereIs, type Morph, type Scene, type Shot, type View } from './scene';
import { fitPlaces, Follower, queenView } from './snap';
import { Swarm, tileOf } from './swarm';
import { Twinkles } from './twinkle';

const ZOOM_MS = 700;
const QUIET_MS = 100; // time between two pictures while only the soft lights move
const SETTLE_MS = 2_600; // the slosh under a resting pointer fades out over this time
const GROW_MS = 800;
const MORPH_MS = 900;
const HIVE_MS = 900;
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
  private built = ''; // the cells being built or carried, as last painted
  private readonly carries = new Carries<CellLook>();
  private readonly follower = new Follower();
  private following = false;
  private onQueen = false; // snap to action is on the idle queen
  private camMoving = false;
  private forceIdle = false; // ui-smoke
  private readonly talker = new Talker();
  private labels: Rect[] = [];
  private readonly closeUp = new CloseUp();
  private fresh = { rels: [] as string[], until: 0 }; // new cells with reduced motion: there at once
  private sat: { job: Job; until: number } | null = null;
  private readonly sounds = beeSounds();
  private readonly catcher = new BeeCatcher((b) => this.onHeld(b));
  private beesAt = 0; // last time the bees moved
  private told = '';
  private quiet = 0; // timer for the next quiet picture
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
  private growAt = -1; // -1 = not started, 0 = done
  private readonly honey = new HoneyLayer(reducedMotion, (x, y) => this.tileAt(x, y));
  private taken = new Set<string>(); // the places of the tiles
  private counts: ReadonlyArray<readonly [string, number]> | null = null; // the heat map is on
  private warm: Heat | null = null;
  private readonly spare = document.createElement('canvas');
  private limit = 0;
  private hive: Hive | null = null; // as drawn now
  private hiveTo: Hive | null = null; // where it is going
  private growth: { from: Hive; t0: number } | null = null;
  private readonly shell = new HiveShell(() => this.repaint());
  private bare = false; // for the ui-smoke: without the hive, to compare what a picture costs

  constructor(
    private readonly el: HTMLCanvasElement,
    private readonly onBees: (n: Bees) => void = () => undefined,
    private readonly onLimit: (limit: number) => void = () => undefined, // -1 = as far out as it goes, 1 = as far in
    private readonly onHeld: (bee: HeldBee | null) => void = () => undefined,
    private readonly onFollow: (to: View) => void = () => undefined, // snap to action moves the map
  ) {
    this.back.className = 'honeycomb-under';
    el.before(this.back);
    this.honey.attach(el);
    window.addEventListener('blur', this.rest);
    window.addEventListener('focus', this.rest);
    document.addEventListener('visibilitychange', this.rest);
  }

  destroy(): void {
    this.honey.destroy();
    this.shell.destroy();
    this.back.remove();
    clearTimeout(this.quiet);
    cancelAnimationFrame(this.raf);
    window.removeEventListener('blur', this.rest);
    window.removeEventListener('focus', this.rest);
    document.removeEventListener('visibilitychange', this.rest);
  }

  private awake = (): boolean => document.visibilityState === 'visible' && document.hasFocus();
  private rest = (): void => {
    if (!this.awake()) {
      this.twinkles.clear();
    }
    this.wake();
  };

  /** A file was written, added, renamed or deleted: show it. */
  noteChange(item: ChangeItem): void {
    this.swarm.noteChange(item, Date.now());
    if (this.canBuild()) {
      this.builds.note(item, performance.now());
      if (item.kind === 'renamed' && item.from && (item.source === 'live' || item.source === 'rescan')) {
        this.carries.note(item.from, item.path, performance.now());
        if (this.scene) this.carry(this.scene); // the map may have been read again before the news came
        this.wake();
      }
    }
    if (this.activity.note(item, performance.now())) this.wake();
  }

  /** Hidden: a new cell is simply there. With reduced motion too, but it is still noted for the close-up. */
  private canBuild(): boolean {
    return document.visibilityState === 'visible';
  }

  /** Starts the moves whose old and new places are both known. */
  private carry(scene: Scene): void {
    const map: HoneyMap = scene.map;
    const started = this.carries.plan(performance.now(), (rel) => {
      const c = tileOf(map, rel);
      if (!c || !c.rel) return null;
      const [x, y] = cellXY(c);
      return { x, y, exact: c.rel === rel, look: { art: scene.tiles.get(c)!.art, stamp: scene.looks[c.project].stamp } };
    }, reducedMotion());
    if (started) this.follower.reset();
  }

  /** For the ui-smoke: carry an existing cell's twin from the place of `from` to `to`. Nothing is moved on disk. */
  demoCarry(from: string, to: string): void {
    const s = this.scene;
    const i = s?.map.byRel.get(from);
    if (!s || i == null || !this.canBuild()) return;
    const c = s.map.cells[i];
    const [x, y] = cellXY(c);
    this.carries.lost(`~demo/${from}`, { x, y, look: { art: s.tiles.get(c)!.art, stamp: s.looks[c.project].stamp } }, performance.now());
    this.carries.note(`~demo/${from}`, to, performance.now());
    this.carry(s);
    this.repaint();
  }

  private demoPlaces = 0;

  /** For the ui-smoke: draw the queen's path round `n` places; 0 = off. */
  demoPath(n: number): void {
    this.demoPlaces = n;
    this.repaint();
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
    return this.hiveTo ? hiveBox(this.hiveTo) : null;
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
    this.onQueen = this.camMoving = false;
    this.wake();
  }
  get follows(): boolean {
    return this.following;
  }
  private follow(now: number, dt: number): void {
    this.camMoving = false;
    if (!this.following || !this.scene || !this.bounds || this.growAt !== 0) return;
    const { map } = this.scene;
    const rels = now < this.fresh.until ? this.fresh.rels : this.builds.rels;
    const built = rels.flatMap((rel) => map.cells[map.byRel.get(rel) ?? -1] ?? []);
    const moving = this.carries.ends().map((p) => { const [q, r] = pixelToAxial(p.x, p.y); return { q, r } as HexCell; }); // both ends of a move
    const others = (): HexCell[] => [...moving, ...this.swarm.places(map, Date.now()),...this.activity.spots(map, now).map((s) => s.cell).filter((c) => !this.closeUp.seen(c.rel, now))];
    let to = this.closeUp.step(now, { built, others, view: this.view, bounds: this.bounds, w: this.w, h: this.h });
    if (this.forceIdle || (!this.closeUp.active && !this.builds.count && !others().length && !this.swarm.area(map, Date.now()).length)) return this.watchQueen(dt);
    if (this.onQueen) {
      this.onQueen = false;
      this.follower.reset();
      const roam = this.swarm.area(map, Date.now());
      if (!to && !others().length && roam.length) to = fitPlaces(roam, this.bounds, this.w, this.h);
    }
    if (to) this.follower.reset(); // after the close-up, or for it: the next look starts over
    else if (!this.closeUp.active) to = this.follower.next(others(), this.bounds, this.w, this.h, now);
    if (!to) return;
    this.onFollow(to);
    this.zoomTo(to, true);
  }

  private watchQueen(dt: number): void {
    this.follower.reset();
    const next = queenView(this.queen, this.view, this.bounds!, this.w, this.h, dt, reducedMotion());
    if (!this.onQueen) {
      this.onQueen = true;
      this.onFollow(next ?? this.view);
    }
    if (!next) return;
    this.tween = null;
    this.view = this.inside(next);
    this.dirty = this.camMoving = true;
  }

  /** For the ui-smoke: the mean time in ms of `n` whole pictures, with or without the hive. */
  demoCost(n: number, bare: boolean): number {
    this.bare = bare;
    const g = this.el.getContext('2d')!;
    const start = performance.now();
    for (let i = 0; i < n; i++) {
      this.dirty = true;
      cancelAnimationFrame(this.raf);
      this.frame(performance.now());
      g.getImageData(0, 0, 1, 1); // the drawing is really done
    }
    const each = (performance.now() - start) / n;
    this.bare = false;
    this.repaint();
    return each;
  }

  /** For the ui-smoke: the queen and the camera act as if nothing were worked on. */
  demoIdle(on: boolean): void {
    this.forceIdle = on;
    this.wake();
  }

  /** V1.8.3: the small marker on her, moved in the same frame as she is. */
  marker: HTMLElement | null = null;
  markerOver: HTMLCanvasElement | null = null; // V1.9.11: the bees on top of that button
  demoUnder = false; // ui-smoke: the button lies under the queen
  private markerAt: Rect | null = null;

  private placeMarker(): void {
    const el = this.marker;
    if (!el) return void (this.markerAt = null);
    const x = (this.queen.x - this.view.x) * this.view.k + this.w / 2;
    const y = (this.queen.y - this.view.y) * this.view.k + this.h / 2;
    const seen = x > 0 && y > 0 && x < this.w && y < this.h;
    const [dx, dy] = this.demoUnder ? [6, -18] : [12, -34];
    const [mx, my] = seen ? [Math.round(x + dx), Math.round(y + dy)] : [24, Math.round(this.h - 96)]; // off screen: low on the left
    this.markerAt = [mx, my, 28, 24];
    const to = `translate(${mx}px, ${my}px)`;
    if (el.style.transform !== to) el.style.transform = to;
  }

  /** Her speech bubble, beside her and clear of the group names and the work. */
  private say(g: CanvasRenderingContext2D, now: number, marks: Array<{ cell: HexCell }>, still: boolean): void {
    const q = this.queen;
    const on = document.documentElement.dataset.queenMessages !== 'false' && this.awake();
    const at = (x: number, y: number): [number, number] => [(x - this.view.x) * this.view.k + this.w / 2, (y - this.view.y) * this.view.k + this.h / 2];
    const [x, y] = at(q.x, q.y);
    if (!on || !(x > 0 && y > 0 && x < this.w && y < this.h)) return;
    const box = (p: [number, number], r: number): Rect => [p[0] - r, p[1] - r, r * 2, r * 2];
    const r = Math.max(10, 10 * this.view.k);
    const { map } = this.scene!;
    const work = [...marks.map((m) => m.cell), ...this.builds.rels.flatMap((rel) => map.cells[map.byRel.get(rel) ?? -1] ?? [])];
    const avoid = [...this.labels, ...(this.markerAt ? [this.markerAt] : []),...work.map((c) => box(at(...cellXY(c)), r)), ...[...this.swarm.bees.values()].map((b) => box(at(b.x, b.y), 22))];
    const said = this.talker.step(now, moodOf(q));
    if (said && !drawBubble(g, said.text, x, y, this.w, this.h, avoid, still ? 1 : Math.min(1, (now - said.since) / 250))) this.talker.unsaid(now);
  }

  /** What the map is doing, for the ui-smoke. */
  state(): { carrying: number; building: number;sites: string[]; queen:{ sx: number; sy: number; watching: boolean; laying: boolean }; following: boolean; glowing: string[]; ringing: boolean; moving: boolean; twinkling: number; bees: Array<{ id: string; x: number; y: number; busy: boolean; landed: boolean; leaving: boolean; sx: number; sy: number }>; places: Array<{ sx: number; sy: number }> } {
    const now = performance.now();
    // What snap to action frames: a bee going round its project is at no place, so it may be out of view.
    const map = this.scene?.map;
    const places = map ? [...this.swarm.places(map, Date.now()), ...this.activity.spots(map, now).map((s) => s.cell).filter((c) => !this.closeUp.seen(c.rel, now))] : [];
    return {
      places: places.map((c) => { const [x, y] = cellXY(c); return { sx: (x - this.view.x) * this.view.k + this.w / 2, sy: (y - this.view.y) * this.view.k + this.h / 2 }; }),
      carrying: this.carries.count,
      building: this.builds.count,
      sites: this.builds.rels,
      queen: { sx: (this.queen.x - this.view.x) * this.view.k + this.w / 2, sy: (this.queen.y - this.view.y) * this.view.k + this.h / 2, watching: this.queen.watching, laying: this.queen.laying },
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
    if (old && this.canBuild()) {
      for (const c of old.map.cells) {
        if (s.map.byRel.has(c.rel)) continue;
        const [x, y] = whereIs(c, this.morph);
        this.carries.lost(c.rel, { x, y, look: { art: old.tiles.get(c)!.art, stamp: old.looks[c.project].stamp } }, performance.now());
      }
      for (const c of s.map.cells) if (c.kind !== 'file' && !old.map.byRel.has(c.rel)) this.carries.opened(c.rel, performance.now());
      this.carry(s);
    }
    if (old && this.growAt === 0 && !reducedMotion()) {
      // Every tile travels from where it is now to its new place; new ones grow in, removed ones fade out.
      const from = new Map(old.map.cells.map((c) => [c.rel, whereIs(c, this.morph)] as const));
      const gone = old.map.cells.filter((c) => !s.map.byRel.has(c.rel) && !this.carries.takes(c.rel)).map((cell) => ({ cell, at: from.get(cell.rel)!, look: old.looks[cell.project] }));
      const moved = s.map.cells.filter((c) => {
        const [a, b] = [from.get(c.rel), whereIs(c, null)];
        return !!a && Math.hypot(a[0] - b[0], a[1] - b[1]) > 1;
      }).length;
      this.morph = { from, gone, t: 0, settle: 0, t0: performance.now(), many: moved > s.map.cells.length * 0.1 };
    } else this.morph = null;
    this.scene = s;
    const next = nextHive(s.map.cells.map(cellXY), this.hiveTo);
    const to = this.hiveTo;
    if (!to || next.a !== to.a || next.b !== to.b || next.cx !== to.cx || next.cy !== to.cy) {
      this.growth = this.hive && !reducedMotion() ? { from: this.hive, t0: performance.now() } : null;
      this.hiveTo = next;
      if (!this.growth) this.hive = next;
    }
    this.taken = new Set(s.map.cells.map((c) => `${c.q},${c.r}`));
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
    this.honey.resize(w, h, this.dpr);
    this.repaint();
  }

  /** Is there a tile under this point of the screen? */
  private tileAt(x: number, y: number): boolean {
    const [q, r] = pixelToAxial(this.view.x + (x - this.w / 2) / this.view.k, this.view.y + (y - this.h / 2) / this.view.k);
    return this.taken.has(`${q},${r}`);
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
    const ringing = this.activity.active && !still;
    if ((ringing || this.builds.count || this.queen.gliding || this.swarm.pace() === 30) && !this.dirty && !this.heat.size && !this.hover && now - this.last < 30) return this.wake(); // borders or bees alone: 30 fps
    const dt = Math.min(50, now - this.last);
    this.last = now;
    this.follow(now, dt);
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

    if (this.growth) {
      const t = still ? 1 : clamp01((now - this.growth.t0) / HIVE_MS);
      this.hive = mixHive(this.growth.from, this.hiveTo!, 1 - (1 - t) ** 3);
      if (t === 1) this.growth = null;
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
      const job = this.builds.step(now, this.queen, this.view.k);
      if (job) this.sat = { job, until: now + 3_000 }; // no building to watch: she sits on the spot
      this.fresh = { rels: this.builds.rels, until: now + 3_000 };
      this.builds.clear();
    }
    this.carries.step(now);
    const unfinished = [...this.builds.rels, ...this.carries.hidden(now)];
    const building = unfinished.join('\n');
    if (building !== this.built) [this.built, this.dirty] = [building, true];

    const shot: Shot = {
      building: new Set(unfinished),
      view: this.view, w: this.w, h: this.h, dpr: this.dpr, home: this.home, ...this.shown, focus: this.focus, selected: this.selected, grow, morph: this.morph,
    };
    if (this.dirty) {
      this.dirty = false;
      const { view: v, home, w, h } = this;
      const back = this.begin(this.back);
      drawBackground(back, w, h, (v.x - home.x) * home.k, (v.y - home.y) * home.k, v.k / home.k);
      const [tiles, text] = [this.begin(this.tiles), this.begin(this.text)];
      drawTiles(tiles, this.scene, shot);
      this.labels = drawText(text, this.scene, shot, this.warm ? inkFor(this.scene, this.warm) : undefined);
      if (this.warm) toThermal(back, tiles, text, this.spare, this.scene, shot, this.warm);
      const hive = this.hive!;
      if (!this.bare) {
        const [hw, hh] = [w / 2 / v.k, h / 2 / v.k];
        back.save();
        back.translate(w / 2 - v.x * v.k, h / 2 - v.y * v.k);
        back.scale(v.k, v.k);
        drawSurround(back, hive, v.k, !!this.warm, { x0: v.x - hw, y0: v.y - hh, x1: v.x + hw, y1: v.y + hh });
        back.restore();
      }
      this.honey.setView((v.x - home.x) * home.k, (v.y - home.y) * home.k, v.k / home.k, !!this.warm, {
        x: (hive.cx - v.x) * v.k + w / 2,
        y: (hive.cy - hive.b - v.y) * v.k + h / 2,
        unit: (hive.a * v.k) / 500,
        ratio: hive.b / hive.a,
      }, (x, y) => inCavity(hive, v.x + (x - w / 2) / v.k, v.y + (y - h / 2) / v.k));
    }
    const twinkling = !still && grow === Infinity && this.awake() && !this.warm; // a tile that lights up would look like heat
    if (twinkling) this.twinkles.step(this.scene, shot, now);
    else this.twinkles.clear();
    const layer = (img: HTMLCanvasElement): void => g.drawImage(img, 0, 0, this.w, this.h);
    const { map } = this.scene;
    const [clock, pass] = [Date.now(), Math.min(120, now - this.beesAt)];
    this.catcher.step(this.swarm, this.view, this.w, this.h, clock, this.queen);
    if (grow === Infinity) {
      this.swarm.step(map, this.view, this.w, this.h, clock, pass, still, doorsOf(this.hiveTo!));
      const job = this.builds.step(now, this.queen, this.view.k) ?? (still && this.sat && now < this.sat.until ? this.sat.job : null);
      this.queen.step(map, this.forceIdle ? [] : this.swarm.area(map, clock), this.view, this.w, this.h, clock, pass, still, this.swarm.held === QUEEN_ID, job);
    }
    this.beesAt = now;
    this.begin(this.el);
    if (!this.bare) this.shell.draw(g, this.hive!, this.view, this.w, this.h, this.dpr, !!this.warm, !!this.growth);
    layer(this.tiles);
    this.twinkles.draw(g, this.scene, shot, now);
    drawSites(g, this.scene, shot, this.builds, now, this.warm);
    if (this.activity.active) drawRings(g, this.scene, shot, this.activity.spots(this.scene.map, now).filter((p) => p.gone || !shot.building!.has(p.cell.rel)), now, still);
    const marks = grow === Infinity ? this.swarm.marks(map, clock) : [];
    drawMarks(g, shot, marks, now, still);
    if (document.visibilityState === 'visible') for (const s of this.sounds(now, { building: this.builds.count > 0 || now < this.fresh.until, marks })) play(s);
    drawSelected(g, this.scene, shot);
    drawHover(g, this.scene, shot, new Map([...this.heat].filter(([c]) => !shot.building!.has(c.rel))),this.section, calm, still, now, !!this.warm, this.hover);
    layer(this.text);
    if (this.demoPlaces) drawPath(g, spread(map.cells, this.demoPlaces), this.view, this.w, this.h);
    drawCarries(g, shot, this.carries, now);
    this.placeMarker();
    if (grow === Infinity) this.say(g, now, marks, still);
    // Last of all: every bee flies above every word on the map, her own messages included.
    drawBees(g, this.swarm, this.view, this.w, this.h, this.dpr, now, still);
    drawQueen(g, this.queen, this.view, this.w, this.h, this.dpr, now, still);
    if (this.marker && this.markerOver && this.markerAt) {
      drawOverMark(this.markerOver, this.marker, this.markerAt[0], this.markerAt[1], this.dpr, (top) => {
        drawBees(top, this.swarm, this.view, this.w, this.h, this.dpr, now, still);
        drawQueen(top, this.queen, this.view, this.w, this.h, this.dpr, now, still);
      });
    }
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
    if (pace === 30 || this.builds.count || this.carries.count ||(this.queen.gliding && this.awake()) || this.tween || this.camMoving || this.focus !== goal || this.growAt > 0 || this.growth || this.morph || lifting || ringing || (this.hover && calm > 0 && !still)) this.wake();
    else if (this.swarm.bees.size || pace || this.activity.active || (this.awake() && (!still || document.documentElement.dataset.queenMessages !== 'false'))) this.quiet = window.setTimeout(() => this.wake(), still ? 1_000 : QUIET_MS);
  };
}
