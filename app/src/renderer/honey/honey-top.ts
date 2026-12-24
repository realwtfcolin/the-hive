// V1.8.2 living honey, the picture along the top edge: the lip with its drips, and the drops. Drawn in code, light from
// the upper left, no blur or glow. The heat map uses the same shapes in cold colours.
import { BREAK_S, fallen, recoil, SPLASH_S, type Drip, type Drop, type Drops, type Site } from './honey-cycle';
import { ceilingAt } from './hive-shape';
import { random, TAU } from './ink';
import type { Sprites } from './sprites';

type Ctx = CanvasRenderingContext2D;

const WARM = {
  back: ['#6b3703', '#9a5a08'], body: ['#8a4a04', '#b86c08', '#e08f10', '#ffc84a'], line: 'rgba(70,34,0,.75)', shadow: 'rgba(14,8,2,.3)',
  band: 'rgba(255,231,160,.45)', shine: 'rgba(255,240,190,.75)', dot: '#fffbe8', edge: 'rgba(255,221,128,.6)', hang: '#ffc84a', fall: '#ffc84a',
};
const COLD: typeof WARM = {
  back: ['#120a33', '#1e1457'], body: ['#1b1150', '#2a1c78', '#3f2fa6', '#6a4fd0'], line: 'rgba(8,4,24,.75)', shadow: 'rgba(8,4,24,.3)',
  band: 'rgba(207,198,255,.3)', shine: 'rgba(207,198,255,.5)', dot: 'rgba(207,198,255,.66)', edge: 'rgba(207,198,255,.4)', hang: '#7a55dc', fall: '#2f3aa0',
};

interface Bump { at: number; thick: number }
/** The long uneven waves of the lower edge, and the bubbles, for one width. */
export interface Lip { w: number; ratio: number; waves: Bump[]; bubbles: Array<[number, number, number]>; back: Path2D }

/** V1.9.0: the lip hangs under the hive's ceiling. Units: 700 wide, from u = -0.7 to 0.7; ratio = b / a. */
export const LIP_W = 700;
export const ceil = (lip: { ratio: number }, x: number): number => (ceilingAt(-0.7 + x / 500) + 1) * lip.ratio * 500;
const taper = (x: number): number => Math.sqrt(Math.max(0, Math.min(1, Math.min(x, LIP_W - x) / 90)));
/** Where the lip's picture sits on the screen: (x, y) = the middle of the ceiling, unit = px per unit. */
export interface Spot { x: number; y: number; unit: number }

export function makeLip(w: number, ratio: number): Lip {
  const rand = random(411);
  const waves: Bump[] = [{ at: -40, thick: 38 }];
  while (waves[waves.length - 1].at < w + 40) waves.push({ at: waves[waves.length - 1].at + 90 + rand() * 130, thick: 30 + rand() * 18 });
  const bub = random(577);
  const bubbles: Array<[number, number, number]> = [];
  for (let x = 30; x < w; x += 45 + bub() * 45) bubbles.push([x, 9 + bub() * 18, 1.5 + bub() * 1.5]);
  const back = new Path2D();
  const under = random(903);
  const lip = { w, ratio, waves, bubbles, back };
  back.moveTo(0, ceil(lip, 0));
  for (let x = 0; x <= w; x += 25) back.lineTo(x, ceil(lip, x) + (base(lip, x) + 8 + under() * 8) * taper(x));
  for (let x = w; x >= 0; x -= 25) back.lineTo(x, ceil(lip, x) - 2);
  back.closePath();
  return lip;
}

function base(lip: Lip, x: number): number {
  const list = lip.waves;
  let i = 1;
  while (i < list.length - 1 && list[i].at < x) i++;
  const [a, b] = [list[i - 1], list[i]];
  const p = Math.max(0, Math.min(1, (x - a.at) / (b.at - a.at)));
  return a.thick + (b.thick - a.thick) * (1 - Math.cos(p * Math.PI)) * 0.5;
}

/** The lower edge at a moment: two slow waves of sag and two bulges that creep along. */
export function edge(lip: Lip, x: number, t: number): number {
  let y = base(lip, x) + 2 * Math.sin((t * TAU) / 11 + x / 83) + 2 * Math.sin((t * TAU) / 17 + x / 137);
  for (const [start, speed, width] of [[0.2, 5.5, 74], [0.68, 7.8, 98]]) {
    const at = ((start * lip.w + speed * t) % (lip.w + 200)) - 100;
    const d = Math.abs(x - at) / (width / 2);
    if (d < 1) y += 5 * (1 - d * d) ** 2;
  }
  return ceil(lip, x) + y * taper(x);
}

