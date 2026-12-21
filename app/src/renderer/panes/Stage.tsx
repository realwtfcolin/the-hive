// Centre stage: the merged honeycomb map of the whole vault (R12b). [[Wikilinks]] only place linked notes side by side.
import { useEffect, useMemo, useState } from 'react';
import type { TreeNode } from '../app/types';
import { honeycombDataUri } from '../design/hex';
import type { HexCell } from './honeycomb-layout';
import { HoneycombMap } from './HoneycombMap';

interface Props {
  root: TreeNode | null;
  projectId: string | null;
  selectedRel: string | null;
  onOpen: (cell: HexCell) => void;
}

export function Stage({ root, projectId, selectedRel, onOpen }: Props) {
  const bg = useMemo(() => honeycombDataUri(22, '#ffb000', 0.04), []);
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
    <section className="stage" aria-label="Honeycomb map" style={{ backgroundImage: bg }}>
      <div className="stage-vignette" />
      <HoneycombMap root={root} links={links} selectedRel={selectedRel} onOpen={onOpen} />
      <p className="stage-note">Click a section to zoom in and read it · Esc or empty space zooms out · drag to pan, wheel to zoom</p>
    </section>
  );
}
