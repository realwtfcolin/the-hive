import { useEffect, useState } from 'react';

interface AppInfo {
  version: string;
  electron: string;
  dataDir: string;
  blockedRequests: number;
}

declare global {
  interface Window {
    hive: { info: () => Promise<AppInfo> };
  }
}

const hexStyle: React.CSSProperties = {
  width: 120,
  height: 138,
  background: 'linear-gradient(145deg, var(--amber), #ff6a00)',
  clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
};

export function App() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  useEffect(() => {
    window.hive.info().then(setInfo).catch(() => setInfo(null));
  }, []);

  return (
    <main style={{ height: '100%', display: 'grid', placeItems: 'center', textAlign: 'center' }}>
      <div>
        <div style={{ ...hexStyle, margin: '0 auto 24px' }} aria-hidden="true" />
        <h1 style={{ margin: 0, fontWeight: 600, letterSpacing: '0.02em' }}>The Hive</h1>
        <p style={{ color: 'var(--text-dim)', margin: '8px 0 0' }}>{info ? info.version : '...'}</p>
        <p style={{ color: 'var(--text-dim)', margin: '4px 0 0', fontSize: 13 }}>Scaffold only. No folders are read yet.</p>
      </div>
    </main>
  );
}
