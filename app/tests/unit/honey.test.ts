import { afterEach, describe, expect, it, vi } from 'vitest';
import { Drops, GAP_S, layDrips, MAX_AIR, MAX_GROWING, STEP, type Phase } from '../../src/renderer/honey/honey-cycle';
import { honeyMode } from '../../src/renderer/honey/honey-layer';
import { loadSettings } from '../../src/renderer/panes/settings-model';

const make = (w = 1400): Drops => new Drops(layDrips(w), 800);

describe('living honey: the drop cycle', () => {
  it('each drop swells, stretches, breaks, falls and its drip recoils', () => {
    const d = make();
    const seen: Phase[][] = d.sites.map((s) => [s.phase]);
    let first = 0;
    for (let t = STEP; t < 180; t += STEP) {
      d.to(t);
      d.sites.forEach((s, i) => seen[i].at(-1) !== s.phase && seen[i].push(s.phase));
      if (!first && d.air.length) first = d.t;
    }
    expect(first).toBeGreaterThan(1.9);
    expect(first).toBeLessThan(4.3);
    for (const list of seen) expect(list.join()).toContain('rest,swell,stretch,break,recoil,rest');
  });

  it('is never in unison', () => {
    const d = make();
    let air = 0;
    let last = -10;
    let gap = 10;
    for (let t = STEP; t < 600; t += STEP / 2) {
      d.to(t);
      const growing = d.sites.map((s) => s.phase === 'swell' || s.phase === 'stretch');
      expect(growing.filter(Boolean).length).toBeLessThanOrEqual(MAX_GROWING);
      expect(growing.some((g, i) => g && growing[i + 1])).toBe(false);
      expect(d.air.length).toBeLessThanOrEqual(MAX_AIR);
      expect(d.sites.some((s, i) => s.size === d.sites[i + 1]?.size)).toBe(false);
      if (d.air.length && d.air.at(-1)!.born > last) {
        gap = Math.min(gap, d.air.at(-1)!.born - last);
        last = d.air.at(-1)!.born;
        air++;
      }
    }
    expect(gap).toBeGreaterThanOrEqual(GAP_S - 1e-6);
    expect(air).toBeGreaterThan(100);
  });

  it('can draw a moment again, and a wider map only adds at the right', () => {
    const [a, b] = [make(), make()];
    a.to(90);
    for (let t = 0; t <= 90; t += 0.033) b.to(t);
    b.to(90);
    expect(b.air).toEqual(a.air);
    expect(b.sites.map((s) => s.phase)).toEqual(a.sites.map((s) => s.phase));
    const [narrow, wide] = [layDrips(800), layDrips(1400)];
    expect(wide.slice(0, narrow.length)).toEqual(narrow);
  });
});

describe('living honey: the Animations setting', () => {
  afterEach(() => vi.unstubAllGlobals());
  const stored = (v: string | null): void => {
    vi.stubGlobal('localStorage', { getItem: () => v });
  };

  it('is Full unless Light or Off was chosen', () => {
    stored(null);
    expect(loadSettings().animations).toBe('full');
    stored('{"animations":"light"}');
    expect(loadSettings().animations).toBe('light');
    stored('{"animations":"off"}');
    expect(loadSettings().animations).toBe('off');
    stored('{"animations":"wild"}');
    expect(loadSettings().animations).toBe('full');
  });

  it('stands still when Off and under reduce motion', () => {
    expect(honeyMode('full', false)).toBe('full');
    expect(honeyMode('light', false)).toBe('light');
    expect(honeyMode('off', false)).toBe('still');
    expect(honeyMode('full', true)).toBe('still');
  });
});
