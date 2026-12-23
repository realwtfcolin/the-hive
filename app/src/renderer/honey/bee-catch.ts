// Catching a bee with the pointer, or with the keyboard: it stands still while it is held, so its card can be read.
import type { AgentWork } from '../app/types';
import { QUEEN_ID } from './queen';
import type { View } from './scene';
import type { Bee, Swarm } from './swarm';

type Catch = Pick<Bee, 'id' | 'x' | 'y' | 'agent' | 'side' | 'leaving'>;

const CATCH = 30; // px around a bee where the pointer catches it; the bee itself is about 16 px
const LET_GO = 46; // and how far the pointer may go before it is let go
const FRESH_MS = 400; // only a pointer that just moved catches one, so a resting pointer does not stop bees that pass

export interface HeldBee {
  id: string;
  x: number; // on screen
  y: number;
  agent: AgentWork | null; // null = a visitor
  side: string | null; // a changed file it is at, which no agent named
  done: boolean; // its agent stopped meanwhile
  watching?: number; // only for the queen: how many bees are at work
  building?: number; // only for the queen: how many cells she is building
}

export class BeeCatcher {
  private at: { x: number; y: number; t: number } | null = null;
  private focused: string | null = null;
  private told = '';

  constructor(private readonly tell: (bee: HeldBee | null) => void) {}

  point(p: { x: number; y: number } | null, now: number): void {
    this.at = p && { ...p, t: now };
  }
  /** Keyboard: hold this bee until another one, or none, is asked for. */
  focus(id: string | null): void {
    this.focused = id;
  }

  /** Once per picture, before the bees move. */
  step(swarm: Swarm, view: View, w: number, h: number, now: number, queen?: { x: number; y: number; atWork?: number }): void {
    const place = (b: Catch): [number, number] => [(b.x - view.x) * view.k + w / 2, (b.y - view.y) * view.k + h / 2];
    const away = (b: Catch): number => {
      const [x, y] = place(b);
      return this.at ? Math.hypot(x - this.at.x, y - this.at.y) - (b.id === QUEEN_ID ? 10 : 0) : Infinity; // she is bigger
    };
    const all: Catch[] = [...swarm.bees.values()];
    if (queen) all.push({ id: QUEEN_ID, x: queen.x, y: queen.y, agent: null, side: null, leaving: false });
    for (let i = all.length; i--; ) if (Number.isNaN(all[i].x)) all.splice(i, 1);
    let bee = all.find((b) => b.id === this.focused) ?? null;
    if (!bee && this.at) {
      const held = all.find((b) => b.id === swarm.held);
      if (held && away(held) <= LET_GO) bee = held;
      else if (now - this.at.t < FRESH_MS) bee = all.filter((b) => away(b) <= CATCH).sort((p, q) => away(p) - away(q))[0] ?? null;
    }
    swarm.held = bee?.id ?? null;
    const [x, y] = bee ? place(bee).map(Math.round) : [0, 0];
    const now_: HeldBee | null = bee && { id: bee.id, x, y, agent: bee.agent, side: bee.side?.rel ?? null, done: bee.leaving };
    if (now_ && now_.id === QUEEN_ID) {
      now_.watching = swarm.count().all;
      if (queen?.atWork) now_.building = queen.atWork;
    }
    const text = JSON.stringify(now_);
    if (text !== this.told) {
      this.told = text;
      this.tell(now_);
    }
  }
}
