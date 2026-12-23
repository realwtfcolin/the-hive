// The one delete: only strictly inside <vault>/_to_delete. Temp fixtures only; the "Recycle Bin" is a list.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { contents, deleteFromTrash, inspect, type Bin } from '../../src/main/core/trash-delete';

let base = '';
let vault = '';
let outside = '';
let binned: string[] = [];
const bin: Bin = { trashItem: async (p) => void (binned.push(p), fs.rmSync(p, { recursive: true, force: true })) };
const put = (root: string, rel: string, text = 'x'): void => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
};

beforeEach(() => {
  base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'trash-')));
  vault = path.join(base, 'vault');
  outside = path.join(base, 'outside');
  binned = [];
  put(vault, '_to_delete/a.md', 'abc');
  put(vault, '_to_delete/dir/sub/b.md', 'de');
  put(vault, 'keep.md');
  put(vault, 'Projects/_to_delete/c.md');
  put(outside, 'precious.md');
});
afterEach(() => fs.rmSync(base, { recursive: true, force: true }));

describe('delete inside _to_delete', () => {
  it('counts what would go', async () => {
    expect(await inspect(vault, '_to_delete/dir')).toEqual({ rel: '_to_delete/dir', dir: true, files: 1, folders: 2, bytes: 2 });
  });

  it('empties the contents and keeps the folder', async () => {
    const out = await deleteFromTrash(vault, await contents(vault), bin);
    expect(out.map((o) => o.ok)).toEqual([true, true]);
    expect(fs.readdirSync(path.join(vault, '_to_delete'))).toEqual([]);
  });

  it('refuses everything outside', async () => {
    const bad = [
      '_to_delete', '_to_delete/', 'keep.md', 'Projects/_to_delete/c.md', '_to_delete/../keep.md', '_to_delete/./a.md', '_to_delete/dir/../../keep.md',
      '_to_delete\\..\\keep.md', '_to_delete/.. /keep.md', path.join(vault, '_to_delete', 'a.md'), 'D:/_to_delete/a.md', '//server/share/a.md', '/_to_delete/a.md', '_to_delete/a.md:stream',
    ];
    const out = await deleteFromTrash(vault, bad, bin);
    expect(out.filter((o) => o.ok)).toEqual([]);
    expect(binned).toEqual([]);
  });

  it('refuses a junction, what lies behind it, and a folder that holds one', async () => {
    fs.symlinkSync(outside, path.join(vault, '_to_delete', 'jump'), 'junction');
    fs.symlinkSync(outside, path.join(vault, '_to_delete', 'dir', 'sub', 'jump'), 'junction');
    const out = await deleteFromTrash(vault, ['_to_delete/jump', '_to_delete/jump/precious.md', '_to_delete/dir'], bin);
    expect(out.filter((o) => o.ok)).toEqual([]);
    expect(binned).toEqual([]);
    expect(fs.existsSync(path.join(outside, 'precious.md'))).toBe(true);
  });

  it('refuses everything when _to_delete itself became a junction', async () => {
    fs.rmSync(path.join(vault, '_to_delete'), { recursive: true });
    fs.symlinkSync(outside, path.join(vault, '_to_delete'), 'junction');
    await expect(contents(vault)).rejects.toThrow();
    expect((await deleteFromTrash(vault, ['_to_delete/precious.md'], bin))[0].ok).toBe(false);
    expect(binned).toEqual([]);
  });

  it('reports each failure and goes on', async () => {
    const out = await deleteFromTrash(vault, ['_to_delete/gone.md', '_to_delete/a.md'], bin);
    expect(out.map((o) => o.ok)).toEqual([false, true]);
    expect(binned).toEqual([path.join(vault, '_to_delete', 'a.md')]);
  });
});
