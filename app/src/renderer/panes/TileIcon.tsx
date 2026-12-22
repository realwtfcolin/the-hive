// A honey-cell tile outside the map: legend rows and the preview header.
import { useEffect, useRef } from 'react';
import type { ProjectLook } from '../honey/looks';
import { putTile, tileSprite, type TileKind } from '../honey/tile-art';

export function TileIcon({ look, kind, size, fill = look.shallow }: { look: ProjectLook; kind: TileKind; size: number; fill?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dpr = window.devicePixelRatio || 1;
  const px = Math.round(size * dpr);
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, px, px);
    g.imageSmoothingQuality = 'high';
    putTile(g, tileSprite(fill, look.stamp, kind, px / 2), px / 2, px / 2, px / 2 - 1);
  }, [fill, look.stamp, kind, px]);
  return <canvas ref={ref} className="tile-icon" width={px} height={px} style={{ width: size, height: size }} aria-hidden="true" />;
}
