import { app } from 'electron';
import { AppData } from './core/appdata';
import { VERSION_LABEL } from './core/versions';
import { blocked } from './core/net-guard';
import { registerIpc } from './ipc';
import { createMainWindow, installNetworkBlock } from './window';

const appData = new AppData();

app.whenReady().then(async () => {
  await appData.ensure();
  installNetworkBlock();
  registerIpc(appData);
  const win = createMainWindow();

  // Smoke mode (scripts/smoke.mjs): report what the window really shows, then quit.
  if (process.env.THE_HIVE_SMOKE === '1') {
    win.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        try {
          const text = await win.webContents.executeJavaScript('document.body.innerText');
          const csp = await win.webContents.executeJavaScript(
            "document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')?.content || ''",
          );
          const api = await win.webContents.executeJavaScript('typeof window.hive + ":" + typeof window.require');
          console.log('SMOKE:' + JSON.stringify({ version: VERSION_LABEL, title: win.getTitle(), text, csp, api, blocked: blocked.length }));
        } catch (err) {
          console.log('SMOKE:' + JSON.stringify({ error: String(err) }));
        }
        app.quit();
      }, 800);
    });
  }
});

app.on('window-all-closed', () => app.quit());
