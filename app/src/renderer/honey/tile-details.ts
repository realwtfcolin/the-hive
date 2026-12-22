// Procedural extras on some file tiles: drips, pooled honey, bubbles, a wax cap, bee stripes, a bee. Which file gets which
// one comes from its path, so it never changes. They stay near the edge, away from the name in the middle.
import { at, css, hash, hexTrace, LITE, random, TAU, tone, type Rgb } from './ink';

type Ctx = CanvasRenderingContext2D;
/** 0 = plain; most tiles are. */
export function detailFor(rel: string): number {
  const h = hash(rel, 7);
  if (h < 0.09) return 1; // drip over the lower right rim
  if (h < 0.17) return 2; // honey pooled over the lower left corner
  if (h < 0.24) return 3; // bubbles
  if (h < 0.31) return 4; // partly capped with wax
  if (h < 0.36) return 5; // bee stripes
  if (h < 0.38) return 6; // a bee on the rim
  return 0;
}

function blob(g: Ctx, R: number, c: Rgb): void {
  g.fillStyle = css(tone(c, 0.12));
  g.strokeStyle = css(tone(c, -0.5), 0.7);
  g.lineWidth = R * 0.022;
  g.fill();
  g.stroke();
}
function shine(g: Ctx, R: number, x0: number, y0: number, x1: number, y1: number): void {
  g.lineCap = 'round';
  g.lineWidth = R * 0.035;
  g.strokeStyle = 'rgba(255,255,255,.75)';
  g.beginPath();
  g.moveTo(x0 * R, y0 * R);
  g.lineTo(x1 * R, y1 * R);
  g.stroke();
}

function drips(g: Ctx, R: number, c: Rgb): void {
  // Honey running over the rim, from the inside of the cell to its outer edge.
  g.beginPath();
  g.moveTo(R * 0.12, R * 0.6);
  g.quadraticCurveTo(R * 0.4, R * 0.46, R * 0.66, R * 0.34);
  g.lineTo(R * 0.71, R * 0.46);
  g.quadraticCurveTo(R * 0.71, R * 0.62, R * 0.63, R * 0.6);
  g.quadraticCurveTo(R * 0.55, R * 0.52, R * 0.5, R * 0.6);
  g.lineTo(R * 0.48, R * 0.68);
  g.quadraticCurveTo(R * 0.42, R * 0.76, R * 0.36, R * 0.68);
  g.quadraticCurveTo(R * 0.3, R * 0.62, R * 0.26, R * 0.74);
  g.quadraticCurveTo(R * 0.19, R * 0.8, R * 0.14, R * 0.7);
  g.closePath();
  blob(g, R, c);
  shine(g, R, 0.42, 0.56, 0.42, 0.66);
  shine(g, R, 0.64, 0.44, 0.64, 0.52);
}

function pool(g: Ctx, R: number, c: Rgb): void {
  g.beginPath();
  g.moveTo(-R * 0.8, R * 0.16);
  g.bezierCurveTo(-R * 0.6, R * 0.14, -R * 0.62, R * 0.4, -R * 0.44, R * 0.44);
  g.bezierCurveTo(-R * 0.26, R * 0.48, -R * 0.24, R * 0.6, -R * 0.12, R * 0.62);
  g.bezierCurveTo(-R * 0.04, R * 0.72, -R * 0.16, R * 0.88, -R * 0.28, R * 0.76);
  g.lineTo(-R * 0.78, R * 0.46);
  g.closePath();
  blob(g, R, c);
  shine(g, R, -0.7, 0.28, -0.66, 0.4);
  shine(g, R, -0.5, 0.55, -0.36, 0.63);
}

