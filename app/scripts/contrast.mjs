// Computes WCAG 2.x contrast ratios straight from the design tokens and fails the build if text drops below AA.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(root, 'src/renderer/design/tokens.css'), 'utf8');
const tok = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]));

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(tok[a]), lum(tok[b])].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// [foreground, background, minimum]: 4.5 = body text (AA), 3 = large text and UI graphics (AA).
const checks = [];
for (const bg of ['bg', 'bg-1', 'bg-2', 'bg-3', 'bg-hover']) {
  checks.push(['text', bg, 4.5], ['text-2', bg, 4.5]);
}
for (const bg of ['bg', 'bg-1', 'bg-2', 'bg-3']) checks.push(['text-3', bg, 4.5]);
for (const fg of ['amber', 'coral', 'mint', 'y-hive', 'y-network', 'y-clip', 'y-claude', 'y-else']) {
  checks.push([fg, 'bg-1', 4.5], [fg, 'bg-3', 3]);
}
checks.push(['bg', 'amber', 4.5], ['line-strong', 'bg-1', 1.5]);
// Honeycomb labels sit on depth-shaded fills between these two ends (sRGB blend, so every step in between passes too).
for (const bg of ['hex-shallow', 'hex-deep', 'y-hive', 'y-network', 'y-clip', 'y-claude', 'y-else']) checks.push(['hex-label', bg, 4.5]);
// Heat map: every warm colour stands out from the cold tiles; names are white on cold and one-change tiles, dark on hot ones.
for (const [n, min] of [[1, 1.4], [2, 2], [3, 3], [4, 4.5], [5, 4.5]]) checks.push([`heat-${n}`, 'heat-cold', min]);
checks.push(['heat-ink', 'heat-cold', 4.5], ['heat-ink', 'heat-1', 4.5], ...[3, 4, 5].map((n) => ['hex-label', `heat-${n}`, 4.5]));

// V1.9.2: every code colour is readable on the code background.
for (const k of ['text', 'line', 'comment', 'string', 'number', 'keyword', 'function', 'type', 'property', 'operator', 'tag']) checks.push([`code-${k}`, 'code-bg', 4.5]);

let failed = 0;
console.log('Token contrast (WCAG 2.x):');
for (const [fg, bg, min] of checks) {
  if (!tok[fg] || !tok[bg]) { console.log(`  MISSING token ${fg} or ${bg}`); failed++; continue; }
  const r = ratio(fg, bg);
  const ok = r >= min;
  if (!ok) failed++;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${fg.padEnd(11)} on ${bg.padEnd(8)} ${r.toFixed(2).padStart(5)}:1  (min ${min})`);
}
console.log(failed ? `CONTRAST FAILED: ${failed} pair(s)` : `CONTRAST OK: ${checks.length} pairs`);
process.exit(failed ? 1 : 0);
