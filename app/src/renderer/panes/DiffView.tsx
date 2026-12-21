// Line diff for one change. Every line goes through <Redact>, so secrets stay hidden here too.
import type { ChangeItem } from '../app/types';
import { labelOf } from './changes-model';
import { Redact } from './Redact';

const MAX_SHOWN = 400;

export function DiffView({ item }: { item: ChangeItem }) {
  const d = item.diff;
  return (
    <div className="diff" role="region" aria-label={`Diff for ${item.path}`}>
      <div className="diff-head">
        <strong>{item.path}</strong>
        {item.from && <span> (from {item.from})</span>}
        <span className="diff-meta">
          {' '}
          · {labelOf(item)}
          {d ? ` · +${d.added} −${d.removed}` : ''}
        </span>
      </div>
      {!d && <div className="diff-none">No diff available: the old content was not saved before this change.</div>}
      {d && (
        <pre className="diff-body">
          {d.lines
            .map((l, i) => ({ l, i }))
            .filter(({ l }) => l.op !== 'same')
            .slice(0, MAX_SHOWN)
            .map(({ l, i }) => (
              <div key={i} className={`dl dl-${l.op}`}>
                <span className="dl-sign">{l.op === 'add' ? '+' : '−'}</span>
                <Redact text={l.text} fileKey={item.path} />
              </div>
            ))}
        </pre>
      )}
    </div>
  );
}
