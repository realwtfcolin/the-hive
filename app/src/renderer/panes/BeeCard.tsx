// The card of a bee that is held: which agent it is and what it works on. Also a hidden button per bee, so that the keyboard
// can reach them. Shows only what agent-log.ts keeps: tool kind, file, folder and times.
import { useEffect, useState } from 'react';
import type { HeldBee } from '../honey/bee-catch';
import { beeName } from '../honey/bee-kinds';
import { QUEEN_ID } from '../honey/queen';
import type { AgentWork } from '../app/types';

const W = 268;
const H = 172;
const AT_FILE_MS = 45_000; // as in swarm.ts: after this it is no longer "at" its last file

const span = (ms: number): string => {
  const min = Math.floor(ms / 60_000);
  return min < 1 ? 'less than a minute' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
};
/** The project a path belongs to, named as on the map. */
export const projectOf = (rel: string | null): string => {
  if (rel === null) return 'Outside the vault';
  const [top, name] = rel.split('/');
  return !rel ? 'Whole vault' : top === 'Projects' ? name ?? 'Projects' : top === 'Claude' ? 'Claude' : 'Everything else';
};
export const doing = (a: AgentWork, now: number): string => {
  if (a.shell) return 'Running a command';
  if (!a.file || now - a.at > AT_FILE_MS) return 'Thinking';
  return a.act === 'write' ? 'Writing' : 'Reading';
};

/** The facts of one bee, in the order of the card. */
export function beeFacts(b: HeldBee, now: number): { title: string; facts: Array<[string, string]> } {
  const a = b.agent;
  const n = b.watching;
  if (n !== undefined) {
    const built = b.building ?? 0;
    const busy = built ? `Building ${built === 1 ? 'a new cell' : `${built} new cells`}` : n ? `Watching ${n} ${n === 1 ? 'bee' : 'bees'}` : 'Waiting for the next task';
    return { title: 'Queen bee', facts: [['Who', 'The Assistant'], ['Now', busy]] };
  }
  if (!a) return { title: beeName(b.id), facts: [['File', b.side ?? 'none'], ['Why', 'Changed by no known agent']] };
  const facts: Array<[string, string]> = [['Kind', a.sub ? 'Subagent' : 'Session'], ['Project',projectOf(a.file ?? a.home)], ['Now', b.done ? 'Finished' : doing(a, now)]];
  if (b.side) facts.push(['File', b.side], ['', 'Changed while its command ran']);
  else facts.push([a.file && now - a.at > AT_FILE_MS ? 'Last file' : 'File', a.file ?? 'None in the vault']);
  if (a.since) facts.push(['Working', `${a.longer ? 'more than ' : ''}${span(now - a.since)}`]);
  return { title: beeName(b.id), facts };
}

export function BeeCard({ bee, w, h }: { bee: HeldBee | null; w: number; h: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!bee) return;
    const t = window.setInterval(() => tick((n) => n + 1), 5_000);
    return () => clearInterval(t);
  }, [bee]);
  if (!bee) return <div className="bee-card-live" role="status" />;
  const { title, facts } = beeFacts(bee, Date.now());
  // Beside the bee, never over it, and always inside the map.
  const x = Math.max(10, Math.min(w - W - 10, bee.x + (bee.x + 34 + W + 10 < w ? 34 : -34 - W)));
  const y = Math.max(10, Math.min(h - H - 10, bee.y - 40));
  return (
    <>
      {bee.x > 0 && bee.y > 0 && bee.x < w && bee.y < h && <i className={`bee-held${bee.watching !== undefined ? ' is-queen' : ''}`} style={{ left: bee.x, top: bee.y }} />}
      <div className="bee-card-live" role="status">
        <div className="bee-card" style={{ left: x, top: y, width: W }}>
          <strong>{title}</strong>
          <dl>
            {facts.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </div>
      </div>
    </>
  );
}

export function BeeButtons({ ids, onHold }: { ids: string[]; onHold: (id: string | null) => void }) {
  return (
    <div className="bee-buttons" role="group" aria-label="Bees">
      {ids.map((id, i) => (
        <button key={id} type="button" onFocus={() => onHold(id)} onBlur={() => onHold(null)}>{`Bee ${i + 1} of ${ids.length}: show what it works on`}</button>
      ))}
      <button type="button" onFocus={() => onHold(QUEEN_ID)} onBlur={() => onHold(null)}>Queen bee: show who she is</button>
    </div>
  );
}
