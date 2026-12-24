// V1.8.3: pane size limits and remembering, no picture bytes before the click, and the answers given from the card.
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as ro from '../../src/main/core/ro-fs';
import { readPicture } from '../../src/main/core/picture';
import { MAX_PICTURE_BYTES } from '../../src/main/core/picture-limits';
import { readPreview } from '../../src/main/core/preview';
import { LIMITS, MIN_MAP, defaults, limit, loadSizes, saveSizes } from '../../src/renderer/app/layout-sizes';
import { choose, dismiss, later, loadAnswers, none, saveAnswers, type SuggestItem } from '../../src/renderer/panes/suggest-state';

vi.mock('../../src/main/core/ro-fs', async (load) => {
  const real = await load<typeof import('../../src/main/core/ro-fs')>();
  return { ...real, readFile: vi.fn(real.readFile), readText: vi.fn(real.readText), readRange: vi.fn(real.readRange) };
});

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  vi.clearAllMocks();
});

describe('pane sizes', () => {
  it('keeps each size inside its limits and leaves room for the map', () => {
    expect(limit('side', 50, 1600)).toBe(LIMITS.side[0]);
    expect(limit('right', 5000, 2400)).toBe(LIMITS.right[1]);
    expect(limit('right', 540, 1100, 286)).toBe(1100 - 286 - MIN_MAP - 48);
    expect(limit('status', 0.99, 1600)).toBe(LIMITS.status[1]);
  });
  it('remembers them and ignores what is not a size', () => {
    expect(loadSizes()).toEqual(defaults());
    saveSizes({ side: 300, right: null, status: 0.5 });
    expect(loadSizes()).toEqual({ side: 300, right: null, status: 0.5 });
    localStorage.setItem('hive.layout', '{"side":"wide","right":9999}');
    expect(loadSizes()).toEqual({ side: null, right: LIMITS.right[1], status: null });
  });
});

describe('pictures', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-pic-'));
  fs.writeFileSync(path.join(root, 'a.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  fs.writeFileSync(path.join(root, 'big.png'), Buffer.alloc(MAX_PICTURE_BYTES + 1));

  it('reads no bytes until the picture is asked for', async () => {
    expect((await readPreview(root, 'a.svg')).kind).toBe('image');
    for (const read of [ro.readFile, ro.readText, ro.readRange]) expect(read).not.toHaveBeenCalled();
    expect((await readPicture(root, 'a.svg')).url).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(ro.readFile).toHaveBeenCalledTimes(1);
  });
  it('says so for too large, missing and outside files', async () => {
    expect((await readPicture(root, 'big.png')).error).toMatch(/too large/);
    expect((await readPicture(root, 'gone.png')).error).toMatch(/could not be read/);
    expect((await readPicture(root, '../x.png')).error).toMatch(/outside/);
    expect(ro.readFile).not.toHaveBeenCalled();
  });
});

describe('the card answers', () => {
  const item: SuggestItem = { key: 'k', kind: 'issue', rel: 'a.md', noticed: 'n', why: 'w', role: 'Debugger', queued: false };
  it('Later and Dismiss take it off the card and are remembered', () => {
    for (const next of [later(none(), 'k', Date.now()), dismiss(none(), 'k')]) {
      saveAnswers(next);
      expect(choose([item], loadAnswers(), Date.now()).waiting).toEqual([]);
    }
  });
  it('a sent one no longer waits', () => {
    expect(choose([{ ...item, queued: true }], none(), Date.now())).toEqual({ waiting: [], queued: [{ ...item, queued: true }] });
  });
});
