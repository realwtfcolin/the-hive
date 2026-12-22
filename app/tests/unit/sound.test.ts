import { describe, expect, it } from 'vitest';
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

  it('follows the switches and volumes', () => {
    const s = { on: true, volume: 0.3, hover: true, hoverVolume: 0.5 };
    expect(gainFor('click', s, true)).toBeCloseTo(0.27);
    expect(gainFor('hover', s, true)).toBeLessThan(gainFor('click', s, true));
    expect([gainFor('click', { ...s, on: false }, true), gainFor('hover', { ...s, hover: false }, true), gainFor('click', { ...s, volume: 0 }, true), gainFor('click', s, false)]).toEqual([0, 0, 0, 0]);
  });
});
