// Smoke mode (scripts/smoke.mjs): reports what the real window shows, drives the R12b honeycomb checks
// (hover a section -> whole section lit; click -> selected, map zooms, preview shows the note; selection stays when
// the pointer leaves; tree unchanged; Escape clears and zooms out), saves screenshots, quits.
import { app, type BrowserWindow } from 'electron';
import type { AppData } from './core/appdata';
import { blocked } from './core/net-guard';
import { VERSION_LABEL } from './core/versions';

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const TREE_ROWS = "JSON.stringify([...document.querySelectorAll('.tree [role=treeitem]')].map((e) => e.title))";
const MAP_STATE =
  "(() => { const c = document.querySelector('canvas.honeycomb'); return c ? { scale: Number(c.dataset.scale), zoomedComb: Number(c.dataset.zoomedComb), hoverComb: Number(c.dataset.hoverComb), lit: Number(c.dataset.lit), combs: Number(c.dataset.combs), files: Number(c.dataset.files) } : null; })()";
const LEGEND = "JSON.stringify([...document.querySelectorAll('.hex-legend .hex-legend-name')].map((e) => e.textContent))";
const PREVIEW =
  "(() => { const p = document.querySelector('aside.preview'); return { title: p?.querySelector('.preview-title')?.innerText ?? '', body: (p?.querySelector('.preview-body')?.innerText ?? '').slice(0, 300) }; })()";

export function runSmoke(win: BrowserWindow, appData: AppData): void {
  // A smoke window often sits behind other windows: keep animation frames (and rAF-aligned pointer events) running.
  win.webContents.setBackgroundThrottling(false);
  // R5 fix: the smoke drives the pointer with synthetic input events. A REAL mouse resting over this window (the user's own, while the check runs) also hovers sections and
  // fought the test ("probe comb 2, pointer landed on comb 26", comb 26 already lit before the test moved anything). In smoke mode the window ignores the real mouse.
  win.setIgnoreMouseEvents(true);
  win.webContents.once('did-finish-load', () => void drive(win, appData));
}

async function drive(win: BrowserWindow, appData: AppData): Promise<void> {
  const js = (code: string): Promise<any> => win.webContents.executeJavaScript(code); // eslint-disable-line @typescript-eslint/no-explicit-any
  const shot = async (name: string): Promise<void> => appData.writeAtomic(`ui-smoke/${name}`, (await win.webContents.capturePage()).toPNG());
  let result: Record<string, unknown>;
  try {
    await wait(800);
    const text = await js('document.body.innerText');
    const csp = await js("document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')?.content || ''");
    const api = await js('typeof window.hive + ":" + typeof window.require');
    result = { version: VERSION_LABEL, title: win.getTitle(), text, csp, api };

    // R12: wait for the whole-vault map, then click a real note hex.
    for (let i = 0; i < 180 && !(await js("document.querySelector('canvas.honeycomb')?.dataset.ready === '1'")); i++) await wait(500);
    await wait(800);
    const tabsBar = await js("!!document.querySelector('.switcher, nav[aria-label=\"Projects\"]')");
    const treeBefore = await js(TREE_ROWS);
    const before = await js(MAP_STATE);
    const legend = JSON.parse(await js(LEGEND));
    await shot('R12b-honeycomb-whole.png');
    let probe = await js('window.__hiveMapProbe ? window.__hiveMapProbe() : null');
    let hovered = null;
    let left = null;
    let after = null;
    let preview = null;
    let treeAfterClick = null;
    let out = null;
    let treeAfterEsc = null;
    let escVia = 'native';
    if (probe) {
      win.focus();
      win.webContents.focus();
      // R5 fix: the vault is live. When a file changes the map is laid out again and the section numbers shift, so a probe taken a moment earlier can point at another section
      // ("probe comb 2, pointer landed on comb 26"). Probe again right before the pointer moves and retry until the pointer really lands on the probed section.
      let x = Math.round(probe.x);
      let y = Math.round(probe.y);
      for (let attempt = 0; attempt < 4; attempt++) {
        probe = (await js('window.__hiveMapProbe ? window.__hiveMapProbe() : null')) ?? probe;
        x = Math.round(probe.x);
        y = Math.round(probe.y);
        win.webContents.sendInputEvent({ type: 'mouseMove', x, y });
        // hover and the number of lit hexes come from different animation frames: wait (up to 2 s) until both agree instead of reading them 400 ms after the move
        for (let i = 0; i < 20; i++) {
          await wait(100);
          hovered = await js(MAP_STATE);
          if (hovered?.hoverComb === probe.comb && hovered?.lit === probe.combSize) break;
        }
        if (hovered?.hoverComb === probe.comb) break;
      }
      win.webContents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
      win.webContents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
      await wait(1800);
      after = await js(MAP_STATE);
      preview = await js(PREVIEW);
      treeAfterClick = await js(TREE_ROWS);
      // Move the pointer off the map: the clicked section must stay selected (highlighted) without the hover.
      win.webContents.sendInputEvent({ type: 'mouseMove', x: 4, y: 4 });
      await wait(400);
      left = await js(MAP_STATE);
      await shot('R12b-honeycomb.png');
      win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
      win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
      await wait(900);
      out = await js(MAP_STATE);
      if (out?.zoomedComb !== -1) {
        // Native key events need OS focus, which a background smoke window may not have: send it as a DOM keydown.
        escVia = 'dom';
        await js("(document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
        await wait(900);
        out = await js(MAP_STATE);
      }
      treeAfterEsc = await js(TREE_ROWS);
    }
    result.r12 = { tabsBar, before, legend, probe, hovered, after, left, preview, out, escVia, treeRows: JSON.parse(treeBefore).length, treeSameAfterClick: treeBefore === treeAfterClick, treeSameAfterEsc: treeBefore === treeAfterEsc };
    result.blocked = blocked.length;
  } catch (err) {
    result = { error: String(err) };
  }
  console.log('SMOKE:' + JSON.stringify(result));
  app.quit();
}
