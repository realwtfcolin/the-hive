// What the colours of the heat map mean.
import { FILE_TOP, FOLDER_TOP, heatColour } from '../honey/heat';

const middle = (top: number): number => Math.round(Math.sqrt(top)); // half-way on the scale of heatOf
const bar = `linear-gradient(90deg, ${[0, 1 / 3, 2 / 3, 1].map(heatColour).join(', ')})`;

export function HeatLegend({ since }: { since: number }) {
  const early = Date.now() - since < 7 * 86_400_000;
  const day = new Date(since).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return (
    <div className="heat-legend" role="note" aria-label="Heat map scale">
      <strong>Changes in the last 7 days</strong>
      <div className="heat-row"><span /><i style={{ background: bar }} /></div>
      {[['File', FILE_TOP], ['Folder', FOLDER_TOP]].map(([name, top]) => (
        <div className="heat-row" key={name}>
          <span>{name}</span>
          <em><b>1</b><b>{middle(Number(top))}</b><b>{top}+</b></em>
        </div>
      ))}
      <p><i className="heat-none" /> No changes</p>
      {early && <p title="The Hive started counting then. Before that it only knows the date of a file's last change.">Before {day}: 1 per file, by its date</p>}
    </div>
  );
}
