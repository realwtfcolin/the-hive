// The pop-up behind More: everything below the first ten, as a plain list with bars.
import { useEffect, useRef } from 'react';
import { Icon } from '../design/icons';
import { useDialogSound } from '../sound/sound';
import { count, KINDS, type Ranked } from './Podium';

export function CostList({ title, items, of, from, picked, onPick, onClose }: Ranked & { title: string; from: number; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useDialogSound();
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    box.current?.showModal(); // the page behind it is out of reach for keyboard and pointer
    return () => back?.focus();
  }, []);
  const top = items[0]?.[of] || 1;
  const sum = items.reduce((s, i) => s + i[of], 0);
  /** Tab goes round inside the pop-up. */
  const trap = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') e.stopPropagation(); // or the map would zoom out too
    if (e.key !== 'Tab') return;
    const all = [...box.current!.querySelectorAll<HTMLElement>('button')];
    const to = e.shiftKey ? all[0] : all[all.length - 1];
    if (document.activeElement !== to) return;
    e.preventDefault();
    (e.shiftKey ? all[all.length - 1] : all[0]).focus();
  };
  return (
    <dialog ref={box} className="cost-more" aria-label={`${title}: the rest`} onKeyDown={trap}
      onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => e.target === box.current && onClose()}>
      <div className="cost-more-in">
        <header>
          <h2>{title}</h2>
          <button type="button" className="chip" data-sound="none" onClick={onClose}>Close</button>
        </header>
        <p>Places {from} to {from + items.length - 1}, ~{count(sum)} tokens together. The longest bar is place {from}.</p>
        <ol className="cost-rows" start={from}>
          {items.map((i, at) => {
            const [kind, icon] = KINDS[i.kind];
            return (
              <li key={i.id} className={picked === i.id ? 'is-picked' : ''}>
                <button type="button" className="cost-row" data-sound="click" title={i.where} aria-pressed={picked === i.id} onClick={() => onPick(i)}>
                  <span className="cost-at">{from + at}</span>
                  <Icon name={icon} size={16} />
                  <span className="cost-name"><b>{i.name}</b><span className="muted">{kind}</span></span>
                  <span className="cost-bar" aria-hidden="true"><i style={{ width: `${Math.max(1.5, (i[of] / top) * 100)}%` }} /></span>
                  <span className="cost-n">{count(i[of])}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </dialog>
  );
}
