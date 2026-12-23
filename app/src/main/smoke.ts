// Smoke mode (scripts/smoke.mjs): reports what the real window shows, drives the R12b honeycomb checks
// (hover a section -> whole section lit; click -> selected, map zooms, preview shows the note; selection stays when
// the pointer leaves; tree unchanged; Escape clears and zooms out), saves screenshots, quits.
import { app, type BrowserWindow } from 'electron';
import type { AppData } from './core/appdata';
import { readFile } from './core/ro-fs';
import { blocked } from './core/net-guard';
import { VERSION_LABEL } from './core/versions';

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
/** Waits until something is true in the window, at most `most` ms: shorter than a fixed wait, and it does not fail on a slow moment. */
async function until(js: (code: string) => Promise<unknown>, code: string, most = 10_000): Promise<void> {
  for (const end = Date.now() + most; Date.now() < end && !(await js(code)); ) await wait(100);
}

const TREE_ROWS = "JSON.stringify([...document.querySelectorAll('.tree [role=treeitem]')].map((e) => e.title))";
const MAP_STATE =
  "(() => { const c = document.querySelector('canvas.honeycomb'); return c ? { scale: Number(c.dataset.scale), zoomedComb: Number(c.dataset.zoomedComb), hoverComb: Number(c.dataset.hoverComb), lit: Number(c.dataset.lit), combs: Number(c.dataset.combs), files: Number(c.dataset.files) } : null; })()";
const LEGEND = "JSON.stringify([...document.querySelectorAll('.hex-legend .hex-legend-name')].map((e) => e.textContent))";
const PREVIEW =
  "(() => { const p = document.querySelector('aside.preview'); return { title: p?.querySelector('.preview-title')?.innerText ?? '', body: (p?.querySelector('.preview-body')?.innerText ?? '').slice(0, 300) }; })()";

// R11: axe-core plus a keyboard-only pass (real key events, no mouse) over the running window.
const PANES = ['.toolbar', '.tree', '.view-toggle', '.map-tools', '.bee-buttons', '.hex-legend', '.status-now', 'aside.preview'];
const PANE_OF = `JSON.stringify(${JSON.stringify(PANES)}.find((s) => document.activeElement?.closest(s)) ?? null)`;
const DIALOG = "!!document.querySelector('[role=dialog]')";

async function accessibility(win: BrowserWindow, js: (code: string) => Promise<any>): Promise<Record<string, unknown>> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const key = async (keyCode: string): Promise<void> => {
    win.webContents.sendInputEvent({ type: 'keyDown', keyCode });
    if (keyCode === 'Enter') win.webContents.sendInputEvent({ type: 'char', keyCode: '\r' });
    win.webContents.sendInputEvent({ type: 'keyUp', keyCode });
    await wait(30);
  };
  await js((await readFile(process.env.THE_HIVE_AXE ?? '')).toString('utf8') + ';0');
  const axe = async (): Promise<string[]> =>
    js("axe.run(document).then((r) => r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id + ': ' + v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')))");

  win.focus();
  win.webContents.focus();
  const violations = await axe();
  await js('document.activeElement?.blur()');
  const reached = new Set<string>();
  for (let i = 0; i < 300 && reached.size < PANES.length; i++) {
    await key('Tab');
    const pane = JSON.parse(await js(PANE_OF)) as string | null;
    if (pane) reached.add(pane);
  }

  // Arrow keys in the tree open another row in the preview.
  const selected = "document.querySelector('.tree [aria-selected=true]')?.title ?? ''";
  await js("document.querySelector('.tree').focus()");
  await key('Home');
  await wait(200);
  const first = await js(selected);
  await key('Down');
  await wait(200);
  const second = await js(selected);

  // Settings: open with Enter, check it, close with Escape.
  await js("[...document.querySelectorAll('.toolbar button')].find((b) => b.textContent === 'Settings').focus()");
  await key('Enter');
  await wait(300);
  const opened = await js(DIALOG);
  violations.push(...(await axe()));
  await key('Escape');
  await wait(300);
  const closed = !(await js(DIALOG));

  return { violations, missed: PANES.filter((p) => !reached.has(p)), arrows: !!second && first !== second, settings: opened && closed };
}

export function runSmoke(win: BrowserWindow, appData: AppData): void {
  // A smoke window often sits behind other windows: keep animation frames (and rAF-aligned pointer events) running.
  win.webContents.setBackgroundThrottling(false);
  win.webContents.setAudioMuted(true); // nobody asked for sounds here
  // R5 fix: the smoke drives the pointer with synthetic input events. A REAL mouse resting over this window (the user's own, while the check runs) also hovers sections and
  // fought the test ("probe comb 2, pointer landed on comb 26", comb 26 already lit before the test moved anything). In smoke mode the window ignores the real mouse.
  win.setIgnoreMouseEvents(true);
  win.webContents.once('did-finish-load', () => void drive(win, appData));
}

