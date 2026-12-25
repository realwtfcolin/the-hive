// Drives the MCP server the way Claude Code does: a separate node process, one JSON message per line.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { spawn, type ChildProcess } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-mcp-'));
const [root, outside, home] = ['vault', 'outside', 'home'].map((d) => path.join(tmp, d));
const KEY = `sk-${'a1B2c3D4'.repeat(4)}`;
const put = (base: string, rel: string, text: string): void => {
  fs.mkdirSync(path.dirname(path.join(base, rel)), { recursive: true });
  fs.writeFileSync(path.join(base, rel), text);
};
let child: ChildProcess;
let id = 0;
const waiting = new Map<number, (m: any) => void>(); // eslint-disable-line @typescript-eslint/no-explicit-any
const loose: any[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
let all = ''; // everything the server ever said
const ask = (method: string, params: object = {}): Promise<any> => // eslint-disable-line @typescript-eslint/no-explicit-any
  new Promise((done) => {
    waiting.set(++id, done);
    child.stdin!.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  });
const call = async (name: string, args: object = {}): Promise<{ text: string; bad: boolean }> => {
  const { result } = await ask('tools/call', { name, arguments: args });
  return { text: result.content[0].text, bad: !!result.isError };
};

beforeAll(async () => {
  put(root, 'a/one.md', '# One\nSee [[two]] and [[nowhere]].\nThe honey recipe is here. ![[sub/photo.png]]\n');
  put(root, 'sub/photo.png', 'picture'); // an embed of it is not a broken link
  put(root, 'two.md', `---\ntitle: Two\n---\nBack to [[one]]. The api key for honey: ${KEY} is private.\n`);
  put(root, 'lonely.md', 'Nobody links here. honey\n');
  put(root, 'broken.md', '---\ntitle ohne doppelpunkt\n---\n[[two]]\n');
  put(root, '.env', 'PLAIN_THING=honey-in-env\n');
  for (const d of ['_to_delete', 'node_modules/x', '.git']) put(root, `${d}/hidden-place.md`, 'honey in a skipped folder');
  put(outside, 'secret-plan.md', 'honey outside the vault');
  fs.symlinkSync(outside, path.join(root, 'way-out'), 'junction');
  put(home, '.claude/CLAUDE.md', 'x'.repeat(400));
  for (let i = 0; i < 300; i++) put(root, `many/a rather long file name to fill the answer ${i}.md`, `[[one]] filler ${'word '.repeat(20)}`);
  const file = path.join(tmp, 'server.js');
  await build({ entryPoints: [path.resolve(__dirname, '../../src/mcp/server.ts')], outfile: file, bundle: true, platform: 'node', format: 'cjs', logLevel: 'silent' });
  child = spawn(process.execPath, [file, '--root', root], { env: { ...process.env, USERPROFILE: home, HOME: home }, stdio: ['pipe', 'pipe', 'inherit'] });
  let rest = '';
  child.stdout!.on('data', (d) => {
    all += d;
    const parts = (rest + d).split('\n');
    rest = parts.pop()!;
    for (const p of parts) {
      const m = JSON.parse(p); // nothing but JSON may be on stdout
      if (waiting.has(m.id)) waiting.get(m.id)!(m);
      else loose.push(m);
    }
  });
});
afterAll(async () => {
  child?.kill();
  await new Promise((r) => setTimeout(r, 200));
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe('MCP server (V1.5.0)', () => {
  it('shakes hands, lists five read-only tools and answers bad messages', async () => {
    const hi = await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
    expect([hi.result.protocolVersion, hi.result.serverInfo.name]).toEqual(['2025-06-18', 'the-hive']);
    expect((await ask('initialize', { protocolVersion: '1999-01-01' })).result.protocolVersion).toBe('2025-11-25');
    child.stdin!.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n{broken\n[]\n');
    const { tools } = (await ask('tools/list')).result;
    expect(tools.map((t: { name: string }) => t.name)).toEqual(['search', 'links', 'recent_changes', 'problems', 'context_cost']);
    expect(tools.every((t: { annotations: { readOnlyHint: boolean } }) => t.annotations.readOnlyHint)).toBe(true);
    expect(JSON.stringify(tools).length).toBeLessThan(2600); // this is sent in every session
    expect(loose.map((m) => m.error.code)).toEqual([-32700, -32600]);
    expect((await ask('nope')).error.code).toBe(-32601);
    expect((await ask('tools/call', { name: 'write_file' })).error.code).toBe(-32602);
  });

  it('searches with short snippets, without secrets or skipped folders', async () => {
    const { text } = await call('search', { query: 'honey' });
    expect(text).toMatch(/a\/one\.md: .*honey recipe/);
    expect(text).toContain('two.md: ');
    expect(text).toContain('[hidden]');
    expect(text).not.toMatch(/hidden-place|secret-plan|way-out|in-env/);
    expect((await call('search', { query: KEY.slice(0, 14) })).text).toBe('Nothing found.'); // not even by guessing
    expect((await call('search', { query: 'env' })).text).toBe('.env'); // its path only
    expect((await call('search', { query: 'honey', folder: 'a' })).text).toMatch(/^a\/one\.md[^\n]*$/);
  });

  it('gives links both ways, by name or path', async () => {
    const { text } = await call('links', { note: 'two' });
    expect(text).toMatch(/^two\.md\nLinked from \(2\):\n- a\/one\.md\n- broken\.md\nLinks to \(1\):\n- a\/one\.md$/);
    expect((await call('links', { note: 'a/one.md' })).text).toContain('Broken links (1):\n- nowhere');
  });

  it('refuses paths outside the vault, also through a link', async () => {
    for (const note of ['../outside/secret-plan.md', 'a/../../outside/secret-plan.md', path.join(outside, 'secret-plan.md'), '\\\\server\\share\\x.md', '/etc/passwd']) {
      const r = await call('links', { note });
      expect([note, r.bad, r.text]).toEqual([note, true, 'That path is outside the vault.']);
    }
    expect(await call('links', { note: 'way-out/secret-plan.md' })).toEqual({ bad: true, text: 'No such note in the vault.' });
    expect((await call('search', { query: 'x', folder: '..' })).bad).toBe(true);
    expect((await call('recent_changes', { folder: 'C:\\Windows' })).bad).toBe(true);
  });

  it('lists changes and problems, and sees new files at once', async () => {
    const old = new Date(Date.now() - 3 * 86_400_000);
    fs.utimesSync(path.join(root, 'lonely.md'), old, old);
    await new Promise((r) => setTimeout(r, 1100));
    const recent = (await call('recent_changes', { hours: 1, limit: 50 })).text;
    expect(recent).not.toContain('lonely.md');
    expect((await call('recent_changes', { hours: 100, folder: 'a' })).text).toBe('0m a/one.md');
    const { text } = await call('problems');
    expect(text.split('\n').sort()).toEqual(['frontmatter: broken.md', 'link: a/one.md:2 -> nowhere', 'orphan: lonely.md']);
    put(root, 'a/fresh.md', 'just made, pollen');
    await new Promise((r) => setTimeout(r, 1100));
    expect((await call('search', { query: 'pollen' })).text).toContain('a/fresh.md');
  });

  it('keeps answers short and refuses wrong arguments', async () => {
    const big = await call('search', { query: 'filler', limit: 9999 });
    expect(big.text.length).toBeLessThan(6100);
    expect(big.text).toMatch(/\(\+\d+ more\)$/);
    expect((await call('links', { note: 'one' })).text.length).toBeLessThan(6100);
    for (const args of [{}, { query: 5 }, { query: 'x'.repeat(600) }, { query: 'x', limit: -1 }]) expect((await call('search', args)).bad).toBe(true);
  });

  it('adds up what Claude loads', async () => {
    const { text } = await call('context_cost');
    expect(text).toContain('Every session: 100.');
    expect(text).toContain('100 / 0 instructions Global CLAUDE.md');
  });

  it('never let a secret or outside text through in all of this', () => {
    expect(all).not.toContain(KEY.slice(0, 12));
    expect(all).not.toMatch(/honey-in-env|outside the vault"?,? honey|honey outside|skipped folder/);
  });
});
