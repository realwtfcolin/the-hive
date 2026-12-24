// Centre stage: the merged honeycomb map of the whole vault (R12b). [[Wikilinks]] only place linked notes side by side.
import { useEffect, useState } from 'react';
import type { TreeNode } from '../app/types';
import type { HexCell } from './honeycomb-layout';
import { HoneycombMap } from './HoneycombMap';
import type { WorkingBee } from './status-list';

interface Props {
  root: TreeNode | null;
  projectId: string | null;
  heat: boolean;
  covered: boolean; // another view lies over the map
  selectedRel: string | null;
  onOpen: (cell: HexCell) => void;
  onBees: (list: WorkingBee[]) => void;
  seek: { rel: string; open?: boolean } | null;
}

export function Stage({ root, projectId, heat, covered, selectedRel, onOpen, onBees, seek }: Props) {
  const [links, setLinks] = useState<Array<[string, string]>>([]);
  useEffect(() => {
    if (!projectId) return;
    let live = true;
    setLinks([]);
    window.hive
      .mapLinks(projectId)
      .then((l) => live && setLinks(l))
      .catch(() => live && setLinks([]));
    return () => {
      live = false;
    };
  }, [projectId]);

  return (
    <section className="stage" aria-label="Honeycomb map" inert={covered}>
      <HoneycombMap root={root} projectId={projectId} heatOn={heat} links={links} selectedRel={selectedRel} onOpen={onOpen} onBees={onBees} seek={seek} />
    </section>
  );
}
