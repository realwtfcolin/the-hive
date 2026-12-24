// V1.9.2: JavaScript / TypeScript / JSX / TSX, JSON, CSS and HTML / SVG. Every loop step takes at least one character.
import { NUMBER, SPACE, Scan, words } from './scan';

const KEYWORDS = words('abstract as asserts async await break case catch class const continue debugger declare default delete do else enum export extends false finally for from function get if implements import in infer instanceof interface is keyof let namespace new null of private protected public readonly return satisfies set static super switch this throw true try type typeof undefined var void while with yield');
const BUILTIN_TYPES = words('any bigint boolean never number object string symbol unknown');
/** After these words a `/` starts a pattern and a `<` can start a tag. */
const BEFORE_VALUE = words('return typeof case delete void throw new in of instanceof yield await else do default');

const REGEX = /\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\/[a-z]*/y;
const STRING = /"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'/y;
const BLOCK_COMMENT = /\/\*[\s\S]*?(?:\*\/|$)/y;
const LINE_COMMENT = /\/\/[^\n]*/y;
const IDENT = /[A-Za-z_$\u00c0-\uffff][\w$\u00c0-\uffff]*/y;
// `<name`, `</name`, `<>` or `</>`; not a generic such as `<T,>` or `<T extends X>`.
const JSX_OPEN = /<(\/?)((?:[A-Za-z][\w.:-]*)?)(?=[\s/>{])(?!\s*(?:,|extends\b))/y;

type Frame =
  | { m: 'code'; depth: number } // braces opened inside `${…}` or `{…}`
  | { m: 'template' }
  | { m: 'jsxTag'; closing: boolean }
  | { m: 'jsxText' };

export function lexScript(sc: Scan, jsx: boolean, end: RegExp | null = null): void {
  const stack: Frame[] = [{ m: 'code', depth: 0 }];
  let value = false; // the last thing was a value, so `/` divides and `<` compares
  let dot = false;
  let declares: 'function' | 'type' | null = null;
  while (!sc.done) {
    if (end && sc.at(end)) return;
    const f = stack[stack.length - 1];
    if (f.m === 'template') {
      if (sc.eat('string', /(?:\\[\s\S]|[^`\\$]|\$(?!\{))+/y)) continue;
      if (sc.eat('operator', /\$\{/y)) {
        stack.push({ m: 'code', depth: 0 });
        value = false;
      } else {
        sc.one('string');
        stack.pop();
        value = true;
      }
      continue;
    }
    if (f.m === 'jsxText') {
      if (sc.eat('plain', /[^<{]+/y)) continue;
      if (sc.eat('operator', /\{/y)) {
        stack.push({ m: 'code', depth: 0 });
        value = false;
        continue;
      }
      const t = sc.at(JSX_OPEN);
      if (!t) {
        sc.one();
        continue;
      }
      sc.put('operator', '<' + t[1]);
      sc.put('tag', t[2]);
      stack.push({ m: 'jsxTag', closing: t[1] === '/' });
      continue;
    }
    if (f.m === 'jsxTag') {
      if (sc.eat('plain', SPACE) || sc.eat('comment', BLOCK_COMMENT) || sc.eat('string', /"[^"]*"|'[^']*'/y)) continue;
      if (sc.eat('operator', /\/>/y)) {
        stack.pop();
        value = true;
      } else if (sc.eat('operator', />/y)) {
        stack.pop();
        if (!f.closing) stack.push({ m: 'jsxText' });
        else {
          if (stack[stack.length - 1].m === 'jsxText') stack.pop();
          value = true;
        }
      } else if (sc.eat('operator', /\{/y)) {
        stack.push({ m: 'code', depth: 0 });
        value = false;
      } else if (!sc.eat('property', /[A-Za-z_][\w:.-]*/y)) sc.one('operator');
      continue;
    }
    if (sc.eat('plain', SPACE) || sc.eat('comment', LINE_COMMENT) || sc.eat('comment', BLOCK_COMMENT)) continue;
    if (sc.eat('string', STRING)) {
      value = true;
      dot = false;
      continue;
    }
    if (sc.eat('string', /`/y)) {
      stack.push({ m: 'template' });
      continue;
    }
    if (!value && sc.eat('string', REGEX)) {
      value = true;
      continue;
    }
    if (jsx && !value) {
      const t = sc.at(JSX_OPEN);
      if (t && !t[1]) {
        sc.put('operator', '<');
        sc.put('tag', t[2]);
        stack.push({ m: 'jsxTag', closing: false });
        continue;
      }
    }
    if (/[\d.]/.test(sc.src[sc.i]) && sc.eat('number', NUMBER)) {
      value = true;
      continue;
    }
    const id = sc.at(IDENT);
    if (id) {
      const w = id[0];
      const rest = /\s*(\??\.|\(|<[\w\s,[\]|.]*>\s*\(|\??:(?!:))?/y;
      rest.lastIndex = sc.i + w.length;
      const next = rest.exec(sc.src)?.[1] ?? '';
      const called = next.endsWith('(');
      if (!dot && KEYWORDS.has(w) && !next.endsWith(':')) {
        sc.put('keyword', w);
        declares = w === 'function' ? 'function' : w === 'class' || w === 'interface' || w === 'type' || w === 'enum' ? 'type' : null;
        value = !BEFORE_VALUE.has(w) && (w === 'this' || w === 'super' || w === 'true' || w === 'false' || w === 'null' || w === 'undefined');
      } else {
        if (declares) sc.put(declares, w);
        else if (called) sc.put(/^[A-Z]/.test(w) && !dot ? 'type' : 'function', w);
        else if (dot || next.endsWith(':')) sc.put('property', w);
        else if (/^[A-Z](?=.*[a-z])/.test(w) || BUILTIN_TYPES.has(w)) sc.put('type', w);
        else sc.put('plain', w);
        declares = null;
        value = true;
      }
      dot = false;
      continue;
    }
    const c = sc.src[sc.i];
    if (c === '{') f.depth++;
    else if (c === '}') {
      if (f.depth === 0 && stack.length > 1) {
        sc.one('operator');
        stack.pop();
        value = false;
        continue;
      }
      f.depth--;
    }
    dot = c === '.';
    value = c === ')' || c === ']' || c === '}';
    sc.one('operator');
  }
}

export function lexJson(sc: Scan): void {
  while (!sc.done) {
    if (sc.eat('plain', SPACE) || sc.eat('comment', LINE_COMMENT) || sc.eat('comment', BLOCK_COMMENT)) continue;
    const str = sc.at(/"(?:\\.|[^"\\\n])*"/y);
    if (str) {
      const colon = /\s*:/y;
      colon.lastIndex = sc.i + str[0].length;
      sc.put(colon.test(sc.src) ? 'property' : 'string', str[0]);
    } else if (!sc.eat('number', /-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y) && !sc.eat('keyword', /(?:true|false|null)\b/y) && !sc.eat('plain', /\w+/y)) sc.one('operator');
  }
}

export function lexCss(sc: Scan, end: RegExp | null = null): void {
  let depth = 0;
  let start = true; // at the start of a rule or declaration
  let selector = true;
  while (!sc.done) {
    if (end && sc.at(end)) return;
    if (sc.eat('plain', SPACE) || sc.eat('comment', BLOCK_COMMENT)) continue;
    if (start) {
      // A `{` before the next `;` or `}` means this is a selector, not a declaration.
      selector = depth === 0 || !!sc.at(/(?:\/\*[\s\S]*?\*\/|"[^"\n]*"|'[^'\n]*'|[^{};"'/]|\/(?!\*))*\{/y);
      start = false;
    }
    if (sc.eat('string', STRING) || sc.eat('keyword', /@[\w-]+|!\s*important\b/y)) continue;
    const c = sc.src[sc.i];
    if (c === '{' || c === '}' || c === ';') {
      depth = Math.max(0, depth + (c === '{' ? 1 : c === '}' ? -1 : 0));
      start = true;
      sc.one('operator');
      continue;
    }
    if (selector) {
      if (sc.eat('type', /[.#]-?[A-Za-z_\\][\w\\-]*/y) || sc.eat('function', /::?[A-Za-z-]+/y)) continue;
      if (sc.eat('number', /-?(?:\d*\.)?\d+(?:%|[a-z]+)?/y) || sc.eat('tag', /[A-Za-z][\w-]*/y)) continue;
    } else {
      const name = sc.at(/-{0,2}[A-Za-z_][\w-]*(?=\s*:)/y);
      if (name) {
        sc.put('property', name[0]);
        continue;
      }
      if (sc.eat('number', /#[\da-fA-F]{3,8}\b|-?(?:\d*\.)?\d+(?:%|[a-z]+\b)?/y) || sc.eat('property', /--[\w-]+/y)) continue;
      if (sc.eat('function', /[A-Za-z-]+(?=\()/y) || sc.eat('plain', /[A-Za-z_][\w-]*/y)) continue;
    }
    sc.one('operator');
  }
}

export function lexMarkup(sc: Scan): void {
  while (!sc.done) {
    if (sc.eat('comment', /<!--[\s\S]*?(?:-->|$)/y) || sc.eat('keyword', /<[!?][^>]*>?/y) || sc.eat('number', /&#?\w+;/y)) continue;
    const t = sc.at(/<(\/?)([A-Za-z][\w:.-]*)/y);
    if (!t) {
      if (!sc.eat('plain', /[^<&]+/y)) sc.one();
      continue;
    }
    sc.put('operator', '<' + t[1]);
    sc.put('tag', t[2]);
    let selfClosed = false;
    while (!sc.done) {
      if (sc.eat('plain', SPACE)) continue;
      if (sc.eat('operator', /\/>/y)) {
        selfClosed = true;
        break;
      }
      if (sc.eat('operator', />/y) || sc.at(/</y)) break;
      if (sc.eat('string', /"[^"]*(?:"|$)|'[^']*(?:'|$)/y)) continue;
      if (!sc.eat('property', /[^\s"'<>/=]+(?=[\s=/>]|$)/y)) sc.one('operator');
    }
    const name = t[2].toLowerCase();
    if (!t[1] && !selfClosed && name === 'script') lexScript(sc, false, /<\/script/iy);
    else if (!t[1] && !selfClosed && name === 'style') lexCss(sc, /<\/style/iy);
  }
}
