// V1.8.5: the move check's side of the window. scripts/smoke-moves.mjs moves real files in a temporary vault; this only
// reports what the map shows (one line per change) and photographs the first flight, mid-air and set down.
import { app, type BrowserWindow } from 'electron';
import type { AppData } from './core/appdata';
import { VERSION_LABEL } from './core/versions';

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const FIT = `document.querySelector('.map-tools [aria-label="Fit the whole hive in view"]').click()`;
const STATE = '(() => { const s = window.__hiveMapState?.(); return s ? { carrying: s.carrying, sites: s.sites, tiles: Object.keys(s.tiles) } : null; })()';

export async function driveMoves(win: BrowserWindow, appData: AppData): Promise<void> {
  const js = (code: string): Promise<any> => win.webContents.executeJavaScript(code); // eslint-disable-line @typescript-eslint/no-explicit-any
  const shot = async (name: string): Promise<void> => appData.writeAtomic(`ui-smoke/${VERSION_LABEL}-${name}.png`, (await win.webContents.capturePage()).toPNG());
  try {
    for (let i = 0; i < 100 && !(await js("document.querySelector('canvas.honeycomb')?.dataset.ready === '1'")); i++) await wait(200);
    await wait(1500);
    if ((await js("document.querySelector('.map-tools button[aria-pressed]').getAttribute('aria-pressed')")) === 'true') await js("document.querySelector('.map-tools button[aria-pressed]').click()");
    await js(FIT);
    await wait(1500);
    console.log('MOVES:READY');
    let last = '';
    let flight: number | null = null;
    let photos = 0;
    for (const end = Date.now() + 150_000; Date.now() < end; await wait(100)) {
      const s = await js(STATE);
      const line = JSON.stringify(s);
      if (s && line !== last) console.log('MOVES:' + (last = line));
      if (photos === 0 && s?.carrying) flight ??= Date.now();
      if (photos === 0 && flight && Date.now() - flight > 1400) (photos = 1), await shot('move-mid-flight');
      else if (photos === 1 && !s?.carrying) (photos = 2), await wait(400), await shot('move-placed');
    }
  } catch (err) {
    console.log('MOVES:ERROR ' + String(err));
  }
  app.quit();
}
