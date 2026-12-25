// V1.9.12: draws build/icon.svg with Electron at every icon size and writes build/icon.ico (and dist/icon.ico for the window).
// Run by `npm run build` in Node, which starts this same file in Electron.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ICON_SIZES = [16, 24, 32, 48, 64, 128, 256];

const self = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(self), '..');

/** An .ico file with one PNG per size. */
export function toIco(images) {
  const head = Buffer.alloc(6 + images.length * 16);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, png }, i) => {
    const at = 6 + i * 16;
    head[at] = size % 256; // 0 means 256
    head[at + 1] = size % 256;
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(png.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.png)]);
}

export function readIco(ico) {
  return Array.from({ length: ico.readUInt16LE(4) }, (_, i) => {
    const at = 6 + i * 16;
    const start = ico.readUInt32LE(at + 12);
    return { size: ico[at] || 256, png: ico.subarray(start, start + ico.readUInt32LE(at + 8)) };
  });
}

async function draw(electron) {
  const { app, BrowserWindow } = electron;
  const win = new BrowserWindow({ show: false });
  await win.loadURL('data:text/html,<meta charset="utf-8">');
  const svg = `data:image/svg+xml;base64,${fs.readFileSync(path.join(root, 'build', 'icon.svg')).toString('base64')}`;
  const urls = await win.webContents.executeJavaScript(`new Promise((done, fail) => {
    const img = new Image();
    img.onerror = () => fail(new Error('icon.svg cannot be drawn'));
    img.onload = () => done(${JSON.stringify(ICON_SIZES)}.map((s) => {
      const c = document.createElement('canvas');
      c.width = c.height = s;
      c.getContext('2d').drawImage(img, 0, 0, s, s);
      return c.toDataURL('image/png');
    }));
    img.src = ${JSON.stringify(svg)};
  })`);
  const ico = toIco(urls.map((url, i) => ({ size: ICON_SIZES[i], png: Buffer.from(url.slice(url.indexOf(',') + 1), 'base64') })));
  for (const dir of ['build', 'dist']) {
    fs.mkdirSync(path.join(root, dir), { recursive: true });
    fs.writeFileSync(path.join(root, dir, 'icon.ico'), ico);
  }
  console.log(`icon.ico: ${ICON_SIZES.join(', ')} px`);
  app.quit();
}

if (process.versions.electron) {
  // No top-level await here: Electron is not ready until this module has finished loading.
  void import('electron').then(({ default: electron }) => {
    const data = fs.mkdtempSync(path.join(os.tmpdir(), 'the-hive-icon-'));
    electron.app.setPath('userData', data);
    electron.app.on('quit', () => {
      try { fs.rmSync(data, { recursive: true, force: true }); } catch { /* Chromium may still hold a file; it is in the temp folder */ }
    });
    electron.app.whenReady().then(() => draw(electron)).catch((e) => {
      console.error(e);
      electron.app.exit(1);
    });
  });
} else if (process.argv[1] && path.resolve(process.argv[1]) === self) {
  const electronPath = createRequire(import.meta.url)('electron');
  const run = spawnSync(electronPath, [self], { cwd: root, stdio: 'inherit', timeout: 60000 });
  process.exit(run.status ?? 1);
}
