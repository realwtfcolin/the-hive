// The app's OWN storage. The only module allowed to write to disk, and only inside the data folder.
import * as fs from 'node:fs';
import * as fsp from 'node:fs/promises';
import * as path from 'node:path';

/** Data folder: THE_HIVE_DATA_DIR (used by every test), else %APPDATA%\The Hive. */
export function resolveDataDir(env: NodeJS.ProcessEnv = process.env): string {
  const override = env.THE_HIVE_DATA_DIR;
  if (override && override.trim()) return path.resolve(override);
  const base = env.APPDATA || path.join(env.USERPROFILE || '.', 'AppData', 'Roaming');
  return path.join(base, 'The Hive');
}

/** Resolves a relative path inside the data folder; throws on anything that would escape it. */
export function insideDataDir(dataDir: string, rel: string): string {
  if (!rel || path.isAbsolute(rel)) throw new Error(`appdata: path must be relative: ${rel}`);
  const root = path.resolve(dataDir);
  const target = path.resolve(root, rel);
  const back = path.relative(root, target);
  if (!back || back.startsWith('..') || path.isAbsolute(back)) throw new Error(`appdata: path escapes data folder: ${rel}`);
  return target;
}

export class AppData {
  constructor(readonly dir: string = resolveDataDir()) {}

  async ensure(): Promise<void> {
    await fsp.mkdir(this.dir, { recursive: true });
  }

  /** Atomic write: temp file in the same folder, then rename over the target. */
  async writeAtomic(rel: string, data: string | Uint8Array): Promise<void> {
    const target = insideDataDir(this.dir, rel);
    await fsp.mkdir(path.dirname(target), { recursive: true });
    const tmp = `${target}.tmp-${process.pid}-${Date.now()}`;
    try {
      await fsp.writeFile(tmp, data);
      await fsp.rename(tmp, target);
    } catch (err) {
      await fsp.rm(tmp, { force: true }).catch(() => undefined);
      throw err;
    }
  }

  async readText(rel: string): Promise<string | null> {
    try {
      return await fsp.readFile(insideDataDir(this.dir, rel), 'utf8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw err;
    }
  }

  async remove(rel: string): Promise<void> {
    await fsp.rm(insideDataDir(this.dir, rel), { force: true, recursive: true });
  }

  exists(rel: string): boolean {
    return fs.existsSync(insideDataDir(this.dir, rel));
  }
}
