// Remembers window size, position and maximized state in the app's own data folder (never in watched folders).
import { screen, type BrowserWindow, type Rectangle } from 'electron';
import type { AppData } from './core/appdata';

const FILE = 'window-state.json';

export interface WindowState {
  bounds: Rectangle;
  maximized: boolean;
  /** false when the saved position is no longer on any display: restore the size only. */
  onScreen?: boolean;
}

export async function loadWindowState(appData: AppData): Promise<WindowState | null> {
  try {
    const raw = await appData.readText(FILE);
    if (!raw) return null;
    const s = JSON.parse(raw) as WindowState;
    const b = s.bounds;
    if (![b?.x, b?.y, b?.width, b?.height].every((v) => Number.isFinite(v))) return null;
    // Only restore a position that is still on a connected display.
    const onScreen = screen.getAllDisplays().some((d) => {
      const w = d.workArea;
      return b.x < w.x + w.width - 50 && b.x + b.width > w.x + 50 && b.y >= w.y - 10 && b.y < w.y + w.height - 50;
    });
    return { bounds: b, maximized: s.maximized, onScreen };
  } catch {
    return null; // corrupt file: start with defaults
  }
}

export function trackWindowState(win: BrowserWindow, appData: AppData): void {
  let timer: NodeJS.Timeout | null = null;
  const save = (): void => {
    if (win.isDestroyed() || win.isFullScreen()) return; // keep the size and state of the normal window
    const state: WindowState = { bounds: win.getNormalBounds(), maximized: win.isMaximized() };
    appData.writeAtomic(FILE, JSON.stringify(state)).catch(() => undefined);
  };
  const later = (): void => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(save, 400);
  };
  win.on('resize', later);
  win.on('move', later);
  win.on('maximize', later);
  win.on('unmaximize', later);
  win.on('close', () => {
    if (timer) clearTimeout(timer);
    save();
  });
}
