// Shown only when a newer build of The Hive is on disk than the one that is running. Looks and works as in the Network Dashboard.
import { useCallback, useEffect, useState } from 'react';
import { useRefresh } from '../app/refresh';

export function RestartButton() {
  const [waiting, setWaiting] = useState(false);
  const { phase } = useRefresh();
  const check = useCallback(() => void window.hive.updateWaiting().then(setWaiting, () => undefined), []);
  useEffect(() => {
    const first = setTimeout(check, 2500);
    const every = setInterval(check, 60_000);
    window.addEventListener('focus', check);
    return () => {
      clearTimeout(first);
      clearInterval(every);
      window.removeEventListener('focus', check);
    };
  }, [check]);
  useEffect(() => {
    if (phase === 'done') check(); // Refresh looks for a new build too
  }, [phase, check]);
  if (!waiting) return null;
  return (
    <button type="button" className="restart-btn" title="A newer version of The Hive is ready. Click to close and reopen it." onClick={() => void window.hive.restart().then(setWaiting)}>
      Restart to update
    </button>
  );
}
