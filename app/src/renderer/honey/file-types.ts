// What kind of file a tile holds. Each kind has its own pattern in the honey and its own mark under the name, so kinds are
// told apart by shape, not by colour. Far out the pattern is bold; close up it is soft, because the name sits on it.
import { css, LITE, TAU, tone, type Rgb } from './ink';

type Ctx = CanvasRenderingContext2D;
export type FileType = 'markdown' | 'code' | 'web' | 'picture' | 'data' | 'other';
export const FILE_TYPES: ReadonlyArray<{ type: FileType; label: string; hint: string }> = [
  { type: 'markdown', label: 'Markdown', hint: 'Lines: .md' },
  { type: 'code', label: 'Code', hint: 'Angle brackets, with a label for the language (JS, TS, PY …): .js, .ts, .tsx, .mjs, .cmd and other scripts' },
  { type: 'web', label: 'Web, style', hint: 'Rings: .html, .css' },
  { type: 'picture', label: 'Picture', hint: 'Hills and a sun: .svg, .png, .ico' },
  { type: 'data', label: 'Data', hint: 'Dots: .json, .yml, .toml and settings' },
  { type: 'other', label: 'Other', hint: 'Plain honey: backups, logs, fonts, text' },
];
const ENDINGS: Array<[FileType, RegExp]> = [
  ['markdown', /\.(md|markdown|mdx)$/i],
  ['code', /\.(jsx?|tsx?|mjs|cjs|mts|cts|cmd|bat|ps1|sh|vbs|py|java|kt|rs|go|c|cpp|h|cs|lua|sql)$/i],
  ['web', /\.(html?|css|scss|less)$/i],
  ['picture', /\.(svg|png|jpe?g|gif|webp|ico|icns|bmp|avif)$/i],
  ['data', /\.(jsonc?|jsonl|ya?ml|toml|csv|xml|ini|lock|canvas|base)$|(^|\/)\.(gitignore|gitattributes|npmrc|editorconfig|env[^/]*)$/i],
];
export const typeOf = (name: string): FileType => ENDINGS.find(([, r]) => r.test(name))?.[0] ?? 'other';

/** The short language label of a code file, by ending; every ending of the code kind above is here. */
const LANGUAGES: Readonly<Record<string, string>> = {
  js: 'JS', mjs: 'JS', cjs: 'JS', jsx: 'JSX', ts: 'TS', mts: 'TS', cts: 'TS', tsx: 'TSX', py: 'PY', ps1: 'PS1', cmd: 'CMD', bat: 'BAT',
  sh: 'SH', vbs: 'VBS', java: 'JAVA', kt: 'KT', rs: 'RS', go: 'GO', c: 'C', cpp: 'C++', h: 'H', cs: 'C#', lua: 'LUA', sql: 'SQL',
};
/** '' for a file that is not code. */
export const languageOf = (name: string): string => (typeOf(name) === 'code' ? LANGUAGES[name.slice(name.lastIndexOf('.') + 1).toLowerCase()] ?? '' : '');

function strokes(g: Ctx, R: number, width: number, colour: string, lines: number[][]): void {
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = R * width;
  g.strokeStyle = colour;
  g.beginPath();
  for (const l of lines) for (let i = 0; i < l.length; i += 2) (i ? g.lineTo(l[i] * R, l[i + 1] * R) : g.moveTo(l[i] * R, l[i + 1] * R));
  g.stroke();
}
function dots(g: Ctx, R: number, r: number, colour: string, at: number[][]): void {
  g.fillStyle = colour;
  for (const [x, y] of at) {
    g.beginPath();
    g.arc(x * R, y * R, r * R, 0, TAU);
    g.fill();
  }
}
const ring = (g: Ctx, R: number, r: number, width: number, colour: string, y = 0): void => {
  g.lineWidth = R * width;
  g.strokeStyle = colour;
  g.beginPath();
  g.arc(0, y * R, r * R, 0, TAU);
  g.stroke();
};
function hills(g: Ctx, R: number, base: number, colour: string): void {
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(-R, R);
  for (const [x, y] of [[-1, 0.1], [-0.38, -0.36], [0.02, 0.08], [0.32, -0.14], [1, 0.34], [1, 1]]) g.lineTo(x * R, Math.min(1, y + base) * R);
  g.fill();
}