interface Shape { l: number; r: number; top: number; end: number } // one drip as it is now

/** A thicker bead sliding down inside a long drip: 0..1 on the way, else -1. */
function bead(i: number, t: number): number {
  const every = 15 + random(i * 13 + 3)() * 15;
  const p = (t + random(i * 29 + 7)() * every) % every;
  return p < 4 ? p / 4 : -1;
}

function shapeOf(lip: Lip, d: Drip, i: number, t: number, site: Site | undefined): Shape {
  const top = edge(lip, d.x + d.width / 2, t);
  let end = top + d.length;
  const b = d.long ? bead(i, t) : -1;
  if (b > 0.75) end += (b - 0.75) * 6;
  if (site) {
    const p = Math.max(0, Math.min(1, (t - site.from) / site.lasts));
    if (site.phase === 'swell') end += site.sink * p * p;
    else if (site.phase === 'stretch') end += site.sink;
    else if (site.phase === 'break') end += site.sink * (1 - p);
    else if (site.phase === 'recoil') end += recoil(t - site.from, site.size);
  }
  return { l: d.x, r: d.x + d.width, top, end };
}

function outline(lip: Lip, shapes: Shape[], t: number): Path2D {
  const path = new Path2D();
  let x = 0;
  path.moveTo(x, ceil(lip, x) - 2);
  path.lineTo(x, edge(lip, x, t));
  const film = (to: number): void => {
    for (let n = x + 9; n < to; n += 9) path.lineTo(n, edge(lip, n, t));
  };
  for (const s of shapes) {
    const w = s.r - s.l;
    const neck = w * 0.2;
    const cy = s.end - w / 2;
    film(s.l - w * 0.35);
    path.lineTo(s.l - w * 0.35, edge(lip, s.l - w * 0.35, t));
    path.bezierCurveTo(s.l + neck, s.top + 2, s.l + neck, s.top + 8, s.l + neck, s.top + (cy - s.top) * 0.55); // shoulder into slim neck
    path.bezierCurveTo(s.l + neck, cy - w * 0.4, s.l, cy - w * 0.3, s.l, cy);
    path.arc(s.l + w / 2, cy, w / 2, Math.PI, 0, true); // the round heavy end
    path.bezierCurveTo(s.r, cy - w * 0.3, s.r - neck, cy - w * 0.4, s.r - neck, s.top + (cy - s.top) * 0.55);
    path.bezierCurveTo(s.r - neck, s.top + 8, s.r - neck, s.top + 2, s.r + w * 0.35, edge(lip, s.r + w * 0.35, t));
    x = s.r + w * 0.35;
  }
  film(lip.w);
  path.lineTo(lip.w, edge(lip, lip.w, t));
  for (let n = lip.w; n >= 0; n -= 20) path.lineTo(n, ceil(lip, n) - 2);
  path.closePath();
  return path;
}

function fillDown(g: Ctx, stops: string[], at: number[], height: number): CanvasGradient {
  const f = g.createLinearGradient(0, 0, 0, height);
  stops.forEach((c, i) => f.addColorStop(at[i], c));
  return f;
}

function teardrop(g: Ctx, x: number, y: number, r: number, long: number, fill: string, line: string, dot: string): void {
  g.beginPath();
  g.moveTo(x, y - r * 2.1 * long);
  g.quadraticCurveTo(x + r * 1.05, y - r * 0.6, x + r, y);
  g.arc(x, y, r, 0, Math.PI);
  g.quadraticCurveTo(x - r * 1.05, y - r * 0.6, x, y - r * 2.1 * long);
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 1.5;
  g.strokeStyle = line;
  g.stroke();
  g.fillStyle = dot;
  g.beginPath();
  g.arc(x - r * 0.35, y - r * 0.1, Math.max(0.8, r * 0.25), 0, TAU);
  g.fill();
}

function thread(g: Ctx, x: number, y0: number, y1: number, top: number, mid: number, fill: string): void {
  g.beginPath();
  g.moveTo(x - top / 2, y0);
  g.quadraticCurveTo(x - mid / 2, (y0 + y1) / 2, x - mid / 2, y1);
  g.lineTo(x + mid / 2, y1);
  g.quadraticCurveTo(x + mid / 2, (y0 + y1) / 2, x + top / 2, y0);
  g.fillStyle = fill;
  g.fill();
}

