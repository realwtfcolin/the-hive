// Line diff (LCS) for change events. Pure; no disk access.
export interface DiffLine {
  op: 'add' | 'del' | 'same';
  text: string;
}
export interface DiffResult {
  lines: DiffLine[];
  added: number;
  removed: number;
}

const MAX_LINES = 4000;

export function diffLines(oldText: string, newText: string): DiffResult {
  const a = oldText.split(/\r?\n/);
  const b = newText.split(/\r?\n/);
  // Trim common head and tail so the LCS table stays small.
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let ta = a.length;
  let tb = b.length;
  while (ta > head && tb > head && a[ta - 1] === b[tb - 1]) {
    ta--;
    tb--;
  }
  const ma = a.slice(head, ta);
  const mb = b.slice(head, tb);
  const lines: DiffLine[] = a.slice(0, head).map((text) => ({ op: 'same' as const, text }));
  if (ma.length > MAX_LINES || mb.length > MAX_LINES) {
    ma.forEach((text) => lines.push({ op: 'del', text }));
    mb.forEach((text) => lines.push({ op: 'add', text }));
  } else {
    const n = ma.length;
    const m = mb.length;
    const t: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--) t[i][j] = ma[i] === mb[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (ma[i] === mb[j]) {
        lines.push({ op: 'same', text: ma[i] });
        i++;
        j++;
      } else if (t[i + 1][j] >= t[i][j + 1]) lines.push({ op: 'del', text: ma[i++] });
      else lines.push({ op: 'add', text: mb[j++] });
    }
    while (i < n) lines.push({ op: 'del', text: ma[i++] });
    while (j < m) lines.push({ op: 'add', text: mb[j++] });
  }
  a.slice(ta).forEach((text) => lines.push({ op: 'same', text }));
  return {
    lines,
    added: lines.filter((l) => l.op === 'add').length,
    removed: lines.filter((l) => l.op === 'del').length,
  };
}
