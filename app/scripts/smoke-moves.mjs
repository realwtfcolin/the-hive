// V1.8.5: runs the built app on a temporary vault and really moves files there. Part of `npm run smoke`.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

// V1.8.6: only these screenshot names are ever touched: "V1.8.6-name.png" and the old "R12b-name.png".
const SHOT = /^(?:V(\d+)\.(\d+)\.(\d+)|R(\d+)(b?))-[A-Za-z0-9-]+\.png$/;

/** Keeps the two newest version sets of screenshots in `dir` and hands every older one to `move` (never deletes). */
export function tidyShots(dir, move, keep = 2) {
  const shots = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const m = e.isFile() && SHOT.exec(e.name);
    if (!m) continue;
    // The round sets (R12...) came before any version, so they sort below V0.0.0.
    const key = m[1] ? [+m[1], +m[2], +m[3]] : [-1, +m[4], m[5] ? 1 : 0];
    shots.push({ file: path.join(dir, e.name), key, set: key.join('.') });
  }
  const newest = [...new Map(shots.map((s) => [s.set, s.key]))].sort(([, a], [, b]) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2]);
  const kept = new Set(newest.slice(0, keep).map(([set]) => set));
  const done = { moved: 0, bytes: 0, refused: [] };
  for (const s of shots.filter((x) => !kept.has(x.set))) {
    const size = fs.statSync(s.file).size;
    const r = move(s.file);
    if (!r.ok) {
      done.refused.push(`${path.basename(s.file)}: ${r.msg}`);
      break;
    }
    done.moved++;
    done.bytes += size;
  }
  return done;
}

/**
 * V1.9.9: copies a run's pictures from `staging` to `dest`. A failed run keeps all of them; a passing one only those
 * whose name (without the version) holds a part listed in `names`. A part that matches nothing fails the run.
 */
export function keepShots(staging, dest, names, passed, move) {
  const all = fs.existsSync(staging) ? fs.readdirSync(staging).filter((f) => f.endsWith('.png')) : [];
  const label = (f) => f.replace(/^(?:V\d+\.\d+\.\d+|R\d+b?)-/, '').slice(0, -4);
  const list = names ?? [];
  const unmatched = passed ? list.filter((n) => !all.some((f) => label(f).includes(n))) : [];
  const whole = !passed || unmatched.length > 0;
  const keep = whole ? all : all.filter((f) => list.some((n) => label(f).includes(n)));
  if (keep.length) fs.mkdirSync(dest, { recursive: true });
  for (const f of keep) fs.copyFileSync(path.join(staging, f), path.join(dest, f));
  // What an earlier, failed run of this version left behind is not part of a passing set.
  const refused = [];
  for (const f of whole || !move ? [] : all.filter((x) => !keep.includes(x) && fs.existsSync(path.join(dest, x)))) {
    const r = move(path.join(dest, f));
    if (!r.ok) {
      refused.push(`${f}: ${r.msg}`);
      break;
    }
  }
  return { kept: keep.length, total: all.length, unmatched, refused };
}

const wait = (ms) =>new Promise((r) => setTimeout(r, ms));