/** V1.6.0: the cards of the bees, the queen and snap to action. Early in the check: after 45 seconds the made-up agents count as thinking. A change that
 * nobody claims brings a drone; it is only told to the window, nothing is written. */
async function statusAndSnap(win: BrowserWindow, js: (code: string) => Promise<any>, shot: (name: string) => Promise<void>): Promise<Record<string, unknown>> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const change = (path: string): void => win.webContents.send('changes:event', { kind: 'modified', path, time: Date.now(), source: 'live', diffAvailable: false });
  const snap = ".map-tools button[aria-pressed]";
  const state = async (): Promise<Record<string, unknown>> => {
    const s = await js("(() => { const { following, bees, queen } = window.__hiveMapState(); const c = document.querySelector('canvas.honeycomb'); return { following, queen, bees: bees.filter((b) => !b.leaving), w: c.clientWidth, h: c.clientHeight, scale: Number(c.dataset.scale) }; })()");
    return {
      following: s.following, scale: s.scale, queen: s.queen, inView: s.bees.length > 0 && s.bees.every((b: { sx: number; sy: number }) => b.sx > 0 && b.sy > 0 && b.sx < s.w && b.sy < s.h),
      saved: await js("localStorage.getItem('hive.snap')"), pressed: await js(`document.querySelector('${snap}').getAttribute('aria-pressed')`),
    };
  };
  change('Claude/Token Efficiency Rules.md');
  await until(js, "document.querySelectorAll('.status-card').length > 3");
  await wait(900); // it flies in
  const cards = await js("[...document.querySelectorAll('.status-card')].map((e) => e.innerText)");
  const share = await js("document.querySelector('.status-now').offsetHeight / document.querySelector('.right').offsetHeight");
  await shot(`${VERSION_LABEL}-status-now.png`);
  // the change above is somebody's edit: its row, or the closed folder, blinks
  await until(js, "!!document.querySelector('.tree-row.is-editing')");
  const blinking = await js("[...document.querySelectorAll('.tree-row.is-editing')].map((e) => e.title)");
  await shot(`${VERSION_LABEL}-tree-blink.png`); // at once: the blink starts lit
  // A window without system focus gets no focus events, so her card would stay empty: take the focus back first.
  win.focus();
  win.webContents.focus();
  await js("[...document.querySelectorAll('.bee-buttons button')].at(-1).focus()");
  await wait(500);
  const queen = await js("document.querySelector('.bee-card')?.innerText ?? ''");
  await shot(`${VERSION_LABEL}-queen.png`);
  await js('document.activeElement?.blur()');
  const offFirst = (await state()).pressed === 'false';
  await js(`document.querySelector('${snap}').click()`);
  await wait(1300);
  let snapped = await state();
  for (let i = 0; i < 10 && !snapped.inView; i++) { // live changes bring new bees that are still flying in
    await wait(300);
    snapped = await state();
  }
  await shot(`${VERSION_LABEL}-snap-on.png`);
  await js("document.querySelector('canvas.honeycomb').dispatchEvent(new WheelEvent('wheel', { deltaY: -40, clientX: 700, clientY: 400, bubbles: true, cancelable: true }))");
  await wait(300);
  const byHand = await state();
  change('Claude/Claude Home.md'); // the session has this one in hand: no second drone
  change('Claude/Vault Guide.md');
  await until(js, "!!document.querySelector('.status-card[title=\"Claude/Vault Guide.md\"]')");
  await js("[...document.querySelectorAll('.status-card')].at(-1).click()");
  await wait(1500);
  const went = (await state()).scale;
  await shot(`${VERSION_LABEL}-bees-near.png`);
  await js("window.__hiveMapCarry('Claude/Claude Home.md', 'Claude/Vault Guide.md')"); // drawing only; nothing is moved
  await wait(1400); // the cell is in the air
  const carrying = await js('window.__hiveMapState().carrying');
  await shot(`${VERSION_LABEL}-bee-carrying.png`);
  await until(js, '!window.__hiveMapState().carrying');
  const carried = !(await js('window.__hiveMapState().carrying'));
  await js("window.__hiveMapBuild('Claude/Vault Guide.md')"); // as if it were new; nothing is written
  await wait(1700); // she has arrived and is drawing the walls
  // only the demo cell counts: the live vault can gain files mid-run, and she builds those too
  const site = "window.__hiveMapState().sites.includes('Claude/Vault Guide.md')";
  const building = await js(site);
  await shot(`${VERSION_LABEL}-queen-building.png`);
  await until(js, `!${site}`);
  const built = !(await js(site));
  await js("document.querySelector('.map-tools [aria-label=\"Fit the whole hive in view\"]').click()");
  await wait(1200);
  await shot(`${VERSION_LABEL}-labels-far.png`);
  await js('window.__hiveMapIdle(true)'); // as if nothing were worked on
  await js(`document.querySelector('${snap}').click()`);
  await wait(4500);
  const laying = await js('window.__hiveMapState().queen.laying');
  await shot(`${VERSION_LABEL}-queen-laying.png`);
  await js(`document.querySelector('${snap}').click()`);
  // V1.7.0: the queen's suggestion, the list of all and the confirm (nothing is written: checks cannot queue).
  await js('window.__hiveMapIdle(true)');
  await until(js, "!!document.querySelector('.queen-mark')");
  await wait(600);
  const says = await js("(() => { const c = document.querySelector('.queen-says'); return { mark: !!document.querySelector('.queen-mark'), bubble: !!c && !c.classList.contains('is-folded'), text: c?.innerText.slice(0, 200) ?? '' }; })()");
  await shot(`${VERSION_LABEL}-suggest-bubble.png`);
  await js("document.querySelector('.queen-mark')?.click()");
  await wait(300);
  const suggested = await js("document.querySelectorAll('.says-list li').length");
  await shot(`${VERSION_LABEL}-suggest-list.png`);
  await js("document.querySelector('.says-list .chip.is-active')?.click()");
  await wait(400);
  const suggestLine = await js("document.querySelector('.confirm-lines')?.innerText ?? ''");
  await shot(`${VERSION_LABEL}-suggest-confirm.png`);
  await js("document.querySelector('.confirm-row .chip')?.click()");
  await wait(200);
  await js("document.querySelector('.says-list .confirm-row .chip')?.click()");
  await js('window.__hiveMapIdle(false)');
  await js("document.querySelector('.map-tools [aria-label=\"Fit the whole hive in view\"]').click()");
  await wait(1200);
  await js("document.querySelector('canvas.honeycomb').dispatchEvent(new WheelEvent('wheel', { deltaY: -450, clientX: 700, clientY: 400, bubbles: true, cancelable: true }))");
  await wait(600);
  await shot(`${VERSION_LABEL}-labels-near.png`);
  await js("document.querySelector('.map-tools [aria-label=\"Fit the whole hive in view\"]').click()");
  await wait(1200);
  return { carrying, carried, blinking, cards, share, queen,offFirst,snapped, byHand, went, building, built, laying, says, suggested, suggestLine };
}