/** The drop that is still joined to its drip. */
function hanging(g: Ctx, s: Site, d: Drip, sh: Shape, t: number, c: typeof WARM): void {
  const x = d.x + d.width / 2;
  const p = Math.max(0, Math.min(1, (t - s.from) / (s.phase === 'break' ? BREAK_S : s.lasts)));
  if (s.phase === 'swell') {
    const f = p * p;
    if (f > 0.04) teardrop(g, x, sh.end - s.radius * f * 0.4, s.radius * f + 1, 0.8, c.hang, c.line, c.dot);
    return;
  }
  const down = s.phase === 'stretch' ? p * p : 1;
  const y = sh.end + s.thread * down;
  if (s.phase === 'stretch') {
    thread(g, x, sh.end - 3, y - s.radius, d.width * (1 - down * 0.5), Math.max(1.2, d.width * (1 - down) * 0.6), c.hang);
    teardrop(g, x, y, s.radius, 1, c.hang, c.line, c.dot);
  } else {
    // parted one third from the top: one bit springs back up, the other into the drop
    const cut = sh.end + (y - sh.end) / 3;
    thread(g, x, sh.end - 3, cut - (cut - sh.end) * p, 3, 0.4, c.hang);
    thread(g, x, y - s.radius, cut + (y - s.radius - cut) * p, 3, 0.4, c.hang);
    teardrop(g, x, y, s.radius, 1, c.hang, c.line, c.dot);
  }
}

