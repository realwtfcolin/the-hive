// V1.9.2: the shared part of the little tokenizer. Tokens are plain data and always add up to the input text.
export type Kind = 'plain' | 'comment' | 'string' | 'number' | 'keyword' | 'function' | 'type' | 'property' | 'operator' | 'tag';
export interface Token {
  k: Kind;
  s: string;
}

export class Scan {
  i = 0;
  readonly out: Token[] = [];
  constructor(readonly src: string) {}

  get done(): boolean {
    return this.i >= this.src.length;
  }
  /** Add text as one kind (joined with the token before it when the kind is the same) and move past it. */
  put(k: Kind, s: string): void {
    if (!s) return;
    const last = this.out[this.out.length - 1];
    if (last && last.k === k) last.s += s;
    else this.out.push({ k, s });
    this.i += s.length;
  }
  /** What a sticky (`y`) pattern finds right here. */
  at(re: RegExp): RegExpExecArray | null {
    re.lastIndex = this.i;
    return re.exec(this.src);
  }
  /** Take the pattern as one kind when it is right here. */
  eat(k: Kind, re: RegExp): boolean {
    const m = this.at(re);
    if (!m || !m[0]) return false;
    this.put(k, m[0]);
    return true;
  }
  /** One character nobody claimed. */
  one(k: Kind = 'plain'): void {
    this.put(k, this.src[this.i]);
  }
}

export const words = (s: string): Set<string> => new Set(s.split(' '));
export const NUMBER = /(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)[nj]?/y;
export const SPACE = /\s+/y;
