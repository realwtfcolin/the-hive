// Refresh and Full screen at the right end of the top bar. F5, Ctrl+R and F11 are caught in the main process (window.ts).
import { useEffect, useState } from 'react';
import { refreshAll, useRefresh } from '../app/refresh';
import { Icon } from '../design/icons';

export function RefreshNote() {
  const s = useRefresh();
  const text = s.phase === 'done' ? 'Updated just now' : s.error;
  return <span className={`refresh-note${text ? ' on' : ''}${s.error ? ' err' : ''}`} role="status">{text}</span>;
}

export function RefreshButton() {
  const { phase, error } = useRefresh();
  const busy = phase === 'running';
  useEffect(() => window.hive.onRefreshKey(() => void refreshAll()), []);
  return (
    <button type="button" className={`bar-btn${busy ? ' is-spinning' : ''}`} title={busy ? 'Refreshing…' : error || 'Refresh (F5)'} aria-label="Refresh" aria-busy={busy} aria-disabled={busy || undefined} onClick={() => void refreshAll()}>
      <Icon name="refresh" size={17} />
    </button>
  );
}

export function FullscreenButton() {
  const [full, setFull] = useState(true); // the window opens full screen
  useEffect(() => window.hive.onFullscreen(setFull), []);
  useEffect(() => void (document.documentElement.dataset.windowed = String(!full)), [full]); // the top bar becomes the title bar
  const tip = full ? 'Exit full screen' : 'Full screen';
  return (
    <button type="button" className="bar-btn" title={`${tip} (F11)`} aria-label={tip} onClick={() => void window.hive.toggleFullscreen().then(setFull)}>
      <Icon name={full ? 'shrink' : 'expand'} size={17} />
    </button>
  );
}
