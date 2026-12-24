// The ten with the most tokens: three on a podium, seven in panels that get smaller, and the rest behind a More button.
import { useState } from 'react';
import type { CostItem } from '../app/types';
import { Icon, type IconName } from '../design/icons';
import { CostList } from './CostList';
import { TokenArt, TokenPile, TokenStack } from './TokenArt';

export const KINDS: Record<CostItem['kind'], [string, IconName]> = {
  instructions: ['Instructions', 'claude-md'], memory: ['Memory', 'memory'], skill: ['Skill', 'skill'], agent: ['Agent', 'agent'], vault: ['Vault role or skill', 'note'],
};
export const count = (v: number): string => v.toLocaleString('en-US');

export interface Entry { id: string; name: string; kind: string; icon: IconName; n: number; where: string; split?: string[] }
/** Without `onPick` the places are not buttons: there is nothing to open. */
export interface Ranked { items: Entry[]; picked?: string | null; onPick?: (id: string) => void }

function Kind({ i }: { i: Entry }) {
  return <span className="rank-kind"><Icon name={i.icon} size={13} /> {i.kind}</span>;
}
function Split({ i }: { i: Entry }) {
  return i.split ? <span className="rank-split">{i.split.map((s) => <span key={s}>{s}</span>)}</span> : null;
}

/** `items` are sorted, the most tokens first. */
export function Podium({ title, items, picked, onPick }: Ranked & { title: string }) {
  const [more, setMore] = useState(false);
  const rest = items.slice(10);
  const Tag = onPick ? 'button' : 'div';
  const props = (i: Entry, rank: number) => onPick
    ? { type: 'button' as const, 'data-sound': 'click', className: 'rank-card', title: i.where, 'aria-pressed': picked === i.id, onClick: () => onPick(i.id), 'aria-label': `Number ${rank}: ${i.name}, ${i.kind}, about ${count(i.n)} tokens` }
    : { className: 'rank-card', title: i.where };
  return (
    <div className="ranking">
      <ol className="podium">
        {items.slice(0, 3).map((i, at) => (
          <li key={i.id} className={`place place-${at + 1}`}>
            <Tag {...props(i, at + 1)}>
              <TokenArt place={(at + 1) as 1 | 2 | 3} />
              <span className="step">
                <span className="medal"><b>{at + 1}</b></span>
                <b className="rank-name">{i.name}</b>
                <Kind i={i} />
                <span className="rank-n"><b>{count(i.n)}</b> tokens</span>
                <Split i={i} />
              </span>
            </Tag>
          </li>
        ))}
      </ol>
      {items.length > 3 && (
        <ol className="runners" start={4}>
          {items.slice(3, 10).map((i, at) => (
            <li key={i.id} className={`runner runner-${at + 4}`}>
              <Tag {...props(i, at + 4)}>
                {at < 3 ? <TokenPile place={(at + 4) as 4 | 5 | 6} /> : <TokenStack coins={7 - at} />}
                <span className="runner-text">
                  <b className="rank-name"><i>{at + 4}</i> {i.name}</b>
                  <Kind i={i} />
                  <span className="rank-n"><b>{count(i.n)}</b> tokens</span>
                  <Split i={i} />
                </span>
              </Tag>
            </li>
          ))}
        </ol>
      )}
      {rest.length > 0 && <button type="button" className="chip ranking-more" data-sound="none" aria-haspopup="dialog" aria-label={`More: ${title}, ${rest.length} smaller ones`} onClick={() => setMore(true)}>More ({rest.length})</button>}
      {more && <CostList title={title} items={rest} from={11} picked={picked} onPick={onPick && ((id) => { setMore(false); onPick(id); })} onClose={() => setMore(false)} />}
    </div>
  );
}
