// The quiet line in the corner of the map: how many bees are working.
import { useEffect, useRef } from 'react';
import { putBee } from '../honey/bee-art';

export interface Bees {
  all: number;
  agents: number;
  ids: string[];
}
const many = (n: number, one: string, more: string): string => `${n} ${n === 1 ? one : more}`;

export function BeeCount({ bees }: { bees: Bees }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dpr = window.devicePixelRatio || 1;
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, 22, 22);
    putBee(g, 11, 11, 9, -0.6, 1, dpr);
  }, [dpr]);
  const others = bees.all - bees.agents;
  const title = `${many(bees.agents, 'Claude agent', 'Claude agents')} working${others ? `, ${many(others, 'bee', 'bees')} at files changed by something else` : ''}`;
  return (
    <p className={`bee-count${bees.all ? ' on' : ''}`} title={title}>
      <canvas ref={ref} width={22 * dpr} height={22 * dpr} aria-hidden="true" />
      {many(bees.all, 'bee', 'bees')} working
    </p>
  );
}
