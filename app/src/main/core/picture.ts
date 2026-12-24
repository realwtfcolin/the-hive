// V1.8.3: the bytes of one picture, read only after "Show picture" was clicked (read-only via ro-fs). The window gets a
// data: URL that it puts in an <img>, so an SVG is drawn as a picture and never runs.
import * as path from 'node:path';
import { safeResolve } from './preview';
import * as ro from './ro-fs';
import { MAX_PICTURE_BYTES, PICTURE_TYPES } from './picture-limits';

export interface Picture {
  url?: string;
  error?: string;
}

export async function readPicture(root: string, rel: string): Promise<Picture> {
  const abs = safeResolve(root, rel);
  if (!abs) return { error: 'That path is outside this project.' };
  const type = PICTURE_TYPES[path.extname(abs).toLowerCase()];
  if (!type) return { error: 'This is not a picture.' };
  try {
    const st = await ro.stat(abs);
    if (st.size > MAX_PICTURE_BYTES) return { error: 'This picture is too large to show here.' };
    const inside = path.relative(await ro.realpath(root), await ro.realpath(abs));
    if (inside.startsWith('..') || path.isAbsolute(inside)) return { error: 'That path is outside this project.' };
    const bytes = await ro.readFile(abs);
    if (bytes.length > MAX_PICTURE_BYTES) return { error: 'This picture is too large to show here.' };
    return { url: `data:${type};base64,${bytes.toString('base64')}` };
  } catch {
    return { error: 'This picture could not be read.' };
  }
}
