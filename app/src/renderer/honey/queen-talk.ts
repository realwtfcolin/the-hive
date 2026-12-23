// V1.6.6: the queen's small messages. All lines are written here: no model, no network, nothing from files or
// transcripts. Timing and choice are pure (times are passed in); the bubble is drawn at the end.
import type { Rect } from './labels';
import type { Act } from './queen-idle';

export type Mood = 'lay' | 'rest' | 'wait' | 'build' | 'watch';

export const LINES: Record<Mood, readonly string[]> = {
  lay: [
    'One egg. You are welcome.', 'Laying. Please hold the applause.', 'Another future intern.', 'Egg number a lot.',
    'This one looks clever already.', 'Royalty work never stops.', 'Warm cell, fresh egg, happy me.', 'I name this one Steve.',
    'Counting eggs. Lost count.', 'Quiet, please. Egg in progress.',
  ],
  rest: [
    'Feeling very queenly today.', 'Just stretching my six legs.', 'The core is the best seat.', 'I like it here. Cozy.',
    'A little walk. Very majestic.', 'Is that honey? Asking for me.', 'Life is sweet. Literally.', 'My crown itches a bit.',
    'Inspecting cells. All very hexagonal.', 'Buzz. That is all. Buzz.',
  ],
  wait: [
    'Waiting for a task. Any task.', 'No work yet. Suspiciously calm.', 'Ready when you are.', 'Got a job for me?',
    'The bees are on break.', 'So quiet I hear honey.', 'I could reorganise something. Or not.', 'Just checking the outer cells.',
    'Idle wings, happy wings.', 'Tell me what to build.',
  ],
  build: [
    'Fresh cell coming right up.', 'Six walls, no shortcuts.', 'Building. Measure twice, wax once.', 'New room for the family.',
    'This corner is nearly perfect.', 'Wax on. Wax stays on.', 'Hexagons only. House rules.', 'Almost done. Do not poke.',
    'A queen with a hard hat.', 'Extending the palace a bit.',
  ],
  watch: [
    'Look at them go.', 'My bees. So busy. So proud.', 'Supervising. Very hard work.', 'Good job, little ones.',
    'I see you, Forager.', 'Teamwork smells like honey.', 'Keep buzzing, you are doing great.', 'I would help, but crown.',
    'Someone is reading very carefully.', 'Such focus. Very bee.',
  ],
};

export const SHOWN_MS = 5_000;
export const GAP_MS = 65_000; // at least this long from one message to the next
const SPREAD_MS = 40_000;
const FIRST_MS = 12_000;
const FORGET = 6; // the last few lines are not repeated

export const moodOf = (q: { atWork: number; watching: boolean; act: Act | null }): Mood =>
  q.atWork ? 'build' : q.watching ? 'watch' : q.act === 'lay' ? 'lay' : q.act === 'walk' || q.act === 'hover' ? 'rest' : 'wait';

export class Talker {
  private next: number | null = null;
  private said: { text: string; since: number } | null = null;
  private recent: string[] = [];

  constructor(private readonly random: () => number = Math.random) {}

  /** What she is saying now, or null. */
  step(now: number, mood: Mood): { text: string; since: number } | null {
    this.next ??= now + FIRST_MS;
    if (this.said && now - this.said.since >= SHOWN_MS) this.said = null;
    if (!this.said && now >= this.next) {
      const fresh = LINES[mood].filter((l) => !this.recent.includes(l));
      const text = fresh[Math.floor(this.random() * fresh.length)];
      this.recent = [...this.recent, text].slice(-FORGET);
      this.said = { text, since: now };
      this.next = now + GAP_MS + this.random() * SPREAD_MS;
    }
    return this.said;
  }

  /** There was no room for it: if it only just started, try again shortly. */
  unsaid(now: number): void {
    if (!this.said || now - this.said.since > 200) return;
    this.recent.pop();
    this.said = null;
    this.next = now + 3_000;
  }
}

/** Beside her, on screen and clear of everything in `avoid`; null = no room. */
export function bubbleSpot(width: number, x: number, y: number, w: number, h: number, avoid: Rect[]): Rect | null {
  const [bw, bh] = [width + 20, 26];
  const places: Array<[number, number]> = [[x + 30, y - 44], [x - 30 - bw, y - 44], [x - bw / 2, y - 62], [x - bw / 2, y + 36], [x + 30, y + 18], [x - 30 - bw, y + 18]];
  for (const [px, py] of places) {
    if (px < 4 || py < 4 || px + bw > w - 4 || py + bh > h - 4) continue;
    if (avoid.some((a) => px < a[0] + a[2] && a[0] < px + bw && py < a[1] + a[3] && a[1] < py + bh)) continue;
    return [px, py, bw, bh];
  }
  return null;
}

export function drawBubble(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number, avoid: Rect[], alpha: number): boolean {
  g.font = "600 12px 'Inter Hive', 'Segoe UI', sans-serif";
  const rect = bubbleSpot(g.measureText(text).width, x, y, w, h, avoid);
  if (!rect) return false;
  const [bx, by, bw, bh] = rect;
  g.globalAlpha = alpha;
  g.beginPath();
  g.roundRect(bx, by, bw, bh, 12);
  g.fillStyle = '#fffbe8';
  g.fill();
  g.lineWidth = 1.5;
  g.strokeStyle = '#6d3a05';
  g.stroke();
  g.beginPath(); // a dot between her and the bubble
  g.arc(x + (Math.max(bx, Math.min(bx + bw, x)) - x) * 0.7, y + (Math.max(by, Math.min(by + bh, y)) - y) * 0.7, 3, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#140b00';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, bx + bw / 2, by + bh / 2 + 0.5);
  g.globalAlpha = 1;
  return true;
}
