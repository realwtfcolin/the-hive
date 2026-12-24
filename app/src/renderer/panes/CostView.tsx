// The Usage view: the tokens sessions really used (from the logs on this computer) and what Claude loads for the vault.
import { useEffect, useState } from 'react';
import type { CostItem, CostReport } from '../app/types';
import type { SessionUse, UsageReport } from '../../main/core/usage';
import { useOnRefresh } from '../app/refresh';
import { count as n, KINDS, Podium, type Entry } from './Podium';
import { TokenDefs } from './TokenArt';

export function CostView({ projectId, picked, onPick }: { projectId: string | null; picked: string | null; onPick: (i: CostItem) => void }) {
  const [data, setData] = useState<CostReport | null>(null);
  const [use, setUse] = useState<UsageReport | null>(null);
  const [failed, setFailed] = useState(false);
  const [noUse, setNoUse] = useState(false);
  const [used, setUsed] = useState(false);
  useEffect(() => {
    if (!projectId) return;
    let live = true;
    window.hive.cost(projectId).then((d) => live && setData(d)).catch(() => live && setFailed(true));
    window.hive.usage().then((d) => live && setUse(d)).catch(() => live && setNoUse(true));
    return () => {
      live = false;
    };
  }, [projectId]);
  useOnRefresh(async () => {
    if (projectId) setData(await window.hive.cost(projectId));
    setFailed(false);
    setUse(await window.hive.usage());
    setNoUse(false);
  });
  if (!data) return <section className="panel-view" aria-label="Usage"><p className="muted">{failed ? 'These files could not be read.' : 'Adding up…'}</p></section>;
  const top = use?.month[0];
  const waiting = noUse ? 'The session logs could not be read.' : 'Reading the session logs…';
  const part = { items: data.items, picked, onPick };
  return (
    <section className="panel-view" aria-label="Usage">
      <TokenDefs />
      <header className="panel-head"><h2>Usage</h2></header>
      {use ? (
        <>
          <div className="cost-totals">
            <p>Average tokens per session <b>{n(use.average)}</b></p>
            <p>Top session this month <b>{n(top?.total ?? 0)}</b>{top && <span className="muted"> {top.project}, {when(top.start)}</span>}</p>
          </div>
          <p className="muted">Covers only the {n(use.sessions)} sessions whose logs are on this computer. Input, output, cache written and cache read together.</p>
        </>
      ) : <p className="muted">{waiting}</p>}
      <Part title="In every session" why="Skills and agents count with their name and description only. An estimate: about 4 characters per token; Claude Code's own instructions, tools and MCP servers are not counted." of="every" total={data.every} {...part} />
      <section className="panel-group" aria-label="Top monthly token usage">
        <h3>Top monthly token usage</h3>
        <p className="muted">The sessions of this calendar month, subagents included, ranked by tokens used.</p>
        {use && use.month.length > 0 ? <Podium title="Top monthly token usage" items={use.month.map(session)} /> : <p className="muted">{use ? 'No session has used tokens this month.' : waiting}</p>}
      </section>
      <button type="button" className="chip usage-used-toggle" aria-expanded={used} onClick={() => setUsed(!used)}>Only when used</button>
      {used && <Part title="Only when used" why="The full text of a skill, an agent, a memory note or a vault role." of="used" total={data.used} {...part} />}
    </section>
  );
}

const when = (at: number): string => new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
function long(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min < 1) return 'under 1 min';
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}
const session = (s: SessionUse): Entry => ({
  id: s.id, name: s.project, kind: `${when(s.start)}, ${long(s.length)}`, icon: 'agent', n: s.total, where: s.model || s.project,
  split: [`New input ${n(s.input)}`, `Output ${n(s.output)}`, `Cache written ${n(s.cacheWrite)}`, `Cache read ${n(s.cacheRead)}`],
});

interface PartProps { title: string; why: string; items: CostItem[]; of: 'every' | 'used'; total: number; picked: string | null; onPick: (i: CostItem) => void }
function Part({ title, why, items, of, total, picked, onPick }: PartProps) {
  const mine = items.filter((i) => i[of] > 0).sort((a, b) => b[of] - a[of]);
  if (!mine.length) return null;
  const entries = mine.map((i): Entry => ({ id: i.id, name: i.name, kind: KINDS[i.kind][0], icon: KINDS[i.kind][1], n: i[of], where: i.where }));
  return (
    <section className="panel-group" aria-label={title}>
      <h3>{title} <span className="muted">~{n(total)} tokens {of === 'every' ? 'in every session' : 'if everything were used'}</span></h3>
      <p className="muted">{why}</p>
      <Podium title={title} items={entries} picked={picked} onPick={(id) => onPick(mine.find((i) => i.id === id)!)} />
    </section>
  );
}
