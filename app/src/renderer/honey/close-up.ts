// Snap to action: a short close-up of the queen while she builds, then back. A burst of new files is one close-up of
// them all. Pure (times are passed in).
import type { Box, HexCell } from '../panes/honeycomb-layout';
import { SHOW_MS } from './activity';
import type { View } from './scene';
import { fitPlaces } from './snap';

export const CLOSE_UP_MS = 8_000; // never longer than this
const LINGER_MS = 600; // a new file following this soon belongs to the same close-up

export interface CloseUpLook {
  built: HexCell[]; // the cells she is building
  others: () => HexCell[]; // whatever else is worked on
  view: View;
  bounds: Box;
  w: number;
  h: number;
}

export class CloseUp {
  active = false;
  private before: View = { x: 0, y: 0, k: 1 };
  private since = 0;
  private lastBuilt = 0;
  private spent = false; // the time ran out while she was still building
  private readonly shown = new Map<string, number>();

  /** Snap to action was switched, or the map moved by hand: the camera is left where it is. */
  cancel(): void {
    this.active = false;
    this.spent = false;
  }

  /** A cell that had its close-up: its change mark does not draw the camera back. */
  seen(rel: string, now: number): boolean {
    return now - (this.shown.get(rel) ?? -Infinity) < SHOW_MS;
  }

  /** The view to move to, or null to leave the camera. */
  step(now: number, { built, others, view, bounds, w, h }: CloseUpLook): View | null {
    if (built.length) this.lastBuilt = now;
    else this.spent = false;
    for (const c of built) this.shown.set(c.rel, now);
    if (!this.active) {
      if (!built.length || this.spent || !w || !h) return null;
      [this.active, this.before, this.since] = [true, { ...view }, now];
      return fitPlaces(built, bounds, w, h);
    }
    const over = now - this.since >= CLOSE_UP_MS;
    if (!over && now - this.lastBuilt < LINGER_MS) return null;
    this.active = false;
    this.spent = built.length > 0;
    const rest = others().filter((c) => !this.seen(c.rel, now));
    return rest.length ? fitPlaces(rest, bounds, w, h) : this.before;
  }
}
