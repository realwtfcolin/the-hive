// What Claude loads for the vault and roughly what it costs: in every session, and only when it is used.
import { useEffect, useState } from 'react';
import type { CostItem, CostReport } from '../app/types';
import { useOnRefresh } from '../app/refresh';
import { count as n, Podium } from './Podium';
import { TokenDefs } from './TokenArt';

export function CostView({ projectId, picked, onPick }: { projectId: string | null; picked: string | null; onPick: (i: CostItem) => void }) {
  const [data, setData] = useState<CostReport | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!projectId) return;
    let live = true;
    window.hive.cost(projectId).then((d) => live && setData(d)).catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [projectId]);
  useOnRefresh(async () => {
    if (projectId) setData(await window.hive.cost(projectId));
    setFailed(false);
  });
  if (!data) return <section className="panel-view" aria-label="Context cost"><p className="muted">{failed ? 'These files could not be read.' : 'Adding up…'}</p></section>;
  return (
    <section className="panel-view" aria-label="Context cost">
      <TokenDefs />
      <header className="panel-head"><h2>What Claude loads</h2></header>
      <div className="cost-totals">
        <p><b>~{n(data.every)}</b> tokens in every session</p>
        <p><b>~{n(data.used)}</b> more if everything were used</p>
      </div>
      <p className="muted">An estimate: about 4 characters per token. Claude Code's own instructions, its tools and MCP servers are not counted.</p>
      <Part title="In every session" why="Skills and agents count with their name and description only." items={data.items} of="every" total={data.every} {...{ picked, onPick }} />
      <Part title="Only when used" why="The full text of a skill, an agent, a memory note or a vault role." items={data.items} of="used" total={data.used} {...{ picked, onPick }} />
    </section>
  );
}

interface PartProps { title: string; why: string; items: CostItem[]; of: 'every' | 'used'; total: number; picked: string | null; onPick: (i: CostItem) => void }
function Part({ title, why, items, of, total, picked, onPick }: PartProps) {
  const mine = items.filter((i) => i[of] > 0).sort((a, b) => b[of] - a[of]);
  if (!mine.length) return null;
  return (
    <section className="panel-group" aria-label={title}>
      <h3>{title} <span className="muted">~{n(total)}</span></h3>
      <p className="muted">{why}</p>
      <Podium title={title} items={mine} {...{ of, picked, onPick }} />
    </section>
  );
}
