// Icon buttons at the top right of the map.
import { Icon, type IconName } from '../design/icons';

interface Props {
  snap: boolean; // snap to action is on
  onSnap: () => void;
  limit: number; // -1 = as far out as it goes, 1 = as far in, 0 = in between
  onFit: () => void;
  onZoom: (factor: number) => void;
}

export function MapTools({ snap, onSnap, limit, onFit, onZoom }: Props) {
  const button = (icon: IconName, label: string, go: () => void, off = false) => (
    <button type="button" title={label} aria-label={label} aria-disabled={off || undefined} onClick={() => !off && go()}>
      <Icon name={icon} size={17} strokeWidth={2} />
    </button>
  );
  const tip = snap ? 'Snap to action is on: click to stop' : 'Snap to action: follow the bees';
  return (
    <div className="map-tools" role="group" aria-label="Map view">
      <button type="button" title={tip} aria-label={tip} aria-pressed={snap} onClick={onSnap}>
        <Icon name="snap" size={17} strokeWidth={2} />
      </button>
      <i />
      {button('fit', 'Fit the whole hive in view', onFit)}
      {button('minus', 'Zoom out', () => onZoom(1 / 1.6), limit < 0)}
      {button('plus', 'Zoom in', () => onZoom(1.6), limit > 0)}
    </div>
  );
}
