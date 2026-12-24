// V1.9.0: how the hive looks (notes/Art Brief.md). Drawn in world coordinates; `k` = screen px per world unit, so that
// lines keep their width on screen. Everything random comes from one fixed seed.
import { rimPoint, thickness, type Hive } from './hive-shape';
import { random, TAU } from './ink';

type Ctx = CanvasRenderingContext2D;

const WARM = {
  outside: ['#140c05', '#090603'], wood: ['#4a3015', '#2e1c0b', '#1a0f05'], strap: '#5a3a16', strapSeam: '#1c0f04',
  coil: ['#7a5120', '#4e3010', '#2a1807'], seam: '#1c0f04', light: '#8a5e28', middle: ['#3a220b', '#2c1908'],
  rim: ['#8f6226', '#4e3010'], edge: '#a87830', patch: '#6b4518', dark: '#0e0802', frame: ['#6e4a20', '#3a2410'],
  pool: ['#8a4a04', '#c67a0c'], shine: 'rgba(255,231,160,.35)', drip: '#b86c08',
};
const COLD: typeof WARM = {
  outside: ['#070414', '#030208'], wood: ['#1e1750', '#130e36', '#0a0720'], strap: '#1e1750', strapSeam: '#080418',
  coil: ['#2a2168', '#1b1448', '#0e0a2a'], seam: '#080418', light: '#352b7c', middle: ['#150f3c', '#100b2e'],
  rim: ['#352b7c', '#1b1448'], edge: '#4a3f9a', patch: '#231b58', dark: '#05030f', frame: ['#1e1750', '#130e36'],
  pool: ['#1b1150', '#2f2480'], shine: 'rgba(207,198,255,.25)', drip: '#2a1c78',
};

function outline(p: Path2D, h: Hive, a: number, b: number, scallop = 0): void {
  for (let i = 0; i <= 160; i++) {
    let [x, y] = rimPoint(h, a, b, (i / 160) * TAU);
    if (scallop) x += Math.sign(x - h.cx) * scallop * Math.abs(Math.sin((((y - h.cy) / b + 1) / 2) * 11 * Math.PI)) * Math.min(1, Math.abs(x - h.cx) / (a * 0.4));
    if (i) p.lineTo(x, y);
    else p.moveTo(x, y);
  }
  p.closePath();
}

/** Behind everything inside: the dark outside round the cavity, the shadow from the rim and the pooled honey. */
export function drawSurround(g: Ctx, h: Hive, k: number, cold: boolean, view: { x0: number; y0: number; x1: number; y1: number }): void {
  const c = cold ? COLD : WARM;
  const hole = new Path2D();
  outline(hole, h, h.a, h.b);

  g.save();
  g.clip(hole);
  const top = h.cy + 0.9 * h.b;
  const f = g.createLinearGradient(0, top, 0, h.cy + h.b);
  f.addColorStop(0, c.pool[1]);
  f.addColorStop(1, c.pool[0]);
  g.fillStyle = f;
  g.fillRect(h.cx - h.a * 1.1, top, h.a * 2.2, h.b * 0.2);
  g.fillStyle = c.shine;
  g.fillRect(h.cx - h.a * 0.45, top + 3 / k, h.a * 0.6, 2 / k);
  // the shadow: wide to narrow strokes on the edge, a little wider at the upper left
  g.strokeStyle = '#0e0802';
  g.globalAlpha = 0.16;
  g.translate(0.012 * h.b, 0.012 * h.b);
  for (let i = 1; i <= 6; i++) {
    g.lineWidth = (2 * 0.08 * h.b * i) / 6;
    g.stroke(hole);
  }
  g.restore();

  const around = new Path2D();
  around.rect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
  around.addPath(hole);
  const o = g.createRadialGradient(h.cx, h.cy, h.b * 0.8, h.cx, h.cy, h.b * 2.4);
  o.addColorStop(0, c.outside[0]);
  o.addColorStop(1, c.outside[1]);
  g.fillStyle = o;
  g.fill(around, 'evenodd');
}