function falling(g: Ctx, h: number, d: Drop, drip: Drip, from: number, t: number, c: typeof WARM): void {
  const s = t - d.born;
  const x = drip.x + drip.width / 2;
  const y = from + d.below + fallen(s);
  const r = d.radius;
  if (d.size === 2 && y >= h - 12) {
    // the splash: flattens, throws a few beads, then all of it sinks and fades
    const since = s - (Math.sqrt(1600 + 1800 * Math.max(0, h - 12 - from - d.below)) - 40) / 900;
    const flat = Math.min(1, since / 0.12);
    const gone = Math.max(0, Math.min(1, (since - 0.12) / (SPLASH_S - 0.12)));
    g.globalAlpha = 1 - gone;
    g.fillStyle = c.fall;
    g.beginPath();
    g.ellipse(x, h - 12 + gone * 8, r * (1 + 0.7 * flat), r * (1 - 0.45 * flat), 0, 0, TAU);
    g.fill();
    const rand = random(Math.round(d.born * 20));
    const count = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      const [dx, up, br] = [(rand() < 0.5 ? -1 : 1) * (8 + rand() * 10), 4 + rand() * 8, 1 + rand()];
      const p = Math.min(1, since / 0.5);
      g.beginPath();
      g.arc(x + dx * p, h - 12 - up * 4 * p * (1 - p) + gone * 8, br, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    return;
  }
  const alpha = d.size === 2 ? 1 : 1 - Math.max(0, (y / h - d.gone) / 0.25);
  if (alpha <= 0) return;
  g.globalAlpha = alpha;
  if (s < 0.2) thread(g, x, y - r * (3.2 - s * 5), y - r, 0.6, 2 * (1 - s / 0.2) + 0.6, c.fall);
  teardrop(g, x, y, r, 1 + Math.min(0.25, s * 0.4), s < 0.4 ? c.hang : c.fall, c.line, c.dot);
  g.globalAlpha = 1;
}

/** How high the band along the top is that holds the lip and its drips. */
export const BAND = 190;
/** The whole lip picture in units, round the middle of the ceiling. */
export const lipRect = (lip: Lip): { x0: number; y0: number; x1: number; y1: number } => ({ x0: -360, y0: -12, x1: 360, y1: ceil(lip, 0) + BAND });

/** The drops that hang or fall at the moment `drops.t`, each on a small canvas of its own. */
export function drawDrops(sprites: Sprites, lip: Lip, drops: Drops, spot: Spot, cold: boolean): void {
  const h = drops.height;
  const u = spot.unit;
  const use = (x: number, y: number, w: number, high: number): Ctx => {
    const g = sprites.use(spot.x + (x - LIP_W / 2) * u, spot.y + y * u, Math.ceil(w * u) + 1, Math.ceil(high * u) + 1);
    g.translate(spot.x - (LIP_W / 2) * u, spot.y);
    g.scale(u, u);
    return g;
  };
  const c = cold ? COLD : WARM;
  const t = drops.t;
  for (const s of drops.sites) {
    if (s.phase !== 'swell' && s.phase !== 'stretch' && s.phase !== 'break') continue;
    const d = drops.drips[s.drip];
    const sh = shapeOf(lip, d, s.drip, t, s);
    hanging(use(d.x + d.width / 2 - 16, sh.end - 14, 32, 112), s, d, sh, t, c);
  }
  for (const d of drops.air) {
    const drip = drops.drips[drops.sites[d.site].drip];
    const x = drip.x + drip.width / 2;
    const from = edge(lip, x, t) + drip.length;
    const y = from + d.below + fallen(t - d.born);
    const g = d.size === 2 && y >= h - 12 ? use(x - 40, h - 40, 80, 40) : use(x - 16, y - 40, 32, 56);
    falling(g, h, d, drip, from, t, c);
  }
}

/** The lip with its drips at the moment `drops.t`; with `still` it rests at the start. */
export function drawTop(g: Ctx, lip: Lip, drops: Drops, cold: boolean, still: boolean): void {
  const c = cold ? COLD : WARM;
  const t = still ? 0 : drops.t;
  const sites = new Map(still ? [] : drops.sites.map((s) => [s.drip, s] as const));
  const shapes = drops.drips.map((d, i) => shapeOf(lip, d, i, t, sites.get(i)));
  const path = outline(lip, shapes, t);
  g.save();
  g.translate(3, 5);
  g.fillStyle = c.shadow;
  g.fill(path);
  g.restore();
  g.fillStyle = fillDown(g, c.back, [0, 1], ceil(lip, 0) + 60);
  g.fill(lip.back);
  g.fillStyle = fillDown(g, c.body, [0, 0.2, 0.6, 1], ceil(lip, 0) + 160);
  g.fill(path);
  g.lineJoin = 'round';
  g.lineWidth = 2;
  g.strokeStyle = c.line;
  g.stroke(path);

  g.lineCap = 'round';
  g.lineWidth = 6;
  g.strokeStyle = c.band;
  g.beginPath();
  const mid = (n: number): number => ceil(lip, n) + (edge(lip, n, t) - ceil(lip, n)) * 0.32;
  let x = 40;
  for (const s of [...shapes, { l: lip.w - 30, r: lip.w, top: 0, end: 0 }]) {
    if (s.l - 14 > x) {
      g.moveTo(x, mid(x));
      for (let n = x + 12; n < s.l - 8; n += 12) g.lineTo(n, mid(n));
    }
    x = s.r + 10;
  }
  g.stroke();

  g.lineWidth = 2.4;
  g.strokeStyle = c.shine;
  g.beginPath();
  for (const s of shapes) {
    const w = s.r - s.l;
    g.moveTo(s.l + w * 0.36, s.top + 6);
    g.lineTo(s.l + w * 0.36, Math.max(s.top + 7, s.end - w * 0.8));
  }
  g.stroke();
  g.lineWidth = 1.2;
  g.strokeStyle = c.edge;
  g.beginPath();
  for (const s of shapes) {
    const r = (s.r - s.l) / 2;
    g.moveTo(s.r - 2.5, s.end - r);
    g.arc(s.l + r, s.end - r, Math.max(1, r - 2.5), 0, Math.PI * 0.42);
  }
  g.stroke();
  g.fillStyle = c.dot;
  g.beginPath();
  for (const s of shapes) {
    const r = (s.r - s.l) / 2;
    g.moveTo(s.l + r * 0.65 + 1.6, s.end - r);
    g.arc(s.l + r * 0.65, s.end - r, Math.min(2.2, r * 0.28), 0, TAU);
  }
  g.fill();

  g.lineWidth = 1;
  g.strokeStyle = c.edge;
  for (const [bx, dy, r] of lip.bubbles) {
    const by = ceil(lip, bx) + dy * taper(bx);
    g.beginPath();
    g.arc(bx, by, r, 0, TAU);
    g.stroke();
    g.beginPath();
    g.arc(bx - r * 0.35, by - r * 0.35, 0.6, 0, TAU);
    g.fill();
  }

  if (still) return;
  drops.drips.forEach((d, i) => {
    const b = d.long ? bead(i, t) : -1;
    if (b < 0) return;
    const s = shapes[i];
    g.fillStyle = c.band;
    g.beginPath();
    g.ellipse(s.l + d.width / 2, s.top + (s.end - d.width / 2 - s.top) * b, d.width * 0.26, d.width * 0.4, 0, 0, TAU);
    g.fill();
  });
}
