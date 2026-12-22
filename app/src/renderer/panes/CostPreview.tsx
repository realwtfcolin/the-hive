// The preview of a file on the context list. These files can lie outside the vault, so main reads them by their place on the list.
import { useEffect, useState } from 'react';
import type { CostItem } from '../app/types';
import { Icon } from '../design/icons';
import { Redact } from './Redact';

export function CostPreview({ item }: { item: CostItem }) {
  const [got, setGot] = useState<{ id: string; text: string; truncated: boolean } | null>(null);
  const [failed, setFailed] = useState('');
  useEffect(() => {
    let live = true;
    setFailed('');
    window.hive.readCost(item.id).then((d) => live && setGot({ id: item.id, ...d })).catch(() => live && setFailed('This file could not be read.'));
    return () => {
      live = false;
    };
  }, [item.id]);
  const facts: Array<[string, string]> = [['Every session', `~${item.every.toLocaleString('en-US')} tokens`], ['On use', `~${item.used.toLocaleString('en-US')} tokens`], ['Path', item.where]];
  return (
    <aside className="preview" aria-label="Preview">
      <header className="preview-head"><Icon name="hive" size={34} className="cost-mark" /><h2 className="preview-title">{item.name}</h2></header>
      <dl className="facts facts-wide">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {failed && <div className="preview-note" role="alert">{failed}</div>}
      {got?.id === item.id && (
        <div className="preview-body">
          <pre className="md-pre"><Redact text={got.text} fileKey={item.where} /></pre>
          {got.truncated && <p className="muted">Showing the first 256 KB only.</p>}
        </div>
      )}
    </aside>
  );
}