export async function checkMoves(root, staging) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'the-hive-moves-'));
  const vault = path.join(home, 'Documents', "Colin's Dome");
  const dataDir = path.join(home, 'data');
  const at = (rel) => path.join(vault, rel);
  const body = (n) => Array.from({ length: 8 }, (_, i) => `note ${n} line ${i}`).join('\n');
  const write = (rel, text) => (fs.mkdirSync(path.dirname(at(rel)), { recursive: true }), fs.writeFileSync(at(rel), text));
  const move = (from, to) => (fs.mkdirSync(path.dirname(at(to)), { recursive: true }), fs.renameSync(at(from), at(to)));
  for (let i = 1; i <= 12; i++) write(`Alpha/n${i}.md`, body(i));
  for (let i = 1; i <= 6; i++) write(`Beta/b${i}.md`, body(100 + i));
  for (let i = 1; i <= 6; i++) write(`Gamma/g${i}.md`, body(200 + i));
  fs.mkdirSync(path.join(home, 'agents'), { recursive: true });

  const child = spawn(createRequire(import.meta.url)('electron'), ['.'], {
    cwd: root,
    env: { ...process.env, THE_HIVE_HOME: home, THE_HIVE_SMOKE: '1', THE_HIVE_MOVES: '1', THE_HIVE_DATA_DIR: dataDir, THE_HIVE_AGENTS_DIR: path.join(home, 'agents') },
  });
  const states = [];
  let out = '';
  let rest = '';
  let ready = false;
  let exited = false;
  child.stdout.on('data', (d) => {
    out += d;
    const lines = (rest + d).split(/\r?\n/);
    rest = lines.pop();
    for (const l of lines) {
      if (l === 'MOVES:READY') ready = true;
      else if (l.startsWith('MOVES:{')) states.push(JSON.parse(l.slice(6)));
    }
  });
  child.stderr.on('data', (d) => (out += d));
  child.on('exit', (code, signal) => ((exited = true), (out += `\n(app exit ${code ?? signal})`)));
  child.on('error', (e) => ((exited = true), (out += `\n(app error ${e.message})`)));
  const started = Date.now();
  while (!ready && !exited && Date.now() - started < 90_000) await wait(100); // the first start of a new data folder is slow
  console.log(`move check: ready ${ready} after ${Math.round((Date.now() - started) / 1000)} s`);

  const results = [];
  /** `gone` and `there` = old and new paths; `queen` = she must build (or must not). */
  const run = async (name, ops, { gone = [], there = [], queen = [], carried = gone.length > 0, ms = 6000 }) => {
    const from = states.length;
    await ops();
    await wait(ms);
    const seen = states.slice(from);
    const end = states.at(-1) ?? { tiles: [], carrying: 0 };
    const built = new Set(seen.flatMap((s) => s.sites));
    const early = seen.some((s) => there.some((t) => s.tiles.includes(t)) && gone.some((g) => s.tiles.includes(g)));
    const problems = [
      seen.some((s) => s.carrying > 0) !== carried && (carried ? 'no bee carried' : 'a bee carried'),
      end.carrying > 0 && 'still carrying',
      there.some((t) => !end.tiles.includes(t)) && 'tile missing',
      gone.some((g) => end.tiles.includes(g)) && 'old tile still there',
      early && 'old and new tile together',
      there.some((t) => built.has(t) !== queen.includes(t)) && `queen: built ${[...built].join(',') || 'nothing'}`,
    ].filter(Boolean);
    results.push([name, problems]);
  };

  if (ready) {
    await run('move command', () => move('Alpha/n1.md', 'Beta/n1.md'), { gone: ['Alpha/n1.md'], there: ['Beta/n1.md'] });
    await run('rename', () => move('Alpha/n2.md', 'Alpha/two.md'), { gone: ['Alpha/n2.md'], there: ['Alpha/two.md'] });
    // both exist on disk for a moment, so both tiles are in the map; the new one is left empty (not checked as "together")
    await run('write new, then delete old', async () => (write('Beta/n3.md', body(3)), await wait(1500), fs.rmSync(at('Alpha/n3.md'))), { there: ['Beta/n3.md'], carried: true, queen: ['Beta/n3.md'] }); // listed while held; that she does not set off is in real-moves.test.ts
    await run('slow move, two batches (delete first)', async () => (fs.rmSync(at('Alpha/n4.md')), await wait(2000), write('Beta/n4.md', body(4))), { gone: ['Alpha/n4.md'], there: ['Beta/n4.md'] });
    await run('move with a small edit', () => (move('Alpha/n5.md', 'Gamma/n5.md'), fs.appendFileSync(at('Gamma/n5.md'), '\nadded')), { gone: ['Alpha/n5.md'], there: ['Gamma/n5.md'] });
    const many = [6, 7, 8, 9];
    await run('many files at once', () => many.forEach((i) => move(`Alpha/n${i}.md`, `Gamma/n${i}.md`)), { gone: many.map((i) => `Alpha/n${i}.md`), there: many.map((i) => `Gamma/n${i}.md`) });
    await run('move during another animation', async () => (move('Alpha/n10.md', 'Beta/n10.md'), await wait(1400), move('Beta/n10.md', 'Gamma/n10.md')), { gone: ['Alpha/n10.md', 'Beta/n10.md'], there: ['Gamma/n10.md'], ms: 7000 });
    await run('folder rename', () => move('Alpha', 'Delta'), { gone: ['Alpha/n11.md', 'Alpha/n12.md'], there: ['Delta', 'Delta/n11.md', 'Delta/n12.md'] });
    await run('real new file', () => write('Beta/new.md', 'nothing like the others'), { there: ['Beta/new.md'], queen: ['Beta/new.md'] });
    await run('copy', () => fs.copyFileSync(at('Delta/n11.md'), at('Beta/n11.md')), { there: ['Beta/n11.md', 'Delta/n11.md'], queen: ['Beta/n11.md'], ms: 11000 });
  }
  if (!exited) child.kill();
  await wait(500);
  const shots = path.join(dataDir, 'ui-smoke');
  const pictures = fs.existsSync(shots) ? fs.readdirSync(shots) : [];
  fs.mkdirSync(staging, { recursive: true });
  for (const f of pictures) fs.copyFileSync(path.join(shots, f), path.join(staging, f));
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  for (const [name, problems] of results) console.log(`${problems.length ? 'FAIL' : 'ok  '} move: ${name}${problems.length ? ` (${problems.join('; ')})` : ''}`);
  const ok = results.length === 10 && results.every(([, p]) => !p.length) && pictures.length === 2;
  if (!ok) console.log(`move check: ${results.length} cases, ${pictures.length} pictures\n${out.slice(-1500)}`);
  return ok;
}
