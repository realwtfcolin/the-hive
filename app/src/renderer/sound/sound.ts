// The one sound layer, taken over from the Network Dashboard (src/ui/sound.ts there). Web Audio only, no files. One shared
// AudioContext, made after the first click or key. The same sound never overlaps itself.
import { useEffect, useSyncExternalStore } from 'react';
import { gainFor, hoverGate, NAMES, SELECTOR, soundFor, specOf, type SoundName, type SoundSettings } from './rules';

const KEY = 'hive.sound';
const DEFAULTS: SoundSettings = { on: true, volume: 0.3, hover: true, hoverVolume: 0.5, beeVolume: 0.5 };
let cur: SoundSettings | null = null;
const subs = new Set<() => void>();

function load(): SoundSettings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SoundSettings>) };
  } catch {
    return { ...DEFAULTS };
  }
}
const getSettings = (): SoundSettings => (cur ??= load());
export function setSoundSettings(patch: Partial<SoundSettings>): void {
  cur = { ...getSettings(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(cur));
  } catch {
    /* storage unavailable: the setting still applies for this session */
  }
  subs.forEach((f) => f());
}
const subscribe = (f: () => void): (() => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export const useSoundSettings = (): SoundSettings => useSyncExternalStore(subscribe, getSettings);

let ctx: AudioContext | null = null;
let gestured = false;
const active = new Map<SoundName, GainNode>();

/** Play a named sound. Silent before the first gesture, when muted, or when the rules say so. Never throws. */
export function play(name: SoundName, opts?: { force?: boolean }): void {
  try {
    if (!gestured) return;
    const sp = specOf(name);
    const g = gainFor(name, getSettings(), opts?.force || (name.startsWith('bee-') ? document.visibilityState === 'visible' : document.hasFocus()));
    if (g <= 0) return;
    const c = (ctx ??= new AudioContext());
    if (c.state === 'suspended') void c.resume();
    const t = c.currentTime;
    const prev = active.get(name);
    if (prev) {
      prev.gain.cancelScheduledValues(t);
      prev.gain.setValueAtTime(prev.gain.value, t);
      prev.gain.linearRampToValueAtTime(0, t + 0.01);
    }
    const out = c.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(Math.max(g * 0.5, 0.0002), t + 0.008);
    out.gain.exponentialRampToValueAtTime(0.0001, t + sp.d);
    out.connect(c.destination);
    active.set(name, out);
    const note = (f0: number, f1: number, at: number): void => {
      const o = c.createOscillator();
      o.type = sp.t;
      o.frequency.setValueAtTime(f0, t + at);
      o.frequency.exponentialRampToValueAtTime(f1, t + at + sp.d * 0.8);
      o.connect(out);
      o.start(t + at);
      o.stop(t + at + sp.d + 0.02);
      o.onended = () => {
        o.disconnect();
        if (active.get(name) === out) active.delete(name);
      };
    };
    note(sp.f, sp.to, 0);
    if (sp.f2) note(sp.f2, sp.f2, sp.at ?? 0.05);
  } catch {
    /* no audio available */
  }
}

const gate = hoverGate();
let held = false;
let repeating = false;
let installed = false;
let lastTile = 0;

/** The pointer came onto another tile of the map. Sweeping over many tiles gives a few soft ticks, not one for each. */
export function hoverTile(rel: string): void {
  const now = performance.now();
  if (now - lastTile < 180 || !gate(`tile ${rel}`, now, held)) return;
  lastTile = now;
  play('hover');
}

/** One set of listeners for the whole window (called once from main.tsx). */
export function installSound(): void {
  if (installed) return;
  installed = true;
  const o = { capture: true } as const;
  document.addEventListener('pointerdown', () => (gestured = held = true), o);
  document.addEventListener('pointerup', () => (held = false), o);
  document.addEventListener('pointercancel', () => (held = false), o);
  document.addEventListener('keydown', (e) => {
    gestured = true;
    repeating = e.repeat;
  }, o);
  document.addEventListener('keyup', () => (repeating = false), o);
  const target = (e: Event): HTMLInputElement | null => (e.target instanceof Element ? e.target.closest<HTMLInputElement>(SELECTOR) : null);
  document.addEventListener('pointerenter', (e) => {
    const el = target(e);
    if (soundFor(el, 'hover') && gate(el, performance.now(), held || e.pointerType === 'touch' || repeating)) play('hover');
  }, o);
  document.addEventListener('click', (e) => {
    const name = repeating ? null : soundFor(target(e), 'click');
    if (name) play(name);
  }, o);
}

/** For a dialog: a sound when it opens and when it closes. */
export function useDialogSound(): void {
  useEffect(() => {
    play('open');
    return () => play('close');
  }, []);
}

/** Plays every sound in turn; `onName` says which one. */
export function playAll(onName: (n: SoundName | null) => void): void {
  gestured = true;
  NAMES.forEach((n, i) => setTimeout(() => {
    onName(n);
    play(n, { force: true });
  }, i * 650));
  setTimeout(() => onName(null), NAMES.length * 650);
}
