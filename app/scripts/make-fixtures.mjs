// Generates a synthetic memory-like tree of N notes with wikilinks, in a FAKE folder only.
// Usage: node scripts/make-fixtures.mjs <dir> <count>
import fs from 'node:fs';
import path from 'node:path';

const MARKER = '.the-hive-fake';
const [dirArg, countArg] = process.argv.slice(2);
if (!dirArg) { console.error('usage: make-fixtures <dir> <count>'); process.exit(2); }
const dir = path.resolve(dirArg);
const count = Number(countArg || 1000);

if (/[\\/]\.claude([\\/]|$)/i.test(dir)) { console.error('refusing: path is inside a .claude folder'); process.exit(3); }
if (fs.existsSync(dir) && fs.readdirSync(dir).length > 0 && !fs.existsSync(path.join(dir, MARKER))) {
  console.error('refusing: folder exists, is not empty and has no fake marker'); process.exit(3);
}
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, MARKER), 'fake folder created by make-fixtures.mjs\n');

const types = ['user', 'feedback', 'project', 'reference'];
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const folders = 20;
const index = ['# Memory index'];

for (let i = 0; i < count; i++) {
  const sub = path.join(dir, `proj-${i % folders}`);
  fs.mkdirSync(sub, { recursive: true });
  const links = [0, 1, 2].map(() => `[[note-${Math.floor(rnd() * count)}]]`).join(' ');
  const body = `---\nname: note-${i}\ndescription: Synthetic note ${i}\ntype: ${types[i % 4]}\nscope: repo\n---\n\nSee ${links}.\n`;
  fs.writeFileSync(path.join(sub, `note-${i}.md`), body);
  if (i < 50) index.push(`- [note-${i}](proj-${i % folders}/note-${i}.md) - Synthetic note ${i}`);
}
fs.writeFileSync(path.join(dir, 'MEMORY.md'), index.join('\n') + '\n');
console.log(`created ${count} notes in ${dir}`);
