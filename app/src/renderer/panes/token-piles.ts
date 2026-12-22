// Where the coins of a pile lie. Pure and always the same for the same pile; TokenArt.tsx draws them.
import { random } from '../honey/ink';

export interface Coin { x: number; y: number; tilt: number; shade: 0 | 1 | 2; face: boolean; row: number } // y = 0 on the ground, up is negative
export interface Peak { x: number; h: number; half: number }

/** How high the pile is at x. The sides run out flat, as loose coins do. */
export const heightAt = (peaks: Peak[], x: number): number => Math.max(0, ...peaks.map((p) => p.h * Math.max(0, 1 - Math.abs(x - p.x) / p.half) ** 1.15));

const DX = 17;
const DY = 6.4;

/** Coins from the top (behind) to the ground (in front), in the order to draw them. */
export function pile(peaks: Peak[], seed: number): Coin[] {
  const rnd = random(seed);
  const left = Math.min(...peaks.map((p) => p.x - p.half));
  const right = Math.max(...peaks.map((p) => p.x + p.half));
  const rows = Math.floor(Math.max(...peaks.map((p) => p.h)) / DY);
  const out: Coin[] = [];
  for (let row = rows; row >= 0; row--) {
    for (let x = left + (row % 2 ? DX / 2 : 0); x <= right; x += DX) {
      const at = x + (rnd() - 0.5) * 7;
      const [tilt, shade, face] = [(rnd() - 0.5) * 34, rnd(), rnd()];
      if (heightAt(peaks, x) < row * DY) continue;
      out.push({ x: at, y: -row * DY + (rnd() - 0.5) * 2.5, tilt, shade: shade < 0.3 ? 0 : shade < 0.8 ? 1 : 2, face: face < 0.09 && row > 0, row });
    }
  }
  return out;
}