/** V1.4.0: turn the wheel far out, use the fit button, open the heat map. */
async function zoomAndHeat(js: (code: string) => Promise<any>, shot: (name: string) => Promise<void>): Promise<Record<string, unknown>> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const scale = async (): Promise<number> => (await js(MAP_STATE)).scale;
  const press = (label: string): Promise<unknown> => js(`[...document.querySelectorAll('.map-tools button, .view-toggle button')].find((b) => (b.ariaLabel ?? b.textContent) === '${label}').click()`);
  const home = await scale();
  await js("{ const c = document.querySelector('canvas.honeycomb'); for (let i = 0; i < 60; i++) c.dispatchEvent(new WheelEvent('wheel', { deltaY: 400, clientX: 700, clientY: 300, bubbles: true, cancelable: true })); }");
  await wait(500);
  const far = await scale();
  await shot(`${VERSION_LABEL}-zoomed-out.png`);
  await press('Fit the whole hive in view');
  await wait(900);
  const fitted = await scale();
  await press('Heat map');
  await wait(1500);
  const legend = await js("document.querySelector('.heat-legend')?.innerText ?? ''");
  await shot(`${VERSION_LABEL}-heat-map.png`);
  await press('Hexes');
  await wait(300);
  return { home, far, fitted, legend };
}