function branch(g: Ctx, h: Hive, k: number, c: typeof WARM, x0: number, x1: number): void {
  const under = h.cy - (h.b + thickness(h)) - 0.04 * h.b;
  const thick = 0.11 * h.b;
  const wave = (x: number, at: number): number => (Math.sin(x / (h.a * 0.23) + at) + 0.5 * Math.sin(x / (h.a * 0.09) + at * 2)) * 0.008 * h.b;
  const [from, to] = [x0 - 20 / k, x1 + 20 / k];
  const step = Math.max(h.a / 30, (to - from) / 200);
  const line = (y: number, at: number): void => {
    g.moveTo(from, y + wave(from, at));
    for (let x = from + step; x <= to + step; x += step) g.lineTo(x, y + wave(x, at));
  };
  g.beginPath();
  line(under - thick, 1);
  for (let x = to + step; x >= from - step; x -= step) g.lineTo(x, under + wave(x, 4));
  const f = g.createLinearGradient(0, under - thick, 0, under);
  c.wood.forEach((colour, i) => f.addColorStop(i / 2, colour));
  g.fillStyle = f;
  g.fill();
  g.strokeStyle = c.wood[2];
  g.lineWidth = Math.max(1.5, Math.min(5, thick * k * 0.02)) / k;
  for (let i = 1; i <= 6; i++) {
    g.beginPath();
    line(under - thick + (thick * i) / 7, i * 1.7);
    g.stroke();
  }
  for (const [u, v] of [[-0.62, 0.55], [0.78, 0.4]]) {
    for (const r of [0.3, 0.16]) {
      g.beginPath();
      g.ellipse(h.cx + u * h.a, under - thick * v, thick * r * 1.6, thick * r, 0, 0, TAU);
      g.fillStyle = r > 0.2 ? c.wood[1] : c.wood[2];
      g.fill();
    }
  }
  g.beginPath(); // the broken twig
  const tx = h.cx - 0.9 * h.a;
  g.moveTo(tx, under - thick * 0.9);
  g.lineTo(tx - thick * 0.5, under - thick * 1.4);
  g.lineTo(tx - thick * 0.25, under - thick * 1.35);
  g.lineTo(tx + thick * 0.35, under - thick * 0.9);
  g.fillStyle = c.wood[1];
  g.fill();
}

function mount(g: Ctx, h: Hive, k: number, c: typeof WARM): void {
  const top = h.cy - (h.b + thickness(h));
  const branchTop = top - 0.15 * h.b;
  g.fillStyle = c.patch;
  g.beginPath();
  g.ellipse(h.cx, top + 0.015 * h.b, h.a * 0.25, h.b * 0.055, 0, 0, TAU);
  g.fill();
  for (const u of [-0.16, 0.16]) {
    const [x, w] = [h.cx + u * h.a, h.a * 0.035];
    g.fillStyle = c.strap;
    g.fillRect(x - w / 2, branchTop, w, top - branchTop + 0.02 * h.b);
    g.fillStyle = c.strapSeam;
    for (const s of [-0.3, 0.3]) g.fillRect(x + s * w, branchTop, 1.5 / k, top - branchTop);
  }
}

