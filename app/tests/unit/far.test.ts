import { describe, expect, it } from 'vitest';
import { layersAt } from '../../src/renderer/honey/far';
import { fitView, zoomRange } from '../../src/renderer/honey/limits';
import { LABEL_MIN } from '../../src/renderer/honey/scene';
import { HEX_SIZE } from '../../src/renderer/panes/honeycomb-layout';

describe('farthest zoom shows only the projects (V1.6.1)', () => {
  const windows = [['large', 1600, 1000, 600], ['small', 420, 320, 600], ['large, tiny vault', 1600, 1000, 60]] as const;
  it.each(windows)('%s: project names and borders only; folder detail fades in', (_, w, h, size) => {
    const all = { x0: -size, y0: -size / 2, x1: size, y1: size / 2 };
    const home = fitView(all, w, h).k;
    for (const k of [zoomRange(all, w, h)[0], home]) {
      expect(layersAt(k, home)).toEqual({ borders: 0, outline: 2, plates: 1, folders: 0, files: 0 });
    }
    const half = layersAt(home * 1.27, home).borders;
    expect(half).toBeGreaterThan(0.2);
    expect(half).toBeLessThan(0.8);
    const near = layersAt(home * 3, home);
    const named = HEX_SIZE * home * 3 >= LABEL_MIN;
    expect([near.borders, near.outline, near.plates, near.folders, near.files]).toEqual([1, 0, 0, named ? 0 : 1, named ? 1 : 0]);
  });
});