function bubbles(g: Ctx, R: number, c: Rgb): void {
  const rand = random(53);
  for (let i = 0; i < 16; i++) {
    const a = 0.35 + rand() * 2.4;
    const d = R * (0.5 + rand() * 0.14);
    const r = R * (0.02 + rand() * 0.045);
    g.beginPath();
    g.arc(Math.cos(a) * d, Math.sin(a) * d, r, 0, TAU);
    g.fillStyle = css(LITE, 0.5);
    g.fill();
    g.lineWidth = R * 0.012;
    g.strokeStyle = css(tone(c, -0.5), 0.6);
    g.stroke();
    g.beginPath();
    g.arc(Math.cos(a) * d - r * 0.3, Math.sin(a) * d - r * 0.35, r * 0.28, 0, TAU);
    g.fillStyle = '#ffffff';
    g.fill();
  }
}

function waxCap(g: Ctx, R: number, c: Rgb): void {
  const rand = random(17);
  g.save();
  hexTrace(g, 0, 0, R * 0.76, 0.12);
  g.clip();
  g.beginPath();
  g.moveTo(-R, R * 0.5);
  for (let i = 0; i <= 14; i++) g.lineTo(-R + (i / 7) * R, R * (0.45 + Math.sin(i * 1.7) * 0.03 + rand() * 0.04));
  g.lineTo(R, R);
  g.lineTo(-R, R);
  g.closePath();
  g.fillStyle = css(tone(c, 0.52));
  g.fill();
  g.lineWidth = R * 0.03;
  g.strokeStyle = css(tone(c, -0.45), 0.8);
  g.stroke();
  for (let i = 0; i < 70; i++) {
    g.fillStyle = css(rand() < 0.5 ? LITE : tone(c, -0.4), 0.4);
    g.fillRect((rand() * 1.6 - 0.8) * R, (0.52 + rand() * 0.24) * R, R * 0.02, R * 0.02);
  }
  g.restore();
}

function stripes(g: Ctx, R: number, c: Rgb): void {
  g.save();
  hexTrace(g, 0, 0, R * 0.755, 0.12);
  g.clip();
  g.strokeStyle = css(tone(c, -0.86), 0.72);
  g.lineCap = 'butt';
  for (const [y, w] of [[0.47, 0.075], [0.63, 0.085]]) {
    g.lineWidth = R * w;
    g.beginPath();
    g.moveTo(-R, R * (y - 0.12));
    g.quadraticCurveTo(0, R * (y + 0.12), R, R * (y - 0.12));
    g.stroke();
  }
  g.restore();
}

/** A small bee; (0, 0) is its middle, `s` half its length. */
export function drawBee(g: Ctx, s: number): void {
  g.fillStyle = 'rgba(255,255,255,.8)';
  g.strokeStyle = 'rgba(60,34,4,.55)';
  g.lineWidth = s * 0.07;
  for (const a of [-0.75, 0.75]) {
    g.beginPath();
    g.ellipse(-s * 0.05 + 0, a * s * 0.62, s * 0.55, s * 0.27, a * 0.8, 0, TAU);
    g.fill();
    g.stroke();
  }
  g.save();
  g.beginPath();
  g.ellipse(0, 0, s, s * 0.52, 0, 0, TAU);
  g.fillStyle = '#ffc31f';
  g.fill();
  g.clip();
  g.fillStyle = '#241302';
  for (const x of [-0.62, -0.18, 0.26]) g.fillRect(x * s, -s, s * 0.22, 2 * s);
  g.fillRect(s * 0.62, -s, s, 2 * s);
  g.restore();
}

export function decorate(g: Ctx, R: number, c: Rgb, detail: number): void {
  if (detail === 1) drips(g, R, c);
  else if (detail === 2) pool(g, R, c);
  else if (detail === 3) bubbles(g, R, c);
  else if (detail === 4) waxCap(g, R, c);
  else if (detail === 5) stripes(g, R, c);
  else if (detail === 6) {
    g.save();
    g.translate(at(2, R * 0.76)[0], at(2, R * 0.76)[1] + R * 0.06);
    g.rotate(-1);
    drawBee(g, R * 0.17);
    g.restore();
  }
}
