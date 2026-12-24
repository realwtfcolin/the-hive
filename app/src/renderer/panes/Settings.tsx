// Settings dialog: font scale, reduce motion, and the permanent local-only note.
import { useEffect, useRef, useState } from 'react';
import { useDialogSound } from '../sound/sound';
import { SoundSettingsRows } from './SoundControls';
import { loadSettings, saveSettings, type Settings as S } from './settings-model';

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const [s, setS] = useState<S>(loadSettings);
  const ref = useRef<HTMLDivElement>(null);
  useDialogSound();
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('input,select,button')?.focus();
    const h = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && ref.current) {
        const f = Array.from(ref.current.querySelectorAll<HTMLElement>('input,select,button'));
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
        <label className="settings-row">
          <span>Animations</span>
          <select value={s.animations} onChange={(e) => update({ animations: e.target.value as S['animations'] })}>
            <option value="full">Full</option>
            <option value="light">Light (top drips only)</option>
            <option value="off">Off</option>
          </select>
        </label>
        <label className="settings-row">
          <span>Queen messages</span>
          <input type="checkbox" checked={s.queenMessages} onChange={(e) => update({ queenMessages: e.target.checked })} />
        </label>
        <label className="settings-row">
          <span>Queen suggestions</span>
          <input type="checkbox" checked={s.suggestions} onChange={(e) => update({ suggestions: e.target.checked })} />
        </label>
        <SoundSettingsRows />
        <p className="local-note">
          The Hive is local only. It reads your folders and sends nothing over the network. It changes nothing in them, except the task lines in Claude/notes/Tasks.md when you queue a fix or one of the queen&apos;s suggestions and confirm it.
        </p>
        <button type="button" className="chip" data-sound="none" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
