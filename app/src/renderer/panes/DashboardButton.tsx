// V1.6.3: jump to the Network Dashboard. The picture is the dashboard's own icon (its assets/app-icon.svg, copied here).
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
        <svg viewBox="0 0 512 512" width="22" height="22" aria-hidden="true">
          <defs>
            <linearGradient id="dash-rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgba(255,255,255,.28)" /><stop offset="1" stopColor="rgba(255,255,255,.02)" /></linearGradient>
            <filter id="dash-sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#000" floodOpacity=".45" /></filter>
            <linearGradient id="dash-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1C2B47" /><stop offset="1" stopColor="#080D18" /></linearGradient>
            <linearGradient id="dash-frame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F4F8FF" /><stop offset="1" stopColor="#AEBBD0" /></linearGradient>
            <linearGradient id="dash-scr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#12365C" /><stop offset="1" stopColor="#0A1526" /></linearGradient>
            <linearGradient id="dash-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgba(255,255,255,.22)" /><stop offset="1" stopColor="rgba(255,255,255,.07)" /></linearGradient>
          </defs>
          <rect width="512" height="512" rx="116" fill="url(#dash-bg)" />
          <rect x="3" y="3" width="506" height="506" rx="113" fill="none" stroke="url(#dash-rim)" strokeWidth="5" />
          <g fill="none" stroke="#4CC9FF" strokeWidth="13" strokeLinecap="round"><path d="M256 312C256 362 122 336 122 388M256 312V388M256 312C256 362 390 336 390 388" /></g>
          <g transform="translate(0 -18)">
            <g filter="url(#dash-sh)"><path d="M230 290h52l10 40h-72z" fill="url(#dash-frame)" /><rect x="104" y="72" width="304" height="224" rx="34" fill="url(#dash-frame)" /></g>
            <rect x="122" y="90" width="268" height="188" rx="20" fill="url(#dash-scr)" />
            <g fill="#4CC9FF"><circle cx="148" cy="114" r="6" /><circle cx="168" cy="114" r="6" fillOpacity=".5" /><circle cx="188" cy="114" r="6" fillOpacity=".25" /></g>
            <g fill="#fff" fillOpacity=".1"><rect x="142" y="136" width="96" height="122" rx="12" /><rect x="250" y="136" width="120" height="56" rx="12" /><rect x="250" y="202" width="120" height="56" rx="12" /></g>
            <g fill="#4CC9FF"><rect x="158" y="212" width="16" height="32" rx="5" /><rect x="182" y="188" width="16" height="56" rx="5" /><rect x="206" y="162" width="16" height="82" rx="5" /></g>
            <path d="M264 178l24-16 22 8 26-22 20 8" fill="none" stroke="#8BE0FF" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            <g stroke="#fff" strokeOpacity=".55" strokeWidth="9" strokeLinecap="round"><path d="M288 221h64M288 240h40" /></g>
            <circle cx="269" cy="230" r="9" fill="#4CC9FF" />
            <path d="M122 110q0-20 20-20h150L150 278h-8q-20 0-20-20z" fill="#fff" fillOpacity=".05" />
          </g>
          <g filter="url(#dash-sh)"><rect x="64" y="374" width="116" height="88" rx="24" fill="url(#dash-glass)" stroke="url(#dash-rim)" strokeWidth="4" /></g>
          <circle cx="98" cy="418" r="16" fill="#4CC9FF" />
          <g stroke="#fff" strokeWidth="10" strokeLinecap="round"><path d="M128 407h28" /><path d="M128 429h18" strokeOpacity=".6" /></g>
          <g filter="url(#dash-sh)"><rect x="198" y="374" width="116" height="88" rx="24" fill="url(#dash-glass)" stroke="url(#dash-rim)" strokeWidth="4" /></g>
          <circle cx="232" cy="418" r="16" fill="#4CC9FF" />
          <g stroke="#fff" strokeWidth="10" strokeLinecap="round"><path d="M262 407h28" /><path d="M262 429h18" strokeOpacity=".6" /></g>
          <g filter="url(#dash-sh)"><rect x="332" y="374" width="116" height="88" rx="24" fill="url(#dash-glass)" stroke="url(#dash-rim)" strokeWidth="4" /></g>
          <circle cx="366" cy="418" r="16" fill="#4CC9FF" />
          <g stroke="#fff" strokeWidth="10" strokeLinecap="round"><path d="M396 407h28" /><path d="M396 429h18" strokeOpacity=".6" /></g>
        </svg>
      </button>
      {error && <span className="dash-error" role="alert">{error}</span>}
    </>
  );
}
