import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CodeView } from '../../src/renderer/code/CodeView';
import { codeLines, langForFence, langForFile, tokenize, tooBig, type Kind, type Lang } from '../../src/renderer/code/highlight';

/** Every expected [kind, text] is found inside one token of that kind, and no character is lost. */
function check(lang: Lang, src: string, want: Array<[Kind, string]>): void {
  const tokens = tokenize(src, lang);
  expect(tokens.map((t) => t.s).join('')).toBe(src);
  for (const [k, s] of want) expect(tokens.some((t) => t.k === k && t.s.includes(s)), `${lang}: ${k} ${s} in ${JSON.stringify(tokens)}`).toBe(true);
}
const view = (text: string, lang: Lang, fileKey = 'a.ts'): string => renderToStaticMarkup(createElement(CodeView, { text, lang, fileKey }));

describe('honey code tokens', () => {
  it('knows the language of files and fences', () => {
    expect([langForFile('a/b.tsx'), langForFile('x.PS1'), langForFile('x.cmd'), langForFile('x.svg'), langForFile('x.txt'), langForFile('Makefile'), langForFence('TypeScript'), langForFence('constructor'), langForFence('')]).toEqual(['js', 'powershell', 'cmd', 'html', null, null, 'ts', null, null]);
  });
  it('TypeScript', () => {
    check('ts', 'export class Hive<T> { size: number = 0x1F; make(a: T) { return this.size + Math.max(1, 2); } } // done', [['keyword', 'export'], ['type', 'Hive'], ['property', 'size'], ['type', 'number'], ['number', '0x1F'], ['function', 'make'], ['function', 'max'], ['operator', '+'], ['comment', '// done']]);
  });
  it('TSX and JSX, with an apostrophe in the text', () => {
    check('js', 'const A = () => <div className="x" onClick={() => go(1)}>don\'t stop, won\'t<B /></div>;\nconst z = 1;', [['tag', 'div'], ['tag', 'B'], ['property', 'className'], ['string', '"x"'], ['function', 'go'], ['number', '1'], ['plain', "don't stop, won't"], ['keyword', 'const']]);
  });
  it('strings and comments that contain each other', () => {
    check('js', 'const a = "// not a comment /* */"; /* "not a string" */ const r = /["\']\\/\\//g; const t = `x ${a + "}"} // y`; let n = 4 / 2;', [['string', '"// not a comment /* */"'], ['comment', '/* "not a string" */'], ['string', '/["\']\\/\\//g'], ['string', ' // y`'], ['string', '"}"'], ['number', '4'], ['number', '2']]);
    check('css', 'a { content: "/* no */"; } /* "no" */', [['string', '"/* no */"'], ['comment', '/* "no" */']]);
    check('python', 's = "# no"  # "no"', [['string', '"# no"'], ['comment', '# "no"']]);
    check('powershell', "$a = '# no' # 'no'", [['string', "'# no'"], ['comment', "# 'no'"]]);
    check('shell', "echo '# no' a#b # 'no'", [['string', "'# no'"], ['comment', "# 'no'"]]);
    check('yaml', 'a: "# no" # "no"', [['string', '"# no"'], ['comment', '# "no"']]);
  });
  it('JSON', () => check('json', '{ "a": "b:c", "n": -1.5e3, "t": true }', [['property', '"a"'], ['string', '"b:c"'], ['number', '-1.5e3'], ['keyword', 'true'], ['operator', '{']]));
  it('CSS', () => {
    check('css', '@media (min-width: 9px) { .a:hover, div#b { color: #fff; width: calc(2px + var(--x)) !important; } }', [['keyword', '@media'], ['type', '.a'], ['type', '#b'], ['function', ':hover'], ['tag', 'div'], ['property', 'color'], ['number', '#fff'], ['function', 'calc'], ['number', '2px'], ['property', '--x'], ['keyword', '!important']]);
  });
  it('HTML and SVG, with script and style inside', () => {
    check('html', '<!DOCTYPE html><!-- c --><svg viewBox="0 0 1 1">it\'s &amp;<style>a{color:red}</style><script>let a = "</p>";</script></svg>', [['keyword', '<!DOCTYPE html>'], ['comment', '<!-- c -->'], ['tag', 'svg'], ['property', 'viewBox'], ['string', '"0 0 1 1"'], ['number', '&amp;'], ['property', 'color'], ['keyword', 'let'], ['string', '"</p>"']]);
  });
  it('Python', () => {
    check('python', '@cache\nclass Comb(Base):\n    def fill(self, n=6):\n        """doc # x"""\n        return print(self.n)', [['function', '@cache'], ['type', 'Comb'], ['function', 'fill'], ['number', '6'], ['string', '"""doc # x"""'], ['keyword', 'return'], ['function', 'print'], ['property', 'n']]);
  });
  it('PowerShell', () => {
    check('powershell', '<# c #>\nfunction Get-Bee { param([string]$Name) if ($Name -eq "a") { Get-Item -Path $Name } }', [['comment', '<# c #>'], ['keyword', 'function'], ['function', 'Get-Bee'], ['type', '[string]'], ['property', '$Name'], ['operator', '-eq'], ['property', '-Path'], ['string', '"a"']]);
  });
  it('shell and cmd', () => {
    check('shell', 'if [ -f x ]; then\n  ls --all "$HOME" | wc -l\nfi', [['keyword', 'if'], ['function', 'ls'], ['property', '--all'], ['string', '"$HOME"'], ['function', 'wc'], ['operator', '|']]);
    check('cmd', '@echo off\nREM note\n:top\nset A=%PATH%\nif "%A%"=="" goto top', [['keyword', 'echo'], ['comment', 'REM note'], ['type', ':top'], ['property', '%PATH%'], ['string', '"%A%"'], ['keyword', 'goto']]);
  });
  it('YAML', () => {
    check('yaml', '---\nname: hive # c\ncount: 3\nok: true\nlist:\n  - &a "x"\ntext: |\n  # not a comment\n  more\nurl: http://a.b', [['property', 'name'], ['string', 'hive'], ['comment', '# c'], ['number', '3'], ['keyword', 'true'], ['type', '&a'], ['string', '# not a comment'], ['string', 'http://a.b']]);
  });
  it('never loses a character or hangs on broken input', () => {
    const junk = '"\'`/*<!--{[(<a b="\n@"\n$ { } \\ %% :: | > ~ # ${';
    for (const lang of ['js', 'ts', 'json', 'css', 'html', 'python', 'powershell', 'shell', 'cmd', 'yaml'] as Lang[]) check(lang, junk + junk, []);
  });
});

