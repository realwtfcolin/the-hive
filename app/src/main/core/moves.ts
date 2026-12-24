// Which vanished file is which new one (V1.7.2). Pure. Same content = same hash and size; a file whose content is not read
// (very large) needs the same name and size. Anything ambiguous is left alone: it stays a delete and a new file.
export interface Side {
  rel: string;
  rec: { hash: string; size: number };
}

const nameOf = (rel: string): string => rel.slice(rel.lastIndexOf('/') + 1);

function grouped(list: Side[], key: (s: Side) => string): Map<string, Side[]> {
  const out = new Map<string, Side[]>();
  for (const s of list) {
    const k = key(s);
    const g = out.get(k);
    if (g) g.push(s);
    else out.set(k, [s]);
  }
  return out;
}

export const SAME_NAME = 0.6; // share of lines two same-named files must have in common to be one edited file
export const OTHER_NAME = 0.9; // and two differently named ones

const linesOf = (text: string): string[] => text.split('\n').map((l) => l.trim()).filter(Boolean);

/** How alike two texts are, 0..1: the lines they share. */
export function alike(a: string, b: string): number {
  const [x, y] = [linesOf(a), linesOf(b)];
  if (!x.length || !y.length) return 0;
  const left = new Map<string, number>();
  for (const l of x) left.set(l, (left.get(l) ?? 0) + 1);
  let shared = 0;
  for (const l of y) {
    const n = left.get(l);
    if (n) (shared++, left.set(l, n - 1));
  }
  return (2 * shared) / (x.length + y.length);
}

/** Moved and edited: pairs [gone, born] whose texts are alike, only when neither has a second candidate. */
export async function pairEdited<G extends Side, B extends Side>(gone: G[], born: B[], text: (s: Side) => Promise<string | null>): Promise<Array<[G, B]>> {
  const found: Array<[G, B]> = [];
  const few = gone.length * born.length <= 400; // beyond that only same names are compared
  for (const g of gone) {
    for (const b of born) {
      const same = nameOf(g.rel) === nameOf(b.rel);
      if (g.rel === b.rel || (!same && !few)) continue;
      const [x, y] = [await text(g), await text(b)];
      if (x !== null && y !== null && alike(x, y) >= (same ? SAME_NAME : OTHER_NAME)) found.push([g, b]);
    }
  }
  return found.filter(([g, b]) => found.filter((f) => f[0] === g || f[1] === b).length === 1);
}

/** Pairs [gone, born]. `readLimit` = the largest size whose hash is made from the content. */
export function pairMoves<G extends Side, B extends Side>(gone: G[], born: B[], readLimit: number): Array<[G, B]> {
  const content = (s: Side): string => (s.rec.size > readLimit ? `big ${s.rec.size} ${nameOf(s.rel)}` : `${s.rec.size} ${s.rec.hash}`);
  const out: Array<[G, B]> = [];
  const news = grouped(born, content);
  for (const [k, from] of grouped(gone, content)) {
    const to = news.get(k);
    if (!to) continue;
    // One of each is certain (empty files all look alike: they also need the name). Else only a name can tell them apart.
    if (from.length === 1 && to.length === 1 && (from[0].rec.size > 0 || nameOf(from[0].rel) === nameOf(to[0].rel))) {
      out.push([from[0] as G, to[0] as B]);
      continue;
    }
    const named = grouped(to, (s) => nameOf(s.rel));
    for (const [name, a] of grouped(from, (s) => nameOf(s.rel))) {
      const b = named.get(name);
      if (a.length === 1 && b?.length === 1) out.push([a[0] as G, b[0] as B]);
    }
  }
  return out;
}
