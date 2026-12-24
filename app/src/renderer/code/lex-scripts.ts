// V1.9.2: Python, PowerShell, shell, cmd and YAML. Every loop step takes at least one character.
import { NUMBER, SPACE, Scan, words } from './scan';

const PY = words('False None True and as assert async await break case class continue def del elif else except finally for from global if import in is lambda match nonlocal not or pass raise return try while with yield');
const PS = words('begin break catch class continue data do dynamicparam else elseif end enum exit filter finally for foreach from function if in param process return switch throw trap try until using while');
const SH = words('case do done elif else esac exit export fi for function if in local readonly return set shift source then unset until while');
const CMD = words('call cd chdir cls copy del dir echo else endlocal errorlevel exist exit for goto if in md mkdir move not popd pushd rd ren rmdir set setlocal shift start title type do defined equ neq lss leq gtr geq');

export function lexPython(sc: Scan): void {
  let declares: 'function' | 'type' | null = null;
  let dot = false;
  while (!sc.done) {
    if (sc.eat('plain', SPACE) || sc.eat('comment', /#[^\n]*/y)) continue;
    if (sc.eat('string', /[rbuf]{0,2}(?:"""(?:\\[\s\S]|[^\\])*?(?:"""|$)|'''(?:\\[\s\S]|[^\\])*?(?:'''|$)|"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*')/iy)) continue;
    if (sc.eat('function', /@[\w.]+/y) || (/[\d.]/.test(sc.src[sc.i]) && sc.eat('number', NUMBER))) continue;
    const id = sc.at(/[A-Za-z_\u00c0-\uffff][\w\u00c0-\uffff]*/y);
    if (id) {
      const w = id[0];
      const call = /\s*\(/y;
      call.lastIndex = sc.i + w.length;
      if (PY.has(w) && !dot) {
        sc.put('keyword', w);
        declares = w === 'def' ? 'function' : w === 'class' ? 'type' : null;
      } else {
        sc.put(declares ?? (/^[A-Z](?=.*[a-z])/.test(w) ? 'type' : call.test(sc.src) ? 'function' : dot ? 'property' : 'plain'), w);
        declares = null;
      }
      dot = false;
      continue;
    }
    dot = sc.src[sc.i] === '.';
    sc.one('operator');
  }
}

export function lexPowerShell(sc: Scan): void {
  while (!sc.done) {
    if (sc.eat('plain', SPACE) || sc.eat('comment', /<#[\s\S]*?(?:#>|$)|#[^\n]*/y)) continue;
    if (sc.eat('string', /@"[\s\S]*?(?:\n"@|$)|@'[\s\S]*?(?:\n'@|$)|"(?:`[\s\S]|""|[^"`])*(?:"|$)|'(?:''|[^'])*(?:'|$)/y)) continue;
    if (sc.eat('property', /\$(?:\{[^}\n]*\}|[\w:?]+)/y)) continue;
    if (sc.eat('type', /\[[A-Za-z_][\w.]*(?:\[\])?\](?!\()/y)) continue;
    if (sc.eat('operator', /-(?:eq|ne|gt|lt|ge|le|like|notlike|match|notmatch|contains|notcontains|in|notin|and|or|not|is|isnot|as|replace|split|join|f)\b/iy)) continue;
    if (sc.eat('property', /(?<=\s)-[A-Za-z]\w*/y) || sc.eat('function', /[A-Za-z]+-[A-Za-z]\w*/y)) continue;
    if (/\d/.test(sc.src[sc.i]) && sc.eat('number', /\d+(?:\.\d+)?(?:[kmgt]b)?/iy)) continue;
    const id = sc.at(/[A-Za-z_]\w*/y);
    if (id) sc.put(PS.has(id[0].toLowerCase()) ? 'keyword' : 'plain', id[0]);
    else if (!sc.eat('plain', /`[\s\S]/y)) sc.one('operator');
  }
}

export function lexShell(sc: Scan): void {
  let command = true; // the next word names a command
  while (!sc.done) {
    const sp = sc.at(SPACE);
    if (sp) {
      if (sp[0].includes('\n')) command = true;
      sc.put('plain', sp[0]);
      continue;
    }
    if (sc.eat('comment', /(?<![^\s;])#[^\n]*/y)) continue;
    if (sc.eat('string', /"(?:\\[\s\S]|[^"\\])*(?:"|$)|'[^']*(?:'|$)/y) || sc.eat('property', /\$(?:\{[^}\n]*\}|\w+|[@*#?$!-])/y)) {
      command = false;
      continue;
    }
    if (sc.eat('operator', /&&|\|\||\$\(|[;|&(]/y)) {
      command = true;
      continue;
    }
    if (sc.eat('property', /(?<=\s)--?[A-Za-z][\w-]*/y)) continue;
    const id = sc.at(/[A-Za-z_./~][\w./~-]*/y);
    if (id) {
      const assigned = sc.src[sc.i + id[0].length] === '=';
      const kw = SH.has(id[0]);
      sc.put(kw ? 'keyword' : assigned ? 'property' : command ? 'function' : 'plain', id[0]);
      command = kw && /^(then|do|else|if|elif|while|until)$/.test(id[0]);
    } else if (!sc.eat('number', /\d+/y)) sc.one('operator');
  }
}

export function lexCmd(sc: Scan): void {
  while (!sc.done) {
    if (sc.eat('plain', SPACE) || sc.eat('comment', /(?<=^[ \t]*@?)(?:rem\b|::)[^\n]*/imy)) continue;
    if (sc.eat('type', /(?<=^[ \t]*):[\w.-]+/my) || sc.eat('string', /"[^"\n]*"?/y)) continue;
    if (sc.eat('property', /%%~?\w|%~?[\w*]+%?|!\w+!/y) || sc.eat('property', /(?<=\s)\/[A-Za-z?]\b/y)) continue;
    if (/\d/.test(sc.src[sc.i]) && sc.eat('number', /\d+\b/y)) continue;
    const id = sc.at(/[A-Za-z_][\w.-]*/y);
    if (id) sc.put(CMD.has(id[0].toLowerCase()) ? 'keyword' : 'plain', id[0]);
    else sc.one('operator');
  }
}

export function lexYaml(sc: Scan): void {
  let block = -1; // indent of the line that opened a `|` or `>` block of text
  while (!sc.done) {
    if (block >= 0 && (sc.i === 0 || sc.src[sc.i - 1] === '\n')) {
      const line = sc.at(/( *)([^\n]*)\n?/y);
      if (line && (!line[2] || line[1].length > block)) {
        sc.put('string', line[0]);
        continue;
      }
      block = -1;
    }
    if (sc.eat('plain', /[ \t\r]+|\n/y) || sc.eat('comment', /(?<![^\s])#[^\n]*/y)) continue;
    if (sc.eat('operator', /(?:---|\.\.\.)(?=\s|$)|-(?=\s)/y)) continue;
    if (sc.eat('property', /(?:"(?:\\.|[^"\\\n])*"|'[^'\n]*'|[^\s:#"'{}[\],&*!|>-][^:#\n{}[\],]*?|-[^\s:][^:#\n]*?)(?=[ \t]*:(?:\s|$|[,}\]]))/y)) continue;
    if (sc.eat('string', /"(?:\\[\s\S]|[^"\\])*(?:"|$)|'(?:''|[^'])*(?:'|$)/y) || sc.eat('type', /[&*][\w-]+/y) || sc.eat('tag', /![\w!./-]*/y)) continue;
    const opens = sc.at(/[|>][+-]?\d*(?=[ \t]*(?:\n|$))/y);
    if (opens) {
      const from = sc.src.lastIndexOf('\n', sc.i) + 1;
      block = /^ */.exec(sc.src.slice(from, sc.i))![0].length;
      sc.put('operator', opens[0]);
      sc.eat('plain', /[ \t\r]*\n/y);
      continue;
    }
    if (sc.eat('keyword', /(?:true|false|null|yes|no|on|off|~)(?=[ \t]*(?:[,}\]\n#]|$))/iy)) continue;
    if (sc.eat('number', /-?\d+(?:\.\d+)?(?=[ \t]*(?:[,}\]\n#]|$))/y)) continue;
    if (sc.eat('operator', /[:{}[\],]/y)) continue;
    if (!sc.eat('string', /[^\s,{}[\]#:](?:[^,{}[\]\n#:]|:(?!\s))*/y)) sc.one();
  }
}
