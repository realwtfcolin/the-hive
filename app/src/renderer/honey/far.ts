// At the farthest zoom out the map shows only the root projects: one border and a name plate each. Folder names, file names
// and the borders between folders fade in while zooming in. All values are opacities, 0..1.
import { HEX_SIZE } from '../panes/honeycomb-layout';
import { LABEL_MIN } from './scene';

const FROM = 1.05; // zoom as a share of the fitted whole-vault view: up to here there is no folder detail
const FULL = 1.5; // and from here all of it
const unit = (v: number): number => Math.max(0, Math.min(1, v));

export interface Layers {
  borders: number; // between two folders of one project
  outline: number; // extra width of the project border, px
  plates: number; // project names
  folders: number; // folder name tags
  files: number; // the name on every tile
}

export function layersAt(k: number, home: number): Layers {
  const t = unit((k / home - FROM) / (FULL - FROM));
  const detail = t * t * (3 - 2 * t);
  const near = HEX_SIZE * k >= LABEL_MIN; // tiles big enough to carry their own names
  return {
    borders: detail,
    outline: 2 * (1 - detail),
    plates: near ? 1 - detail : 1 - unit((k / home - 1.4) / 0.6),
    folders: near ? 0 : detail,
    files: near ? detail : 0,
  };
}
