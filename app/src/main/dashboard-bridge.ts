import type { AppData } from './core/appdata';
import { VERSION_LABEL } from './core/versions';

/** Heartbeat for the Network Dashboard tile: status.json in the app data folder (the app's own folder only). */
export interface HiveStatus {
  running: boolean;
  version: string;
  pid: number;
  startedAt: string;
  heartbeatAt: string;
  lastChangeAt: string | null;
  health: { orphans: number; duplicates: number; warnings: number } | null;
}

const BEAT_MS = 15_000;

export function startDashboardBridge(appData: AppData): {
  noteChange: () => void;
  setHealth: (h: HiveStatus['health']) => void;
  stop: () => Promise<void>;
} {
  const startedAt = new Date().toISOString();
  let lastChangeAt: string | null = null;
  let health: HiveStatus['health'] = null;

  const write = (running: boolean): Promise<void> =>
    appData
      .writeAtomic(
        'status.json',
        JSON.stringify({ running, version: VERSION_LABEL, pid: process.pid, startedAt, heartbeatAt: new Date().toISOString(), lastChangeAt, health } satisfies HiveStatus, null, 2),
      )
      .catch(() => undefined);

  void write(true);
  const timer = setInterval(() => void write(true), BEAT_MS);
  timer.unref();
  return {
    noteChange: () => {
      lastChangeAt = new Date().toISOString();
    },
    setHealth: (h) => {
      health = h;
    },
    stop: async () => {
      clearInterval(timer);
      await write(false);
    },
  };
}
