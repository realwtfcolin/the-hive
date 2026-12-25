// Launches the built app in smoke mode, prints what the real window showed, exits non-zero on failure.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import { checkMoves, keepShots, tidyShots } from './smoke-moves.mjs';
import { readIco } from './make-icon.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const electronPath = createRequire(import.meta.url)('electron');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'the-hive-smoke-'));

// Three made-up agents at work (V1.3.0), so the check does not read real session transcripts.
const agentsDir = path.join(dataDir, 'made-up-agents');
const vault = path.resolve(root, '..', '..', '..');
const session = path.join(agentsDir, 'p', '00000000-0000-4000-8000-000000000001');
fs.mkdirSync(path.join(session, 'subagents'), { recursive: true });
[[`${session}.jsonl`, 'Edit', 'Claude/Claude Home.md'], [path.join(session, 'subagents', 'agent-a1.jsonl'), 'Read', 'CLAUDE.md'], [path.join(session, 'subagents', 'agent-a2.jsonl'), 'Write', 'Projects/The Hive/TWEAKS.md']]
  .forEach(([file, name, rel]) => fs.writeFileSync(file, JSON.stringify({ type: 'assistant', timestamp: new Date().toISOString(), cwd: vault, message: { content: [{ type: 'tool_use', id: rel, name, input: { file_path: path.join(vault, rel) } }], stop_reason: 'tool_use' } }) + '\n'));

// Twelve made-up sessions of this month with token numbers only (V1.8.0), old enough to bring no bee.
const now = new Date();
const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
fs.mkdirSync(path.join(agentsDir, 'used'), { recursive: true });
for (let i = 1; i <= 12; i++) {
  const usage = { input_tokens: i * 900, output_tokens: i * 4000, cache_creation_input_tokens: i * 20000, cache_read_input_tokens: i * 150000 };
  fs.writeFileSync(path.join(agentsDir, 'used', `00000000-0000-4000-8000-${String(100 + i).padStart(12, '0')}.jsonl`), [0, i].map((min) => JSON.stringify({ type: 'assistant', timestamp: new Date(monthStart + min * 60000).toISOString(), cwd: path.join(dataDir, `demo-project-${i}`), message: { id: `m${i}-${min}`, model: 'demo', usage, content: [], stop_reason: 'end_turn' } }) + '\n').join(''));
}

