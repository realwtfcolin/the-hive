// The sound switches, as in the Network Dashboard: quick mute in the top bar, volumes in Settings.
import { useState } from 'react';
import { Icon } from '../design/icons';
import { playAll, setSoundSettings, useSoundSettings } from '../sound/sound';

export function SoundMute() {
  const s = useSoundSettings();
  const tip = `Sounds: ${s.on ? 'on' : 'off'}`;
  return (
    <button type="button" className="bar-btn" title={tip} aria-label="Sounds" aria-pressed={s.on} data-sound="none" onClick={() => setSoundSettings({ on: !s.on })}>
      <Icon name={s.on ? 'sound-on' : 'sound-off'} size={17} />
    </button>
  );
}

function Volume({ text, value, onChange }: { text: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="settings-row">
      <span>{text} ({Math.round(value * 100)}%)</span>
      <input type="range" min={0} max={1} step={0.1} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function SoundSettingsRows() {
  const s = useSoundSettings();
  const [now, setNow] = useState<string | null>(null);
  return (
    <>
      <label className="settings-row">
        <span>Sounds</span>
        <input type="checkbox" data-sound="none" checked={s.on} onChange={(e) => setSoundSettings({ on: e.target.checked })} />
      </label>
      <Volume text="Volume" value={s.volume} onChange={(volume) => setSoundSettings({ volume })} />
      <label className="settings-row">
        <span>Hover sounds</span>
        <input type="checkbox" data-sound="none" checked={s.hover} onChange={(e) => setSoundSettings({ hover: e.target.checked })} />
      </label>
      <Volume text="Hover volume" value={s.hoverVolume} onChange={(hoverVolume) => setSoundSettings({ hoverVolume })} />
      <Volume text="Bee sounds" value={s.beeVolume} onChange={(beeVolume) => setSoundSettings({ beeVolume })} />
      <div className="settings-row">
        <button type="button" className="chip" data-sound="none" aria-disabled={now !== null || undefined} onClick={() => now === null && playAll(setNow)}>Play all sounds</button>
        <span className="muted" aria-live="polite">{now ?? ''}</span>
      </div>
    </>
  );
}