/** V1.5.0: the card of a bee (by keyboard) and the two views. Never asks for a fix: that would write to the real vault. */
async function beesAndPanels(win: BrowserWindow, js: (code: string) => Promise<any>, shot: (name: string) => Promise<void>): Promise<Record<string, unknown>> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const press = (label: string): Promise<unknown> => js(`[...document.querySelectorAll('.view-toggle button')].find((b) => b.textContent === '${label}').click()`);
  win.focus(); // without system focus the button gets no focus event and her card stays empty
  win.webContents.focus();
  await js("document.querySelector('.bee-buttons button')?.focus()");
  await wait(700);
  const card = await js("document.querySelector('.bee-card')?.innerText ?? ''");
  await shot(`${VERSION_LABEL}-bee-card.png`);
  await js('document.activeElement?.blur()');
  await press('Context');
  await wait(1500);
  const cost = await js("document.querySelector('.panel-view')?.innerText.slice(0, 400) ?? ''");
  await js("document.querySelector('.place-1 button')?.click()");
  await wait(1200);
  const read = await js("document.querySelector('aside.preview .md-pre')?.innerText.length ?? 0");
  await shot(`${VERSION_LABEL}-podium-every-session.png`);
  const places = await js("[...document.querySelectorAll('.panel-group')].map((g) => [g.querySelectorAll('.place').length, g.querySelectorAll('.runner').length])");
  await js("document.querySelectorAll('.panel-group')[1]?.scrollIntoView()");
  await wait(500);
  await shot(`${VERSION_LABEL}-podium-when-used.png`);
  await js("{ const b = [...document.querySelectorAll('.ranking-more')].at(-1); b?.focus(); b?.click(); }");
  await wait(600);
  const more = await js("[document.querySelectorAll('.cost-more .cost-row').length, document.querySelector('.cost-more').contains(document.activeElement)]");
  await shot(`${VERSION_LABEL}-podium-more.png`);
  await js("document.querySelector('.cost-more .chip').click()");
  await wait(200);
  const shut = await js("!document.querySelector('.cost-more') && document.activeElement.className.includes('ranking-more')");
  await press('Problems');
  await until(js, "!!document.querySelector('.panel-group, .panel-none')"); // none = the vault has no problems now
  await wait(200);
  const problems = await js("document.querySelector('.panel-view')?.innerText.slice(0, 400) ?? ''");
  await js("document.querySelector('.panel-group-head input')?.click()");
  await wait(200);
  const all = await js("(() => { const g = document.querySelector('.panel-group'); return { shown: !!g, free: g?.querySelectorAll('li input:not(:disabled)').length ?? 0, on: g?.querySelectorAll('li input:checked').length ?? 0 }; })()");
  await shot(`${VERSION_LABEL}-problems.png`);
  const refused = await js('window.hive.projects().then((l) => window.hive.queueFix((l.find((p) => p.kind === "vault") ?? l[0]).id, [], [])).then((r) => r.ok === false)');
  await press('Hexes');
  await wait(300);
  return { card, cost, places, more, shut, read, problems, all, refused };
}

/** V1.7.1: the Delete buttons and the confirm. Never confirms (and checks cannot delete). An empty _to_delete shows "Nothing to delete". */
async function trashDelete(js: (code: string) => Promise<any>, shot: (name: string) => Promise<void>): Promise<Record<string, unknown>> { // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!(await js("!!document.querySelector('.tree-row[title=\"_to_delete\"]')"))) return { none: true };
  await js("document.querySelector('.tree-row[title=\"_to_delete\"]').click()"); // selects it (and folds or unfolds it)
  await wait(300);
  if (!(await js("!!document.querySelector('.tree-row[title^=\"_to_delete/\"]')"))) await js("document.querySelector('.tree-row[title=\"_to_delete\"]').click()");
  await wait(600);
  const buttons = await js("({ tree: document.querySelectorAll('.tree-delete').length, preview: document.querySelector('aside.preview .chip-delete')?.textContent ?? '', map: document.querySelector('.map-delete .chip-delete')?.textContent ?? '' })");
  await shot(`${VERSION_LABEL}-delete-button.png`);
  await js("document.querySelector('aside.preview .chip-delete')?.click()");
  await until(js, "!!document.querySelector('.confirm-delete')");
  await wait(400);
  const confirm = await js("({ text: document.querySelector('.confirm-delete')?.innerText.slice(0, 300) ?? '', safe: /^(Cancel|Close)$/.test(document.activeElement?.textContent ?? '') })");
  await shot(`${VERSION_LABEL}-delete-confirm.png`);
  await js("document.querySelector('.confirm-delete .confirm-row .chip')?.click()");
  await wait(200);
  return { buttons, confirm, shut: await js("!document.querySelector('.confirm-delete')") };
}