// V1.8.6: the picture the smoke opens is one it makes itself (a honey-coloured square), part of this version's set.
const { version, smokeKeep } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const u32 = (n) => Buffer.from([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  return Buffer.concat([u32(data.length), body, u32(zlib.crc32(body))]);
};
const rows = Buffer.concat(Array.from({ length: 240 }, () => Buffer.concat([Buffer.from([0]), Buffer.alloc(320 * 3, Buffer.from([232, 163, 23]))])));
const sample = path.join(root, '..', 'references', 'ui-smoke', `V${version}-sample.png`);
fs.mkdirSync(path.dirname(sample), { recursive: true });
fs.writeFileSync(sample, Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', Buffer.from([0, 0, 1, 64, 0, 0, 0, 240, 8, 2, 0, 0, 0])), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]));

// V1.9.2: a note with fenced code for the honey theme's screenshot; removed again after the run.
const codeSample = path.join(path.dirname(sample), 'code-sample.md');
fs.writeFileSync(codeSample, ['# Code sample', '', '```js', '// a comment with a "string"', 'const honey = (drops = 3) => `${drops} drops`;', '```', '', '```python', 'class Comb:', '    def fill(self, n=6):  # cells', '        return "x" * n', '```', '', '```yaml', 'bees: 12', 'queen: true', '```', ''].join('\n'));

const child = spawn(electronPath, ['.'], {
  cwd: root,
  env: { ...process.env, THE_HIVE_SMOKE: '1', THE_HIVE_DATA_DIR: dataDir, THE_HIVE_AGENTS_DIR: agentsDir, THE_HIVE_AXE: createRequire(import.meta.url).resolve('axe-core/axe.min.js') },
});
let out = '';
child.stdout.on('data', (d) => (out += d));
child.stderr.on('data', (d) => (out += d));
const timer = setTimeout(() => { child.kill(); }, 240000); // the whole-vault map takes a while to scan, and the honey's CPU is measured for 40 s

child.on('exit', async (code) => {
  clearTimeout(timer);
  const line = out.split(/\r?\n/).find((l) => l.startsWith('SMOKE:'));
  // R12 screenshots: main may only write inside its data dir. V1.9.9: they stay there until the run's result is known.
  const shots = path.join(dataDir, 'ui-smoke');
  const dest = path.join(root, '..', 'references', 'ui-smoke');
  fs.mkdirSync(shots, { recursive: true });
  fs.copyFileSync(sample, path.join(shots, path.basename(sample)));
  // V1.9.12: the icon exactly as build/icon.ico holds it.
  for (const { size, png } of readIco(fs.readFileSync(path.join(root, 'build', 'icon.ico')))) {
    if ([16, 32, 256].includes(size)) fs.writeFileSync(path.join(shots, `V${version}-icon-${size}.png`), png);
  }
  fs.rmSync(sample); // made by this script; it comes back with the set if the set is kept
  fs.rmSync(codeSample, { force: true });
  if (!line) {
    keepShots(shots, dest, smokeKeep, false);
    fs.rmSync(dataDir, { recursive: true, force: true });
    console.error('SMOKE FAILED: no result line. Output:\n' + out);
    process.exit(1);
  }
  const r = JSON.parse(line.slice(6));
  console.log(JSON.stringify({ ...r, text: r.text?.slice(0, 400) }, null, 2));
  const base = !r.error && r.text.includes('The Hive') && r.text.includes(r.version) && r.csp.includes("connect-src 'none'") &&
    r.api === 'object:undefined' && r.blocked === 0 && code === 0;
  const m = r.r12 ?? {};
  const name = m.probe ? m.probe.rel.slice(m.probe.rel.lastIndexOf('/') + 1) : null;
  const checks = {
    'window title shows version': !!r.title?.includes(r.version),
    'no memory-type tab bar': m.tabsBar === false,
    'map drawn (combs and files)': m.before?.combs > 0 && m.before?.files > 0,
    'legend lists the projects': Array.isArray(m.legend) && ['The Hive', 'Claude', 'Everything else'].every((n) => m.legend.includes(n)),
    'a bee for every agent at work': m.bees?.startsWith('3 ') || Number.parseInt(m.bees, 10) > 3,
    'status now: a card per bee, visitor last': m.v16?.cards?.length >= 4 && m.v16.cards.every((c) => /^(Forager|Guard|House) bee/.test(c)) && m.v16.cards.at(-1).includes('Changed'),
    'an edited file blinks in the tree': m.v16?.blinking?.length > 0,
    'the queen builds a new cell and finishes it':m.v16?.building === true && m.v16.built === true,
    'a bee carries a moved cell and sets it down': m.v16?.carrying > 0 && m.v16.carried === true,
    'the preview keeps most of the column': m.v16?.share > 0 && m.v16.share <= 0.41,
    'the queen is there and says who she is': m.v16?.queen?.startsWith('Queen bee') && m.v16.queen.includes('The Assistant') && /Watching|Building/.test(m.v16.queen), // the live vault can gain files mid-run
    'snap to action: on at start, then off and on by the button, fits what is worked on': m.v16?.snapAtStart === true && m.v16.offFirst === true && m.v16.snapped.following === true && m.v16.snapped.inView === true,
    'the idle queen lays at the core': m.v16?.laying === true,
    'a bee over the suggestion button is drawn on top of it': m.v16?.overMark === true,
    'panes resize and reset, and a picture loads only on click': m.v16?.layout?.widthAfter > m.v16.layout.widthBefore && m.v16.layout.widthReset === m.v16.layout.widthBefore && m.v16.layout.unread === true && m.v16.layout.picture === true,
    'code is coloured: TypeScript, CSS and a note’s fenced blocks': m.v16?.coloured?.length === 3 && m.v16.coloured.every((n) => n > 5),
    'the queen suggests: marker, sidebar card, list, confirm': m.v16?.says?.mark === true && m.v16.says.card === true &&m.v16.suggested > 0 && m.v16.suggestLine.startsWith('- Suggested by The Hive:'),
    'the wheel switches snap off': m.v16?.byHand.following === false && m.v16.byHand.pressed === 'false',
    'a card moves the map to its file': m.v16?.went > 4,
    'hover lights the whole section': !!m.hovered && m.hovered.hoverComb === m.probe?.comb && m.hovered.lit === m.probe?.combSize,
    // (after the zoom the pointer rests over another section, which may light up too; 'left' checks the selection alone)
    'click selected + zoomed the section': !!m.after && m.after.scale > m.before.scale && m.after.zoomedComb === m.probe?.comb && m.after.lit >= m.probe?.combSize,
    'selection stays after pointer leaves': !!m.left && m.left.hoverComb === -1 && m.left.zoomedComb === m.probe?.comb && m.left.lit === m.probe?.combSize,
    'side panel shows that note': !!m.preview && m.preview.title === name && m.preview.body.trim().length > 0,
    'tree unchanged after click': m.treeRows > 0 && m.treeSameAfterClick === true,
    'Escape cleared + zoomed back out': !!m.out && m.out.scale < m.after.scale && m.out.zoomedComb === -1 && (m.out.hoverComb >= 0 || m.out.lit === 0),
    'tree unchanged after Escape': m.treeSameAfterEsc === true,
    'screenshot saved': [`whole`, `zoomed`].every((n) => fs.existsSync(path.join(shots, `${r.version}-honeycomb-${n}.png`))),
    'zoom out stops just past the edges': m.v14?.far < m.v14?.home && m.v14?.far > m.v14?.home * 0.75,
    'fit button brings the whole hive back': Math.abs(m.v14?.fitted / m.v14?.home - 1) < 0.02,
    'heat map shows with its scale': !!m.v14?.legend?.includes('last 7 days'),
    'a focused bee shows its card': /^(Forager|Guard|House) bee\s+Kind\s+(Session|Subagent)/.test(m.v15?.card ?? '') && m.v15.card.includes('Working'),
    'usage view adds up and previews': m.v15?.cost?.includes('tokens in every session') && m.v15.cost.includes('Average tokens per session') && m.v15.cost.includes('on this computer') && m.v15?.read > 0,
    'only when used opens behind its button': m.v15?.whenUsed === true,
    'both podiums stand, More lists the rest': m.v15?.places?.length === 2 && m.v15.places.every(([p, q]) => p === 3 && q === 7) && m.v15.more?.[0] > 0 && m.v15.more[1] === true && m.v15.shut === true,
    'problems view lists the notes': !!m.v15?.problems?.startsWith('Problems'),
    'select all picks the whole section': !m.v15?.all?.free || m.v15.all.free === m.v15.all.on,
    'windowed: own title bar with room for the window buttons': r.v151?.off.bar === true && r.v151.off.room >= 138,
    'checks cannot write to the vault': m.v15?.refused === true,
    'no restart button without a newer build': r.v151?.restart === false,
    'Network Dashboard icon right of the version': r.v151?.dashboard === true,
    'opens full screen, Escape keeps it': r.full === true && r.v151?.escaped === true,
    'refresh button and F5 update in place': r.v151?.busy === 'true' && r.v151.byButton === 'Updated just now' && r.v151.cleared === '' && r.v151.byKey === 'Updated just now' && r.v151.same === true,
    'F11 and the button switch full screen': r.v151?.off.full === false && r.v151.off.button === 'Full screen' && r.v151.on.full === true && r.v151.on.button === 'Exit full screen',
    'delete only in _to_delete: buttons, confirm with Cancel as default': r.v171?.none === true || (r.v171?.buttons.tree > 0 && r.v171.buttons.preview === 'Delete all' && r.v171.buttons.map === 'Delete all' && r.v171.select.box === true && r.v171.select.go === `Delete selected (${r.v171.select.ticked})` && r.v171.confirm.safe === true && r.v171.shut === true),
    'the honey moves, and stands still when Animations are off': r.v182?.first.mode === 'full' && r.v182.second.t > r.v182.first.t + 1.5 && r.v182.off.mode === 'still',
    'axe: no serious violations':r.r11?.violations?.length === 0,
    'keyboard reaches every pane': r.r11?.missed?.length === 0,
    'arrow keys move the tree selection': r.r11?.arrows === true,
    'keyboard opens settings': r.r11?.settingsOpened === true,
    'keyboard closes settings': r.r11?.settingsClosed === true,
  };
  for (const [k, v] of Object.entries(checks)) console.log(`${v ? 'ok  ' : 'FAIL'} ${k}`);
  const moves = await checkMoves(root, shots); // V1.8.5: real moves, on a temporary vault
  // V1.9.9: a failed run keeps every picture, a passing one only those listed in package.json "smokeKeep".
  // V1.8.6: keep the two newest sets, move the rest to the vault's _to_delete.
  const { moveToDelete } = await import(pathToFileURL(path.join(vault, 'Claude', 'Automation', 'move-to-delete.mjs')).href);
  const move = (file) => moveToDelete(file, vault);
  const passed = base && moves && Object.values(checks).every(Boolean);
  const pictures = keepShots(shots, dest, smokeKeep, passed, move);
  fs.rmSync(dataDir, { recursive: true, force: true });
  console.log(`screenshots kept: ${pictures.kept} of ${pictures.total}`);
  for (const n of pictures.unmatched) console.log(`FAIL smokeKeep matches no picture: ${n}`);
  for (const why of pictures.refused) console.log(`FAIL move refused: ${why}`);
  const tidy = fs.existsSync(dest) ? tidyShots(dest, move) : { moved: 0, bytes: 0, refused: [] };
  console.log(`old screenshots moved to _to_delete: ${tidy.moved} (${(tidy.bytes / 1e6).toFixed(1)} MB)`);
  for (const why of tidy.refused) console.log(`FAIL move refused: ${why}`);
  const ok = passed && !pictures.unmatched.length && !pictures.refused.length && !tidy.refused.length;
  console.log(ok ? 'SMOKE OK' : 'SMOKE FAILED');
  process.exit(ok ? 0 : 1);
});
