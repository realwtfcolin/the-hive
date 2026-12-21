// Settings dialog: font scale, reduce motion, and the permanent local-only note.
import { useEffect, useRef, useState } from 'react';
import { loadSettings, saveSettings, type Settings as S } from './settings-model';

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const [s, setS] = useState<S>(loadSettings);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('input,button')?.focus();
    const h = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && ref.current) {
        const f = Array.from(ref.current.querySelectorAll<HTMLElement>('input,button'));
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  const update = (patch: Partial<S>): void => {
    const next = { ...s, ...patch };
    setS(next);
    saveSettings(next);
  };
  return (
    <div className="settings-backdrop" onMouseDown={onClose}>
      <div className="settings" ref={ref} role="dialog" aria-modal="true" aria-label="Settings" onMouseDown={(e) => e.stopPropagation()}>
        <h2>Settings</h2>
        <label className="settings-row">
          <span>Text size ({Math.round(s.fontScale * 100)}%)</span>
          <input type="range" min={0.85} max={1.4} step={0.05} value={s.fontScale} onChange={(e) => update({ fontScale: Number(e.target.value) })} />
        </label>
        <label className="settings-row">
          <span>Reduce motion</span>
          <input type="checkbox" checked={s.reduceMotion} onChange={(e) => update({ reduceMotion: e.target.checked })} />
        </label>
        <p className="local-note">
          The Hive is local only. It reads your folders, never changes them, and sends nothing over the network.
        </p>
        <button type="button" className="chip" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
