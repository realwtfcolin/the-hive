// Simulates Claude writing memory files, in a FAKE folder only. Used by tests; never point it at real memory.
// Usage: node scripts/fake-claude.mjs <dir> <command> [args]
//   init | create <name> | edit <name> | partial <name> | rename <old> <new> | delete <name> | burst <count>
import fs from 'node:fs';
import path from 'node:path';

const MARKER = '.the-hive-fake';
const [dirArg, cmd, a, b] = process.argv.slice(2);
if (!dirArg || !cmd) { console.error('usage: fake-claude <dir> <command> [args]'); process.exit(2); }
const dir = path.resolve(dirArg);

if (/[\\/]\.claude([\\/]|$)/i.test(dir)) { console.error('refusing: path is inside a .claude folder'); process.exit(3); }

if (cmd === 'init') {
  if (fs.existsSync(dir) && fs.readdirSync(dir).length > 0 && !fs.existsSync(path.join(dir, MARKER))) {
    console.error('refusing: folder exists, is not empty and has no fake marker'); process.exit(3);
  }
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, MARKER), 'fake folder created by fake-claude.mjs\n');
  fs.writeFileSync(path.join(dir, 'MEMORY.md'), '# Memory index\n- [alpha](alpha.md) - first note\n- [beta](beta.md) - second note\n');
  fs.writeFileSync(path.join(dir, 'alpha.md'), note('alpha', 'First note', 'project', 'Links to [[beta]].'));
  fs.writeFileSync(path.join(dir, 'beta.md'), note('beta', 'Second note', 'feedback', 'Links to [[alpha]].'));
  process.exit(0);
}

if (!fs.existsSync(path.join(dir, MARKER))) { console.error('refusing: no fake marker in folder (run init first)'); process.exit(3); }
const file = (n) => path.join(dir, n.endsWith('.md') ? n : n + '.md');

function note(name, desc, type, body) {
  return `---\nname: ${name}\ndescription: ${desc}\ntype: ${type}\nscope: repo\n---\n\n${body}\n`;
}

switch (cmd) {
  case 'create': fs.writeFileSync(file(a), note(a, 'Created note', 'reference', 'New body.')); break;
  case 'edit': fs.appendFileSync(file(a), `\nEdited at ${Date.now()}\n`); break;
  case 'partial': { // half-written file: frontmatter opened but never closed, then completed after 400 ms
    const fd = fs.openSync(file(a), 'w'); fs.writeSync(fd, '---\nname: ' + a + '\ndesc');
    setTimeout(() => { fs.writeSync(fd, 'ription: partial\ntype: user\n---\n\nDone.\n'); fs.closeSync(fd); }, 400);
    break;
  }
  case 'rename': fs.renameSync(file(a), file(b)); break;
  case 'delete': fs.rmSync(file(a), { force: true }); break;
  case 'burst': for (let i = 0; i < Number(a || 500); i++) fs.writeFileSync(path.join(dir, `burst-${i}.md`), note(`burst-${i}`, 'burst', 'project', `Body ${i}.`)); break;
  default: console.error('unknown command: ' + cmd); process.exit(2);
}
