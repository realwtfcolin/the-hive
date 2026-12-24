// Bundles the Electron main process and the sandboxed preload with esbuild (a Vite dependency).
import { build } from 'esbuild';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { clearStamp } from './build-stamp.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const common = { bundle: true, platform: 'node', format: 'cjs', target: 'node22', external: ['electron'], logLevel: 'info' };

// Bundled UI font (Inter variable, SIL OFL 1.1). Vendored once from the Network Dashboard's local copy
// (no network allowed); after that the file lives in src/renderer/design/fonts and this is a no-op.
const fontName = 'inter-latin-wght-normal.woff2';
const fontDst = path.join(root, 'src/renderer/design/fonts', fontName);
const fontSrc = path.resolve(root, '../../Network Dashboard/src/ui/fonts', fontName);
if (!fs.existsSync(fontDst)) {
  if (!fs.existsSync(fontSrc)) throw new Error(`Missing bundled font ${fontName}: place it in src/renderer/design/fonts`);
  fs.mkdirSync(path.dirname(fontDst), { recursive: true });
  fs.copyFileSync(fontSrc, fontDst);
  console.log(`vendored font ${fontName}`);
}

clearStamp(); // from here until the end of `npm run build` the build counts as half written
await build({ ...common, entryPoints: [path.join(root, 'src/main/index.ts')], outfile: path.join(root, 'dist/main/index.js') });
await build({ ...common, entryPoints: [path.join(root, 'src/main/health-worker.ts')], outfile: path.join(root, 'dist/main/health-worker.js') });
await build({ ...common, entryPoints: [path.join(root, 'src/main/usage-worker.ts')], outfile: path.join(root, 'dist/main/usage-worker.js') });
await build({ ...common, entryPoints: [path.join(root, 'src/preload/index.ts')], outfile: path.join(root, 'dist/preload/index.js') });
await build({ ...common, entryPoints: [path.join(root, 'src/mcp/server.ts')], outfile: path.join(root, 'dist/mcp/server.js') });
