// Pattern-based detector for sensitive text (keys, tokens, passwords). Pure and side-effect free.
// Detection is imperfect: false negatives leak, false positives blur harmless words. Manual toggles cover both.
export type Range = [number, number];

const PLACEHOLDER = /^(true|false|null|none|nil|undefined|todo|tbd|example|changeme|your[-_a-z]*|<.*>|\$\{.*\}|\{\{.*\}\}|\*+|x{3,}|\.{3,})$/i;

interface Rule {
  re: RegExp;
  /** true: the secret is the last capture group (value only); false: the whole match. */
  tail?: boolean;
}

const RULES: Rule[] = [
  { re: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g },
  { re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/g },
  { re: /\bgithub_pat_[A-Za-z0-9_]{30,}\b/g },
  { re: /\bsk-[A-Za-z0-9_-]{20,}\b/g },
  { re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g },
  { re: /\bBearer\s+([A-Za-z0-9._~+/=-]{16,})/g, tail: true },
  { re: /:\/\/[^\s/:@]+:([^\s/@]{3,})(?=@)/g, tail: true }, // lookahead: the match must END at the password, or the span is shifted by the "@"
  {
    re: /\b(?:[a-z0-9_.-]*(?:password|passwd|passphrase|secret|token|api[_-]?key|apikey|access[_-]?key|private[_-]?key|credential)[a-z0-9_.-]*|pwd)["']?\s*[:=]\s*["']?([^\s"',;)\]}]{6,})/gi,
    tail: true,
  },
];

// A long mixed-case/digit run (or pure hex) with no spaces looks like a key. Paths and plain slugs are skipped.
const LONG = /(?<![A-Za-z0-9+/_.-])[A-Za-z0-9+/_-]{40,}={0,2}(?![A-Za-z0-9+/_-])/g;
const looksLikeKey = (s: string): boolean => /^[0-9a-f]{40,}$/i.test(s) || (/[a-z]/.test(s) && /[A-Z]/.test(s) && /\d/.test(s));

export function findSensitive(text: string): Range[] {
  const out: Range[] = [];
  for (const { re, tail } of RULES) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (m[0].length === 0) re.lastIndex++;
      if (tail) {
        const v = m[m.length - 1];
        if (!v || PLACEHOLDER.test(v)) continue;
        const end = m.index + m[0].length;
        out.push([end - v.length, end]);
      } else out.push([m.index, m.index + m[0].length]);
    }
  }
  LONG.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = LONG.exec(text))) if (looksLikeKey(m[0])) out.push([m.index, m.index + m[0].length]);
  return merge(out);
}

function merge(rs: Range[]): Range[] {
  const sorted = rs.slice().sort((a, b) => a[0] - b[0]);
  const out: Range[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  }
  return out;
}

export type Segment = { text: string; secret: boolean };

/** Split into plain and secret pieces. With `all` the whole text is one secret piece (manual "blur this file"). */
export function segments(text: string, all = false): Segment[] {
  if (!text) return [];
  if (all) return [{ text, secret: true }];
  const out: Segment[] = [];
  let at = 0;
  for (const [s, e] of findSensitive(text)) {
    if (s > at) out.push({ text: text.slice(at, s), secret: false });
    out.push({ text: text.slice(s, e), secret: true });
    at = e;
  }
  if (at < text.length) out.push({ text: text.slice(at), secret: false });
  return out;
}

/** Hidden stand-in shown in the DOM instead of the secret, so the real text is never on the page. */
export const mask = (s: string): string => '\u2022'.repeat(Math.min(Math.max(s.length, 6), 16));

/** Whole-file sensitive by name: env files, key files, credential stores. */
export function isSensitivePath(rel: string): boolean {
  const name = rel.slice(rel.lastIndexOf('/') + 1).toLowerCase();
  return /^\.env(\..*)?$/.test(name) || /\.(pem|key|pfx|p12|ppk|kdbx)$/.test(name) || /^id_(rsa|dsa|ecdsa|ed25519)/.test(name) || /^(credentials?|secrets?)(\.|$)/.test(name) || name === '.npmrc' || name === '.netrc';
}
