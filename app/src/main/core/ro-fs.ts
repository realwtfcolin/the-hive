// The ONLY door to watched folders. Read-only by construction: no write API is exported.
// Adding a write-capable function here is a bug; tests/unit/guard.test.ts and ro-fs.test.ts fail if you do.
import * as fs from 'node:fs';
import * as fsp from 'node:fs/promises';

export const MAX_TEXT_BYTES = 256 * 1024;

export interface TextRead {
  text: string;
  truncated: boolean;
  size: number;
}

export const readFile = (p: string): Promise<Buffer> => fsp.readFile(p);

/** Reads up to maxBytes of a file as UTF-8 (BOM stripped). Never loads more than maxBytes into memory. */
export async function readText(p: string, maxBytes: number = MAX_TEXT_BYTES): Promise<TextRead> {
  const handle = await fsp.open(p, 'r');
  try {
    const { size } = await handle.stat();
    const len = Math.min(size, maxBytes);
    const buf = Buffer.alloc(len);
    const { bytesRead } = await handle.read(buf, 0, len, 0);
    let text = buf.subarray(0, bytesRead).toString('utf8');
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    return { text, truncated: size > maxBytes, size };
  } finally {
    await handle.close();
  }
}

/** Reads `length` bytes from `from` on (fewer at the end of the file). */
export async function readRange(p: string, from: number, length: number): Promise<Buffer> {
  const handle = await fsp.open(p, 'r');
  try {
    const buf = Buffer.alloc(length);
    const { bytesRead } = await handle.read(buf, 0, length, from);
    return buf.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

export const readdir = (p: string): Promise<fs.Dirent[]> => fsp.readdir(p, { withFileTypes: true });
export const stat = (p: string): Promise<fs.Stats> => fsp.stat(p);
export const lstat = (p: string): Promise<fs.Stats> => fsp.lstat(p);

export const realpath = (p: string): Promise<string> => fsp.realpath(p);

export async function exists(p: string): Promise<boolean> {
  try {
    await fsp.stat(p);
    return true;
  } catch {
    return false;
  }
}

export const watch = (p: string, opts: { recursive?: boolean }, cb: fs.WatchListener<string>): fs.FSWatcher =>
  fs.watch(p, { recursive: opts.recursive === true, persistent: false }, cb);
