// A honey-cell tile outside the map: legend rows and the preview header.
import { useEffect, useRef } from 'react';
import type { ProjectLook } from '../honey/looks';
import { putTile, tileSprite, type TileArt } from '../honey/tile-art';

export function TileIcon({ look, art, size }: { look: ProjectLook; art: TileArt; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dpr = window.devicePixelRatio || 1;
  const px = Math.round(size * dpr);
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, px, px);
    g.imageSmoothingQuality = 'high';
    putTile(g, tileSprite(art, look.stamp, px / 2), px / 2, px / 2, px / 2 - 1);
  }, [Object.values(art).join(), look.stamp, px]);
  return <canvas ref={ref} className="tile-icon" width={px} height={px} style={{ width: size, height: size }} aria-hidden="true" />;
}
