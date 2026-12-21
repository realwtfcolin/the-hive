import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { AppData, insideDataDir, resolveDataDir } from '../../src/main/core/appdata';
import { readText } from '../../src/main/core/ro-fs';
import { isAllowedUrl } from '../../src/main/core/net-guard';
import { APP_VERSION, VERSION_LABEL } from '../../src/main/core/versions';
import pkg from '../../package.json';

describe('appdata', () => {
  it('honours THE_HIVE_DATA_DIR', () => {
    expect(resolveDataDir({ THE_HIVE_DATA_DIR: 'C:\\x\\data' } as any)).toBe(path.resolve('C:\\x\\data'));
  });
  it('rejects paths that escape or are absolute', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ad-'));
    expect(() => insideDataDir(d, '../evil.txt')).toThrow();
    expect(() => insideDataDir(d, path.resolve(d, '..', 'e.txt'))).toThrow();
    expect(() => insideDataDir(d, 'ok/a.json')).not.toThrow();
    fs.rmSync(d, { recursive: true, force: true });
  });
  it('writes atomically and reads back', async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ad-'));
    const a = new AppData(d);
    await a.writeAtomic('settings.json', '{"a":1}');
    expect(await a.readText('settings.json')).toBe('{"a":1}');
    expect(await a.readText('missing.json')).toBeNull();
    expect(fs.readdirSync(d).filter((n) => n.includes('.tmp-'))).toEqual([]);
    fs.rmSync(d, { recursive: true, force: true });
  });
});

describe('ro-fs', () => {
  it('strips BOM and truncates at the cap', async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ro-'));
    const f = path.join(d, 'a.md');
    fs.writeFileSync(f, '\uFEFFhello');
    expect((await readText(f)).text).toBe('hello');
    const r = await readText(f, 2);
    expect(r.truncated).toBe(true);
    fs.rmSync(d, { recursive: true, force: true });
  });
});

describe('no network', () => {
  it('allows local schemes only', () => {
    expect(isAllowedUrl('file:///C:/a.html')).toBe(true);
    expect(isAllowedUrl('data:text/plain,hi')).toBe(true);
    expect(isAllowedUrl('http://example.com')).toBe(false);
    expect(isAllowedUrl('https://example.com')).toBe(false);
    expect(isAllowedUrl('ws://localhost:1')).toBe(false);
  });
  it('index.html has a CSP with connect-src none', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '../../src/renderer/index.html'), 'utf8');
    expect(html).toContain("connect-src 'none'");
  });
});

describe('version', () => {
  it('has one version: package.json equals APP_VERSION', () => {
    expect(APP_VERSION).toBe(pkg.version);
    expect(VERSION_LABEL).toBe(`V${pkg.version}`);
  });
});