describe('honey code view', () => {
  it('shows a hostile file only as text', () => {
    const html = view('<script>alert(1)</script><img src=x onerror=alert(2)>', 'html', 'bad.html');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;');
  });
  it('hides secrets and keeps the line numbers', () => {
    const key = '-----BEGIN RSA PRIVATE KEY-----\nabc\ndef\n-----END RSA PRIVATE KEY-----';
    const src = `const password = "hunter2hunter2";\n${key}\nlet a;\n`;
    const lines = codeLines(src, 'ts', true);
    expect(lines).toHaveLength(6);
    const shown = lines.map((l) => l.map((p) => p.s).join('')).join('\n');
    expect(shown).not.toMatch(/hunter2|abc|def/);
    expect(view(src, 'ts')).not.toMatch(/hunter2|abc|def/);
    expect(view('const x = 1;', 'ts', '.env')).not.toContain('const');
  });
  it('leaves a very large file plain, quickly', () => {
    const big = 'const a = "b"; // c\n'.repeat(13000);
    expect(tooBig(big)).toBe(true);
    const from = Date.now();
    const html = view(big, 'ts');
    expect(Date.now() - from).toBeLessThan(2000);
    expect(html).toContain('Too large to colour');
    expect(html).not.toContain('tk-');
  });
  it('colours the biggest file it takes, quickly', () => {
    for (const src of ['a'.repeat(119_000), '/'.repeat(119_000), '<a '.repeat(39_000), '{'.repeat(2_000) + 'x '.repeat(50_000)]) {
      for (const lang of ['ts', 'css', 'html', 'yaml'] as Lang[]) {
        const from = Date.now();
        tokenize(src, lang);
        expect(Date.now() - from, `${lang} ${src.slice(0, 4)}`).toBeLessThan(3000);
      }
    }
  });
});
