// Marks a finished build: dist/build-id.txt holds a hash of the built files. It is taken away when a build starts and written as
// its very last step, so a running Hive never offers to restart into a half written build (src/main/core/app-build.ts).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const STAMP = 'build-id.txt';
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

export function clearStamp(dir = dist) {
  fs.rmSync(path.join(dir, STAMP), { force: true });
}

export function writeStamp(dir = dist) {
  const hash = createHash('sha256');
  for (const part of ['main', 'preload', 'renderer']) {
    const files = fs.readdirSync(path.join(dir, part), { recursive: true, withFileTypes: true }).filter((e) => e.isFile());
    for (const f of files.map((e) => path.join(e.parentPath, e.name)).sort()) hash.update(path.relative(dir, f)).update(fs.readFileSync(f));
  }
  const id = hash.digest('hex').slice(0, 16);
  const tmp = path.join(dir, `${STAMP}.tmp`);
  fs.writeFileSync(tmp, id);
  fs.renameSync(tmp, path.join(dir, STAMP));
  return id;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log(`build ${writeStamp()}`);
