import { describe, expect, it } from 'vitest';
import { beeSounds, GAP_MS, REPEAT_MS } from '../../src/renderer/sound/bee-sounds';
import { gainFor, hoverGate, NAMES, SPEC, soundFor, specOf } from '../../src/renderer/sound/rules';

describe('sounds (V1.5.1)', () => {
  const el = (a: Record<string, string> = {}, more = {}) => ({ getAttribute: (k: string) => a[k] ?? null, ...more });

  it('has the sounds of the Network Dashboard, all short', async () => {
    const theirs = (await import('../../../../Network Dashboard/src/core/soundrules.js' as string).catch(() => null)) as { default: { SPEC: object } } | null;
    if (theirs) expect(SPEC).toEqual(theirs.default.SPEC);
    expect(NAMES.length).toBe(11);
    expect(NAMES.every((n) => specOf(n).d < 0.12)).toBe(true);
  });

  it('picks the sound of a control', () => {
    expect(soundFor(el(), 'click')).toBe('click');
    expect(soundFor(el({ 'data-sound': 'open' }), 'click')).toBe('open');
    expect(soundFor(el({ 'data-sound': 'open' }), 'hover')).toBe('hover');
    expect(soundFor(el({ 'aria-pressed': 'false' }), 'click')).toBe('toggle-on');
    expect(soundFor(el({ 'aria-pressed': 'true' }), 'click')).toBe('toggle-off');
    expect(soundFor(el({ type: 'checkbox' }, { checked: true }), 'click')).toBe('toggle-on');
    for (const quiet of [null, el({ 'data-sound': 'none' }), el({}, { disabled: true }), el({ 'aria-disabled': 'true' })]) expect(soundFor(quiet, 'click')).toBe(null);
  });

  it('does not rattle when the pointer sweeps', () => {
    const g = hoverGate();
    expect([g('a', 0, false), g('a', 100, false), g('a', 500, false), g('b', 510, true)]).toEqual([true, false, true, false]);
    const h = hoverGate();
    expect(Array.from({ length: 40 }, (_, i) => h(i, i * 10, false)).filter(Boolean).length).toBe(8);
    expect(h('z', 1200, false)).toBe(true);
  });

  it('gives each bee action its own sound, one of a kind, now and then', () => {
    const next = beeSounds();
    const read = { writing: false };
    const write = { writing: true };
    expect(next(0, { building: false, marks: [] })).toEqual([]);
    expect(next(10, { building: false, marks: [read, read, read] })).toEqual(['bee-view']);
    expect(next(20, { building: true, marks: [read, write] })).toEqual(['bee-build', 'bee-edit']);
    expect(next(1000, { building: true, marks: [read, write] })).toEqual([]);
    expect(next(20 + REPEAT_MS['bee-build'], { building: true, marks: [read, write] })).toEqual(['bee-build']);
    // stopped and started again at once: held back by the gap, then heard
    next(10_000, { building: false, marks: [write] });
    next(10_100, { building: false, marks: [] });
    expect(next(10_200, { building: false, marks: [write] })).toEqual([]);
    expect(next(10_000 + GAP_MS, { building: false, marks: [write] })).toEqual(['bee-edit']);
    expect(new Set((['bee-build', 'bee-view', 'bee-edit'] as const).map((n) => specOf(n).f)).size).toBe(3);
    const s = { on: true, volume: 0.3, hover: true, hoverVolume: 0.5, beeVolume: 0.5 };
    expect([gainFor('bee-view', { ...s, beeVolume: 0 }, true), gainFor('bee-view', { ...s, on: false }, true), gainFor('bee-view', s, false)]).toEqual([0, 0, 0]);
  });

  it('follows the switches and volumes', () => {
    const s = { on: true, volume: 0.3, hover: true, hoverVolume: 0.5, beeVolume: 0.5 };
    expect(gainFor('click', s, true)).toBeCloseTo(0.27);
    expect(gainFor('hover', s, true)).toBeLessThan(gainFor('click', s, true));
    expect([gainFor('click', { ...s, on: false }, true), gainFor('hover', { ...s, hover: false }, true), gainFor('click', { ...s, volume: 0 }, true), gainFor('click', s, false)]).toEqual([0, 0, 0, 0]);
  });
});