/** The honey inside the cell; the caller has clipped to it. `bold` = a small tile without a name on it. */
export function drawPattern(g: Ctx, R: number, c: Rgb, type: FileType, bold: boolean): void {
  const ink = css(tone(c, -0.82), bold ? 0.68 : 0.26);
  const lit = css(LITE, bold ? 0.6 : 0.3);
  if (type === 'markdown') {
    const lines = bold ? [[-0.42, -0.26, 0.42, -0.26], [-0.42, 0.06, 0.42, 0.06], [-0.42, 0.38, 0.1, 0.38]] : [-0.36, -0.16, 0.04, 0.24, 0.44].map((y) => [-0.75, y, 0.75, y]);
    if (!bold) strokes(g, R, 0.022, lit, lines.map(([a, b, d, e]) => [a, b + 0.024, d, e + 0.024]));
    strokes(g, R, bold ? 0.15 : 0.022, ink, lines);
  } else if (type === 'code') {
    if (bold) strokes(g, R, 0.17, ink, [[-0.2, -0.38, -0.52, 0, -0.2, 0.38], [0.2, -0.38, 0.52, 0, 0.2, 0.38]]);
    else {
      const lines = [0, 0.13].flatMap((d) => [[-0.4 + d, -0.62, -0.74 + d, 0, -0.4 + d, 0.62], [0.4 - d, -0.62, 0.74 - d, 0, 0.4 - d, 0.62]]);
      strokes(g, R, 0.05, ink, lines);
      strokes(g, R, 0.016, lit, lines);
    }
  } else if (type === 'web') {
    if (bold) {
      ring(g, R, 0.42, 0.15, ink);
      dots(g, R, 0.15, ink, [[0, 0]]);
    } else for (const r of [0.2, 0.34, 0.48, 0.62]) (ring(g, R, r, 0.03, ink), ring(g, R, r + 0.026, 0.018, lit));
  } else if (type === 'picture') {
    g.fillStyle = css(tone(c, 0.72), bold ? 0.9 : 0.6);
    g.fillRect(-R, -R, 2 * R, 2 * R);
    dots(g, R, bold ? 0.17 : 0.12, bold ? ink : css(tone(c, -0.1), 0.9), [bold ? [0.3, -0.32] : [0.4, -0.36]]);
    hills(g, R, bold ? 0.2 : 0.42, bold ? ink : css(tone(c, 0.12)));
    if (!bold) hills(g, R, 0.58, css(tone(c, -0.18), 0.8));
  } else if (type === 'data') {
    const step = bold ? 0.42 : 0.21;
    const n = bold ? 1 : 3;
    const at: number[][] = [];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) at.push([i * step, j * step]);
    dots(g, R, bold ? 0.12 : 0.036, ink, at);
    if (!bold) dots(g, R, 0.014, lit, at.map(([x, y]) => [x - 0.012, y - 0.012]));
  }
}

/** The mark under the name, close up. Project stamp above, file type below. */
export function drawMark(g: Ctx, R: number, c: Rgb, type: FileType, lang = ''): void {
  if (type === 'other') return;
  const ink = css(tone(c, -0.88), 0.9);
  g.save();
  g.translate(0, R * 0.56);
  g.fillStyle = css(tone(c, 0.62));
  g.strokeStyle = css(tone(c, -0.6), 0.8);
  g.lineWidth = R * 0.02;
  g.font = `800 ${R * 0.19}px 'Inter Hive', 'Segoe UI', sans-serif`;
  const w = lang ? Math.max(R * 0.38, g.measureText(lang).width + R * 0.14) : R * 0.38; // the badge grows to fit the label
  g.beginPath();
  g.roundRect(-w / 2, -R * 0.115, w, R * 0.23, R * 0.07);
  g.fill();
  g.stroke();
  if (lang) {
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(lang, 0, R * 0.01);
  } else if (type === 'markdown') strokes(g, R, 0.03, ink, [[-0.1, -0.055, 0.1, -0.055], [-0.1, 0, 0.1, 0], [-0.1, 0.055, 0.03, 0.055]]);
  else if (type === 'code') strokes(g, R, 0.032, ink, [[-0.06, -0.06, -0.12, 0, -0.06, 0.06], [0.06, -0.06, 0.12, 0, 0.06, 0.06], [0.02, -0.065, -0.02, 0.065]]);
  else if (type === 'web') (ring(g, R, 0.066, 0.028, ink), dots(g, R, 0.026, ink, [[0, 0]]));
  else if (type === 'picture') (strokes(g, R, 0.032, ink, [[-0.13, 0.06, -0.05, -0.03, 0.01, 0.04, 0.05, 0, 0.13, 0.06]]), dots(g, R, 0.026, ink, [[0.07, -0.055]]));
  else dots(g, R, 0.021, ink, [-0.09, 0, 0.09].flatMap((x) => [[x, -0.045], [x, 0.045]]));
  g.restore();
}
