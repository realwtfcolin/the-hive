// Launches the built app in smoke mode, prints what the real window showed, exits non-zero on failure.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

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

const child = spawn(electronPath, ['.'], {
  cwd: root,
  env: { ...process.env, THE_HIVE_SMOKE: '1', THE_HIVE_DATA_DIR: dataDir, THE_HIVE_AGENTS_DIR: agentsDir, THE_HIVE_AXE: createRequire(import.meta.url).resolve('axe-core/axe.min.js') },
});
let out = '';
child.stdout.on('data', (d) => (out += d));
child.stderr.on('data', (d) => (out += d));
const timer = setTimeout(() => { child.kill(); }, 180000); // the whole-vault map takes a while to scan

child.on('exit', (code) => {
  clearTimeout(timer);
  const line = out.split(/\r?\n/).find((l) => l.startsWith('SMOKE:'));
  // R12 screenshots: main may only write inside its data dir, so copy them out before cleaning up.
  const shots = path.join(dataDir, 'ui-smoke');
  const dest = path.join(root, '..', 'references', 'ui-smoke');
  if (fs.existsSync(shots)) {
    fs.mkdirSync(dest, { recursive: true });
    for (const f of fs.readdirSync(shots)) if (f.endsWith('.png')) fs.copyFileSync(path.join(shots, f), path.join(dest, f));
  }
  fs.rmSync(dataDir, { recursive: true, force: true });
  if (!line) { console.error('SMOKE FAILED: no result line. Output:\n' + out); process.exit(1); }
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
    'snap to action: off at first, then fits every bee': m.v16?.offFirst === true && m.v16.snapped.following === true && m.v16.snapped.saved === 'on' && m.v16.snapped.inView === true,
    'the idle queen lays at the core': m.v16?.laying === true,
    'the queen suggests: bubble or marker, list, confirm': m.v16?.says?.mark === true && m.v16.suggested > 0 && m.v16.suggestLine.startsWith('- Suggested by The Hive:'),
    'the wheel switches snap off': m.v16?.byHand.following === false && m.v16.byHand.saved === 'off' && m.v16.byHand.pressed === 'false',
    'a card moves the map to its file': m.v16?.went > 4,
    'hover lights the whole section': !!m.hovered && m.hovered.hoverComb === m.probe?.comb && m.hovered.lit === m.probe?.combSize,
    // (after the zoom the pointer rests over another section, which may light up too; 'left' checks the selection alone)
    'click selected + zoomed the section': !!m.after && m.after.scale > m.before.scale && m.after.zoomedComb === m.probe?.comb && m.after.lit >= m.probe?.combSize,
    'selection stays after pointer leaves': !!m.left && m.left.hoverComb === -1 && m.left.zoomedComb === m.probe?.comb && m.left.lit === m.probe?.combSize,
    'side panel shows that note': !!m.preview && m.preview.title === name && m.preview.body.trim().length > 0,
    'tree unchanged after click': m.treeRows > 0 && m.treeSameAfterClick === true,
    'Escape cleared + zoomed back out': !!m.out && m.out.scale < m.after.scale && m.out.zoomedComb === -1 && (m.out.hoverComb >= 0 || m.out.lit === 0),
    'tree unchanged after Escape': m.treeSameAfterEsc === true,
    'screenshot saved': [`whole`, `zoomed`].every((n) => fs.existsSync(path.join(dest, `${r.version}-honeycomb-${n}.png`))),
    'zoom out stops just past the edges': m.v14?.far < m.v14?.home && m.v14?.far > m.v14?.home * 0.75,
    'fit button brings the whole hive back': Math.abs(m.v14?.fitted / m.v14?.home - 1) < 0.02,
    'heat map shows with its scale': !!m.v14?.legend?.includes('last 7 days'),
    'a focused bee shows its card': /^(Forager|Guard|House) bee\s+Kind\s+(Session|Subagent)/.test(m.v15?.card ?? '') && m.v15.card.includes('Working'),
    'context view adds up and previews': m.v15?.cost?.includes('tokens in every session') && m.v15?.read > 0,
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
    'delete only in _to_delete: buttons, confirm with Cancel as default': r.v171?.none === true || (r.v171?.buttons.tree > 0 && r.v171.buttons.preview === 'Empty _to_delete' && r.v171.buttons.map === 'Empty _to_delete' && r.v171.confirm.safe === true && r.v171.shut === true),
    'axe: no serious violations':r.r11?.violations?.length === 0,
    'keyboard reaches every pane': r.r11?.missed?.length === 0,
    'arrow keys move the tree selection': r.r11?.arrows === true,
    'keyboard opens and closes settings': r.r11?.settings === true,
  };
  for (const [k, v] of Object.entries(checks)) console.log(`${v ? 'ok  ' : 'FAIL'} ${k}`);
  const ok = base && Object.values(checks).every(Boolean);
  console.log(ok ? 'SMOKE OK' : 'SMOKE FAILED');
  process.exit(ok ? 0 : 1);
});
