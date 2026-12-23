// The bottom right corner of the map: the scale of the heat map, and what the patterns in the tiles mean. Only the headers take
// clicks, so the tiles behind stay in reach.
import { useState } from 'react';
import { Icon } from '../design/icons';
import { FILE_TYPES } from '../honey/file-types';
import type { ProjectLook } from '../honey/looks';
import { plainArt } from '../honey/tile-art';
import { HeatLegend } from './HeatLegend';
import { TileIcon } from './TileIcon';

const KEY = 'hive.tile-key';
const saved = (): boolean => {
  try {
    const v = localStorage.getItem(KEY);
    return v ? v === 'open' : window.innerWidth > 1140; // a small window starts with it folded
  } catch {
    return true;
  }
};

export function MapKey({ look, heatSince }: { look: ProjectLook; heatSince: number | null }) {
  const [open, setOpen] = useState(saved);
  const [openInHeat, setOpenInHeat] = useState(false); // the scale comes first there
  const heat = heatSince !== null;
  const shown = heat ? openInHeat : open;
  const toggle = (): void => {
    if (heat) return setOpenInHeat(!shown);
    setOpen(!shown);
    try {
      localStorage.setItem(KEY, shown ? 'closed' : 'open');
    } catch {
      /* storage unavailable: it still works for this session */
    }
  };
  return (
    <div className="map-key">
      {heat && <HeatLegend since={heatSince} />}
      <div className="tile-key" role="group" aria-label="What the tiles are">
        <button type="button" aria-expanded={shown} data-sound={shown ? 'close' : 'open'} title={FILE_TYPES.map((t) => `${t.label}: ${t.hint}`).join('\n')} onClick={toggle}>
          File types <Icon name="chevron" size={13} />
        </button>
        {shown && (
          <ul>
            <li><TileIcon look={look} art={plainArt(look.shallow, 'folder')} size={22} /> Folder</li>
            {FILE_TYPES.map((t) => (
              <li key={t.type}><TileIcon look={look} art={plainArt(look.shallow, 'file', t.type)} size={22} /> {t.label}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
