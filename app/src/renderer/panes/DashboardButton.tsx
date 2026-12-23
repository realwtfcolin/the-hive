// V1.6.3: jump to the Network Dashboard. The picture is the dashboard's own icon (its assets/icon.svg, without the metadata).
import { useState } from 'react';

const TIP = 'Open the Network Dashboard';

export function DashboardButton() {
  const [error, setError] = useState('');
  const open = async () => {
    setError('');
    const r = await window.hive.openDashboard();
    if (r.ok) return;
    setError(r.error ?? 'The Network Dashboard could not start.');
    setTimeout(() => setError(''), 6000);
  };
  return (
    <>
      <button type="button" className="bar-btn dash-btn" title={TIP} aria-label={TIP} onClick={() => void open()}>
        <svg viewBox="0 0 256 256" width="22" height="22" aria-hidden="true">
          <defs>
            <linearGradient id="dash-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1B1633" /><stop offset="1" stopColor="#0B0A14" /></linearGradient>
            <radialGradient id="dash-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#F5C542" stopOpacity=".55" /><stop offset="1" stopColor="#F5C542" stopOpacity="0" /></radialGradient>
          </defs>
          <rect x="8" y="8" width="240" height="240" rx="52" fill="url(#dash-bg)" />
          <rect x="8" y="8" width="240" height="240" rx="52" fill="none" stroke="#3A3166" strokeWidth="3" />
          <g stroke="#8B7BC8" strokeWidth="7" strokeLinecap="round" opacity=".9">
            <line x1="128" y1="128" x2="66" y2="70" /><line x1="128" y1="128" x2="190" y2="66" />
            <line x1="128" y1="128" x2="62" y2="188" /><line x1="128" y1="128" x2="194" y2="190" />
            <line x1="66" y1="70" x2="190" y2="66" opacity=".35" /><line x1="62" y1="188" x2="194" y2="190" opacity=".35" />
          </g>
          <circle cx="128" cy="128" r="70" fill="url(#dash-glow)" />
          <circle cx="128" cy="128" r="30" fill="#F5C542" />
          <circle cx="128" cy="128" r="30" fill="none" stroke="#FFE08A" strokeWidth="4" />
          <circle cx="66" cy="70" r="17" fill="#9C8AC8" />
          <circle cx="190" cy="66" r="17" fill="#9C8AC8" />
          <rect x="44" y="168" width="38" height="38" rx="10" fill="#4CAF50" />
          <rect x="175" y="171" width="38" height="38" rx="10" fill="#FF6FA8" />
        </svg>
      </button>
      {error && <span className="dash-error" role="alert">{error}</span>}
    </>
  );
}
