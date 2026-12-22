// The ten that cost the most tokens: three on a podium, seven in panels that get smaller, and the rest behind a More button.
import { useState } from 'react';
import type { CostItem } from '../app/types';
import { Icon, type IconName } from '../design/icons';
import { CostList } from './CostList';
import { TokenArt, TokenStack } from './TokenArt';

export const KINDS: Record<CostItem['kind'], [string, IconName]> = {
  instructions: ['Instructions', 'claude-md'], memory: ['Memory', 'memory'], skill: ['Skill', 'skill'], agent: ['Agent', 'agent'], vault: ['Vault role or skill', 'note'],
};
export const count = (v: number): string => v.toLocaleString('en-US');

export interface Ranked { items: CostItem[]; of: 'every' | 'used'; picked: string | null; onPick: (i: CostItem) => void }

function Kind({ kind }: { kind: CostItem['kind'] }) {
  const [name, icon] = KINDS[kind];
  return <span className="rank-kind"><Icon name={icon} size={13} /> {name}</span>;
}

/** `items` are sorted, the most tokens first. */
export function Podium({ title, items, of, picked, onPick }: Ranked & { title: string }) {
  const [more, setMore] = useState(false);
  const rest = items.slice(10);
  const props = (i: CostItem, rank: number) => ({
    type: 'button' as const, 'data-sound': 'click', title: i.where, 'aria-pressed': picked === i.id, onClick: () => onPick(i),
    'aria-label': `Number ${rank}: ${i.name}, ${KINDS[i.kind][0]}, about ${count(i[of])} tokens`,
  });
  return (
    <div className="ranking">
      <ol className="podium">
        {items.slice(0, 3).map((i, at) => (
          <li key={i.id} className={`place place-${at + 1}`}>
            <button {...props(i, at + 1)}>
              <TokenArt place={(at + 1) as 1 | 2 | 3} />
              <span className="step">
                <span className="medal"><b>{at + 1}</b></span>
                <b className="rank-name">{i.name}</b>
                <Kind kind={i.kind} />
                <span className="rank-n"><b>{count(i[of])}</b> tokens</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      {items.length > 3 && (
        <ol className="runners" start={4}>
          {items.slice(3, 10).map((i, at) => (
            <li key={i.id} className={`runner runner-${at + 4}`}>
              <button {...props(i, at + 4)}>
                <TokenStack coins={7 - at} />
                <span className="runner-text">
                  <b className="rank-name"><i>{at + 4}</i> {i.name}</b>
                  <Kind kind={i.kind} />
                  <span className="rank-n"><b>{count(i[of])}</b> tokens</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {rest.length > 0 && <button type="button" className="chip ranking-more" data-sound="none" aria-haspopup="dialog" aria-label={`More: ${title}, ${rest.length} smaller ones`} onClick={() => setMore(true)}>More ({rest.length})</button>}
      {more && <CostList title={title} items={rest} from={11} {...{ of, picked }} onPick={(i) => { setMore(false); onPick(i); }} onClose={() => setMore(false)} />}
    </div>
  );
}