function shell(g: Ctx, h: Hive, k: number, c: typeof WARM): void {
  const t = thickness(h);
  const px = (v: number): number => Math.max(1.5, Math.min(5, v)) / k;
  const [a, b] = [h.a + t, h.b + t];
  const ring = new Path2D();
  outline(ring, h, a, b, 0.015 * h.b);
  outline(ring, h, h.a, h.b);
  g.save();
  g.clip(ring, 'evenodd');
  const f = g.createLinearGradient(h.cx - a, h.cy - b, h.cx + a, h.cy + b);
  c.coil.forEach((colour, i) => f.addColorStop(0.1 + i * 0.4, colour));
  g.fillStyle = f;
  g.fillRect(h.cx - a * 1.2, h.cy - b * 1.1, a * 2.4, b * 2.2);

  const rand = random(1900);
  const coil = (2 * b) / 11;
  const fibres = t * k >= 24;
  for (let i = 0; i < 11; i++) {
    const y = h.cy - b + i * coil;
    g.fillStyle = 'rgba(255,214,140,.07)';
    g.fillRect(h.cx - a * 1.2, y + coil * 0.12, a * 2.4, coil * 0.25);
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.fillRect(h.cx - a * 1.2, y + coil * 0.7, a * 2.4, coil * 0.3);
    if (fibres) {
      for (const tone of ['rgba(255,220,150,.08)', 'rgba(0,0,0,.14)']) {
        g.strokeStyle = tone;
        g.lineWidth = px(1.5);
        g.beginPath();
        const count = Math.min(220, Math.round((2 * a * k) / 14));
        for (let n = 0; n < count; n++) {
          const [x, fy, long] = [h.cx + (rand() * 2 - 1) * a * 1.05, y + rand() * coil, (6 + rand() * 12) / k];
          g.moveTo(x, fy);
          g.lineTo(x + long, fy + (rand() - 0.5) * long * 0.3);
        }
        g.stroke();
      }
    }
    if (i % 3 === 1) {
      g.strokeStyle = c.seam;
      g.lineWidth = px(2);
      g.beginPath();
      for (let x = h.cx - a * 1.05; x < h.cx + a * 1.05; x += coil * 0.45) {
        g.moveTo(x, y + coil * 0.25);
        g.lineTo(x + coil * 0.18, y + coil * 0.75);
      }
      g.stroke();
    }
    for (const [colour, width, down] of [[c.seam, 2, 0], [c.light, 1.5, 2]] as const) {
      g.strokeStyle = colour;
      g.lineWidth = px(width);
      g.beginPath();
      g.moveTo(h.cx - a * 1.2, y + down / k);
      g.quadraticCurveTo(h.cx, y + down / k + coil * 0.2, h.cx + a * 1.2, y + down / k);
      g.stroke();
    }
  }
  g.fillStyle = c.patch;
  for (const angle of [0.62, 2.3, 3.9, 5.4]) {
    const [x, y] = rimPoint(h, h.a + t * 0.6, h.b + t * 0.6, angle);
    g.beginPath();
    g.ellipse(x, y, t * 0.3, t * 0.2, rand() * 3, 0, TAU);
    g.fill();
  }
  // two thin wavy layers of dark wax
  c.middle.forEach((colour, i) => {
    g.strokeStyle = colour;
    g.lineWidth = t * 0.1;
    g.beginPath();
    for (let n = 0; n <= 240; n++) {
      const angle = (n / 240) * TAU;
      const d = t * (0.27 + i * 0.14) + Math.sin(angle * (26 + i * 8)) * t * 0.035;
      const [x, y] = rimPoint(h, h.a + d, h.b + d, angle);
      if (n) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
  });
  g.restore();

  const rim = new Path2D();
  outline(rim, h, h.a + t * 0.2, h.b + t * 0.2);
  outline(rim, h, h.a, h.b);
  const r = g.createLinearGradient(h.cx - h.a, h.cy - h.b, h.cx + h.a, h.cy + h.b);
  r.addColorStop(0.15, c.rim[0]);
  r.addColorStop(0.75, c.rim[1]);
  g.fillStyle = r;
  g.fill(rim, 'evenodd');
  g.strokeStyle = c.edge;
  g.lineWidth = 2 / k;
  g.beginPath();
  for (let n = 0; n <= 40; n++) {
    const [x, y] = rimPoint(h, h.a, h.b, Math.PI * (0.9 + (n / 40) * 0.75));
    if (n) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.stroke();
  // small half-built cell cups
  for (const angle of [0.9, 2.0, 2.5, 3.75, 4.3, 5.75]) {
    const [x, y] = rimPoint(h, h.a + t * 0.06, h.b + t * 0.06, angle);
    g.beginPath();
    g.arc(x, y, t * 0.11, angle + Math.PI / 2, angle + Math.PI * 1.5);
    g.fillStyle = c.patch;
    g.fill();
    g.strokeStyle = c.seam;
    g.lineWidth = px(1.5);
    g.stroke();
  }

  // the foot, with one still drip
  const low = h.cy + h.b + t;
  g.fillStyle = c.coil[2];
  g.beginPath();
  g.ellipse(h.cx, low, h.a * 0.3, h.b * 0.04, 0, 0, TAU);
  g.fill();
  drip(g, h.cx - h.a * 0.08, low + h.b * 0.03, h.b * 0.035, c.drip);
}

function drip(g: Ctx, x: number, y: number, long: number, colour: string): void {
  const r = long * 0.18;
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(x - r * 0.7, y);
  g.lineTo(x - r * 0.45, y + long - r);
  g.arc(x, y + long - r, r, Math.PI, 0, true);
  g.lineTo(x + r * 0.7, y);
  g.fill();
}

function entrance(g: Ctx, h: Hive, k: number, c: typeof WARM, side: -1 | 1): void {
  const t = thickness(h);
  const [y, half, wood] = [h.cy + 0.12 * h.b, 0.09 * h.b, 0.03 * h.b];
  const at = (d: number): number => h.cx + side * d; // distance from the middle
  const [inner, outer] = [h.a * 0.97, (h.a + t) * 1.007 + 0.015 * h.b];
  const mouth = new Path2D();
  mouth.roundRect(Math.min(at(inner), at(outer)), y - half, outer - inner, half * 2, half * 0.5);
  g.save(); // cut through the shell, so the comb shows at the inner end
  g.globalCompositeOperation = 'destination-out';
  g.fill(mouth);
  g.restore();
  const f = g.createLinearGradient(at(inner), 0, at(outer), 0);
  f.addColorStop(0, cold(c.dark, 0));
  f.addColorStop(0.6, cold(c.dark, 1));
  g.fillStyle = f;
  g.fill(mouth);
  for (const [dy, colour] of [[-half - wood, c.frame[0]], [half, c.frame[1]]] as const) {
    g.fillStyle = colour;
    g.fillRect(Math.min(at(inner + t * 0.2), at(outer)), y + dy, outer - inner - t * 0.2, wood);
  }
  g.fillStyle = c.edge;
  g.fillRect(Math.min(at(inner + t * 0.2), at(outer)), y - half - wood, outer - inner - t * 0.2, 1.5 / k);
  if (side < 0) drip(g, at(outer - t * 0.2), y - half, 0.1 * h.b, c.drip);
  // the landing board and its support
  const [from, to, thick] = [h.a + t * 0.5, outer + 0.12 * h.a - 0.015 * h.b, 0.035 * h.b];
  g.fillStyle = c.frame[1];
  g.beginPath();
  g.moveTo(at(outer - 0.01 * h.a), y + half + thick);
  g.lineTo(at(outer + 0.06 * h.a), y + half + thick);
  g.lineTo(at(outer - 0.01 * h.a), y + half + thick + 0.06 * h.b);
  g.fill();
  g.fillStyle = c.frame[0];
  g.fillRect(Math.min(at(from), at(to)), y + half, to - from, thick);
  g.fillStyle = c.frame[1];
  for (const n of [0.38, 0.7]) g.fillRect(Math.min(at(from), at(to)), y + half + thick * n, to - from, 1.5 / k);
}

/** '#rrggbb' with an opacity. */
const cold = (hex: string, alpha: number): string => `${hex}${alpha ? 'ff' : '00'}`;

/** Branch, mount, shell and entrances; (x0, x1) = how far the branch has to run. */
export function drawShell(g: Ctx, h: Hive, k: number, isCold: boolean, x0: number, x1: number): void {
  const c = isCold ? COLD : WARM;
  branch(g, h, k, c, x0, x1);
  shell(g, h, k, c);
  mount(g, h, k, c);
  for (const side of [-1, 1] as const) entrance(g, h, k, c, side);
}
