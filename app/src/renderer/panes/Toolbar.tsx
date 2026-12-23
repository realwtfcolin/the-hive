// Top bar: brand mark, live counts and the version label. (R12: the memory-type project tabs are gone; the map shows the whole vault.)
import type { TreeResult } from '../app/types';
import { DashboardButton } from './DashboardButton';
import { Icon } from '../design/icons';
import { useSensitive } from './Redact';
import { RestartButton } from './RestartButton';
import { SoundMute } from './SoundControls';
import { FullscreenButton, RefreshButton, RefreshNote } from './WindowButtons';

interface Props {
  version: string;
  result: TreeResult | null;
  loading: boolean;
  onSettings: () => void;
}

export function Toolbar({ version, result, loading, onSettings }: Props) {
  const { revealAll, setRevealAll } = useSensitive();
  return (
    <header className="toolbar">
      <div className="brand">
        <Icon name="hive" size={22} className="brand-mark" />
        <span className="brand-name">The Hive</span>
        <span className="brand-version">{version}</span>
        <DashboardButton />
      </div>

      <RefreshNote />
      <div className="stats" aria-live="polite">
        {loading ? (
          <span className="muted">Reading folders…</span>
        ) : result ? (
          <>
            <span><b>{result.files.toLocaleString()}</b> files</span>
            <span><b>{result.folders.toLocaleString()}</b> folders</span>
            <span className="muted">{result.ms} ms{result.capped ? ' · capped' : ''}</span>
          </>
        ) : null}
        <button
          type="button"
          className={`chip${revealAll ? ' is-active' : ''}`}
          aria-pressed={revealAll}
          title="Show every hidden secret until you turn this off or restart. Detection is pattern-based, not perfect."
          onClick={() => setRevealAll(!revealAll)}
        >
          <Icon name="eye" size={14} /> {revealAll ? 'Secrets shown' : 'Secrets hidden'}
        </button>
        <button type="button" className="chip" data-sound="none" onClick={onSettings}>Settings</button>
        <span className="readonly" title="The Hive never changes your files. Only fixes you queue and confirm are added, as tasks, to Claude/notes/Tasks.md">
          <Icon name="eye" size={14} /> Read-only
        </span>
      </div>
      <RestartButton />
      <div className="bar-btns" role="group" aria-label="Window">
        <SoundMute />
        <RefreshButton />
        <FullscreenButton />
      </div>
    </header>
  );
}
