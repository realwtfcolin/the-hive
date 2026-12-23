// Rules of the interaction sounds (no audio here). The sounds and their names are the Network Dashboard's (src/core/soundrules.js there).
import type { BeeSound } from './bee-sounds';
export interface SoundSettings { on: boolean; volume: number; hover: boolean; hoverVolume: number; beeVolume: number }
// f = start Hz, to = end Hz (glide), d = seconds, g = peak gain before the user volume, t = wave, f2/at = a second note
interface Spec { f: number; to: number; d: number; g: number; t: OscillatorType; f2?: number; at?: number }

export const SPEC = {
  hover: { f: 420, to: 460, d: 0.035, g: 0.35, t: 'sine' },
  click: { f: 330, to: 250, d: 0.06, g: 0.9, t: 'sine' },
  'toggle-on': { f: 300, to: 420, d: 0.08, g: 0.8, t: 'sine' },
  'toggle-off': { f: 420, to: 290, d: 0.08, g: 0.8, t: 'sine' },
  open: { f: 260, to: 380, d: 0.1, g: 0.8, t: 'sine' },
  close: { f: 380, to: 250, d: 0.09, g: 0.8, t: 'sine' },
  success: { f: 392, to: 523, d: 0.11, g: 0.9, t: 'sine' },
  attention: { f: 349, to: 349, d: 0.11, g: 0.9, t: 'triangle', f2: 440, at: 0.05 },
  error: { f: 220, to: 175, d: 0.11, g: 0.9, t: 'triangle' },
  'run-start': { f: 294, to: 440, d: 0.11, g: 0.85, t: 'sine' },
  'run-end': { f: 440, to: 330, d: 0.11, g: 0.85, t: 'sine', f2: 523, at: 0.05 },
} satisfies Record<string, Spec>;
// The Hive's own, not the dashboard's: soft and low. Building = a rising hum in two notes, viewing = one high breath,
// editing = two quick taps.
const BEE_SPEC: Record<BeeSound, Spec> = {
  'bee-build': { f: 147, to: 220, d: 0.45, g: 0.45, t: 'triangle', f2: 294, at: 0.18 },
  'bee-view': { f: 660, to: 700, d: 0.22, g: 0.18, t: 'sine' },
  'bee-edit': { f: 247, to: 208, d: 0.2, g: 0.4, t: 'triangle', f2: 262, at: 0.11 },
};
export type SoundName = keyof typeof SPEC | BeeSound;
export const NAMES = Object.keys(SPEC) as SoundName[]; // what "Play all sounds" plays
export const specOf = (name: SoundName): Spec => ({ ...SPEC, ...BEE_SPEC })[name];

const ALWAYS: SoundName[] = ['attention', 'run-end']; // also when the window is not focused
export const SELECTOR = 'button, [role=button], [role=radio], [role=treeitem], a[href], select, summary, input[type=checkbox]';

type El = Pick<Element, 'getAttribute'> & { disabled?: boolean; checked?: boolean };

/** The sound an element asks for (`data-sound`), else the usual one; null when it is silent (opted out or disabled). */
export function soundFor(el: El | null, on: 'hover' | 'click'): SoundName | null {
  if (!el) return null;
  const own = el.getAttribute('data-sound');
  if (own === 'none' || el.disabled || el.getAttribute('aria-disabled') === 'true') return null;
  if (on === 'hover') return 'hover';
  if (own && own in SPEC) return own as SoundName;
  if (el.getAttribute('type') === 'checkbox') return el.checked ? 'toggle-on' : 'toggle-off'; // already switched when the click arrives
  const pressed = el.getAttribute('aria-pressed'); // still the old state then
  return pressed === null ? 'click' : pressed === 'true' ? 'toggle-off' : 'toggle-on';
}

/** Hover throttle: once per thing per 400 ms, 8 per second overall. `blocked` = pointer held, touch or key repeat. */
export function hoverGate(): (key: unknown, now: number, blocked: boolean) => boolean {
  const last = new Map<unknown, number>();
  let stamps: number[] = [];
  return (key, now, blocked) => {
    if (blocked || now - (last.get(key) ?? -Infinity) < 400) return false;
    stamps = stamps.filter((s) => now - s < 1000);
    if (stamps.length >= 8) return false;
    for (const [k, t] of last) if (now - t > 400) last.delete(k);
    last.set(key, now);
    stamps.push(now);
    return true;
  };
}

/** Gain to play a sound at (0 = silent). `focused` = for a bee sound only that the window can be seen. */
export function gainFor(name: SoundName, s: SoundSettings, focused: boolean): number {
  if (!s.on || (!focused && !ALWAYS.includes(name))) return 0;
  const level = specOf(name).g * clamp(s.volume) *(name.startsWith('bee-') ? clamp(s.beeVolume) : 1);
  return name === 'hover' ? (s.hover ? level * clamp(s.hoverVolume) : 0) : level;
}
const clamp = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);