/** V1.5.1: refresh by button and F5 without reloading the window, full screen by F11 and button. */
async function topBar(win: BrowserWindow, js: (code: string) => Promise<any>, shot: (name: string) => Promise<void>): Promise<Record<string, unknown>> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const key = (keyCode: string): void => {
    win.webContents.sendInputEvent({ type: 'keyDown', keyCode });
    win.webContents.sendInputEvent({ type: 'keyUp', keyCode });
  };
  const press = (label: string): Promise<unknown> => js(`document.querySelector('.bar-btns [aria-label="${label}"]').click()`);
  const note = (): Promise<string> => js("document.querySelector('.refresh-note').textContent");
  const escaped = win.isFullScreen(); // Escape was pressed before this
  await js('window.__same = true');
  await press('Refresh');
  await wait(100);
  const busy = await js("document.querySelector('.bar-btns [aria-label=Refresh]').getAttribute('aria-busy')");
  await wait(1800);
  const byButton = await note();
  await shot(`${VERSION_LABEL}-topbar.png`);
  await wait(3500);
  const cleared = await note();
  win.focus(); // a key sent to a window without system focus is lost
  win.webContents.focus();
  key('F5');
  await wait(1800);
  const byKey = await note();
  key('F11');
  await wait(1200);
  await shot(`${VERSION_LABEL}-windowed.png`);
  const off = { full: win.isFullScreen(), bar: await js("document.querySelector('.toolbar').getBoundingClientRect().top === 0 && getComputedStyle(document.querySelector('.toolbar')).getPropertyValue('-webkit-app-region') === 'drag'"), room: await js('innerWidth - document.querySelector(".bar-btns").getBoundingClientRect().right'), button: await js("document.querySelector('.bar-btns button:last-child').ariaLabel") };
  await press('Full screen');
  await wait(1200);
  const on = { full: win.isFullScreen(), button: await js("document.querySelector('.bar-btns button:last-child').ariaLabel") };
  const dashboard = await js("(() => { const b = document.querySelector('.brand-version + .dash-btn'); return !!b && b.title.length > 0 && b.tabIndex === 0 && b.getBoundingClientRect().width > 0; })()");
  return { dashboard, restart: await js("!!document.querySelector('.restart-btn')"), escaped, busy, byButton, cleared, byKey, off, on, same: await js('window.__same === true') };
}

async function drive(win: BrowserWindow, appData: AppData): Promise<void> {
  const js = (code: string): Promise<any> => // eslint-disable-line @typescript-eslint/no-explicit-any
    win.webContents.executeJavaScript(code).catch((e: unknown) => {
      throw new Error(`${String(e)} In: ${code.slice(0, 160)}`);
    });
  const shot = async (name: string): Promise<void> => appData.writeAtomic(`ui-smoke/${name}`, (await win.webContents.capturePage()).toPNG());
  let result: Record<string, unknown>;
  try {
    await wait(800);
    const text = await js('document.body.innerText');
    const csp = await js("document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')?.content || ''");
    const api = await js('typeof window.hive + ":" + typeof window.require');
    const full = win.isFullScreen();
    result = { full, version: VERSION_LABEL, title: win.getTitle(), text, csp, api };

    // R12: wait for the whole-vault map, then click a real note hex.
    for (let i = 0; i < 180 && !(await js("document.querySelector('canvas.honeycomb')?.dataset.ready === '1'")); i++) await wait(500);
    await wait(800);
    const tabsBar = await js("!!document.querySelector('.switcher, nav[aria-label=\"Projects\"]')");
    const treeBefore = await js(TREE_ROWS);
    const before = await js(MAP_STATE);
    const legend = JSON.parse(await js(LEGEND));
    const bees = await js("document.querySelector('.bee-count.on')?.innerText.trim() ?? ''");
    await shot(`${VERSION_LABEL}-honeycomb-whole.png`);
    const v16 = await statusAndSnap(win, js, shot);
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
      await shot(`${VERSION_LABEL}-honeycomb-zoomed.png`);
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
    result.r12 = { v16, v14: await zoomAndHeat(js, shot), v15: await beesAndPanels(win, js, shot), tabsBar, before, legend, bees, probe, hovered, after, left, preview, out, escVia, treeRows: JSON.parse(treeBefore).length, treeSameAfterClick: treeBefore === treeAfterClick, treeSameAfterEsc: treeBefore === treeAfterEsc };
    result.v171 = await trashDelete(js, shot);
    result.v151 = await topBar(win, js, shot);
    result.r11 = await accessibility(win, js);
    result.blocked = blocked.length;
  } catch (err) {
    result = { error: String(err) };
  }
  console.log('SMOKE:' + JSON.stringify(result));
  app.quit();
}
