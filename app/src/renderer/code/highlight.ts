// V1.9.2: which language a file or a fenced block is, and its tokens split into lines. Pure.
import { lexCmd, lexPowerShell, lexPython, lexShell, lexYaml } from './lex-scripts';
import { lexCss, lexJson, lexMarkup, lexScript } from './lex-web';
import { Scan, type Token } from './scan';
import { mask, segments } from '../panes/sensitive';

export type { Kind, Token } from './scan';

const LEXERS = {
  js: (s: Scan) => lexScript(s, true),
  ts: (s: Scan) => lexScript(s, false),
  json: lexJson,
  css: (s: Scan) => lexCss(s),
  html: lexMarkup,
  python: lexPython,
  powershell: lexPowerShell,
  shell: lexShell,
  cmd: lexCmd,
  yaml: lexYaml,
};
export type Lang = keyof typeof LEXERS;

const NAMES: Record<string, Lang> = {
  js: 'js', mjs: 'js', cjs: 'js', jsx: 'js', tsx: 'js', javascript: 'js', ts: 'ts', mts: 'ts', cts: 'ts', typescript: 'ts',
  json: 'json', jsonc: 'json', jsonl: 'json', canvas: 'json', css: 'css', html: 'html', htm: 'html', svg: 'html', xml: 'html',
  py: 'python', python: 'python', ps1: 'powershell', psm1: 'powershell', powershell: 'powershell', pwsh: 'powershell',
  sh: 'shell', bash: 'shell', shell: 'shell', zsh: 'shell', bat: 'cmd', cmd: 'cmd', batch: 'cmd', yml: 'yaml', yaml: 'yaml',
};

const named = (n: string): Lang | null => (Object.prototype.hasOwnProperty.call(NAMES, n) ? NAMES[n] : null);
/** The language of a file by its ending; null stays plain. */
export const langForFile = (rel: string): Lang | null => {
  const name = rel.slice(rel.lastIndexOf('/') + 1).toLowerCase();
  return name.includes('.') ? named(name.slice(name.lastIndexOf('.') + 1)) : null;
};
/** The language of a fenced block by the word after the fence. */
export const langForFence = (word: string): Lang | null => named(word.toLowerCase());

/** Past either limit the text stays plain, so a big file never freezes the window. */
export const MAX_COLOUR_CHARS = 120_000;
export const MAX_COLOUR_LINES = 3000;
export const tooBig = (text: string): boolean => text.length > MAX_COLOUR_CHARS || text.split('\n', MAX_COLOUR_LINES + 2).length > MAX_COLOUR_LINES + 1;

export function tokenize(text: string, lang: Lang): Token[] {
  const sc = new Scan(text);
  LEXERS[lang](sc);
  return sc.out;
}

export interface Piece extends Token {
  secret?: boolean;
}

/** Tokens cut into lines, with every secret replaced by its mask before anything reaches the page. */
export function codeLines(text: string, lang: Lang, detect: boolean): Piece[][] {
  const lines: Piece[][] = [[]];
  const add = (k: Token['k'], s: string): void => {
    s.split('\n').forEach((part, i) => {
      if (i) lines.push([]);
      if (part) lines[lines.length - 1].push({ k, s: part });
    });
  };
  const tokens = tokenize(text, lang);
  let t = 0;
  let used = 0; // characters of tokens[t] already placed
  for (const seg of detect ? segments(text) : [{ text, secret: false }]) {
    let left = seg.text.length;
    if (seg.secret) lines[lines.length - 1].push({ k: 'plain', s: mask(seg.text), secret: true });
    while (left > 0) {
      const n = Math.min(left, tokens[t].s.length - used);
      const part = tokens[t].s.slice(used, used + n);
      // A hidden secret keeps only its line breaks, so the line numbers stay right.
      add(tokens[t].k, seg.secret ? part.replace(/[^\n]/g, '') : part);
      left -= n;
      used += n;
      if (used === tokens[t].s.length) {
        t++;
        used = 0;
      }
    }
  }
  if (lines.length > 1 && !lines[lines.length - 1].length) lines.pop(); // the file's last line break
  return lines;
}
