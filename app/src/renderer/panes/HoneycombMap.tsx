// Honeycomb map (R12b, honey-cell look V1.1.0): canvas view of the whole vault as ONE merged honeycomb. Each folder is a
// section; colour = project, lighter = deeper. This file handles the pointer, the zoom targets and the legend; the drawing
// is in ../honey (painter, scene, tile-art). The project list sits under the file tree (#legend-slot).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QueenMark } from './QueenMark';
import { createPortal } from 'react-dom';
import type { TreeNode } from '../app/types';
import { Icon } from '../design/icons';
import { forgetLabels } from '../honey/labels';
import { lookOfProject, rememberLooks } from '../honey/looks';
import { Painter, type Bees } from '../honey/painter';
import { cellUnder, place } from '../honey/placement';
import { makeScene, toScreen, type View } from '../honey/scene';
import { savedSnap, saveSnap } from '../honey/snap';
import { tileOf } from '../honey/swarm';
import { evolveHoneycomb } from './honeycomb-live';
import { buildHoneycomb, cellXY, countMap, HEX_SIZE, legendEntries, type Box, type HexCell, type HoneyMap } from './honeycomb-layout';
import { plainArt } from '../honey/tile-art';
import type { HeatData } from '../app/types';
import { fitView, zoomRange } from '../honey/limits';
import { MapKey } from './MapKey';
import { MapTools } from './MapTools';
import type { HeldBee } from '../honey/bee-catch';
import { detailFor } from '../honey/tile-details';
import { useOnRefresh } from '../app/refresh';
import { hoverTile, play } from '../sound/sound';
import { BeeButtons, BeeCard } from './BeeCard';
import { BeeCount } from './BeeCount';
import type { WorkingBee } from './status-list';
import { TileIcon } from './TileIcon';

interface Props {
  root: TreeNode | null;
  projectId: string | null;
  heatOn: boolean; // like a thermal camera, coloured by the number of changes
  links: Array<[string, string]>;
  selectedRel: string | null;
  onOpen: (cell: HexCell) => void;
  onBees: (list: WorkingBee[]) => void; // for the "Status now" panel
  seek: { rel: string; open?: boolean } | null; // a file to move the map to; a new object each time
}

const READ_RS = 44; // clicking a section zooms in at least until its hexes have this radius (px), so names are readable

declare global {
  interface Window {
    __hiveMapProbe?: () => { x: number; y: number; rel: string; comb: number; combSize: number } | null;
    __hiveMapBuild?: (rel: string) => void;
    __hiveMapIdle?: (on: boolean) => void;
    __hiveMapCost?: (n: number, bare: boolean) => number;
    __hiveMapCarry?: (from: string, to: string) => void;
    __hiveMapPath?: (n: number) => void;
    __hiveMapUnderMark?: (on: boolean) => void;
    __hiveMapState?: () => { carrying: number;glowing: string[]; ringing: boolean; moving: boolean; twinkling: number; bees: unknown[]; queen: { sx: number; sy: number; watching: boolean; laying: boolean }; following: boolean; tiles: Record<string, [number, number]> } | null;
  }
}

/** Is this hex highlighted? (hovered or selected section, and the legend's project if one is picked) */
const isLit = (c: HexCell, hv: number, pk: number, pj: number): boolean =>
  (hv < 0 && pk < 0 ? true : c.comb === hv || c.comb === pk) && (pj < 0 || c.project === pj);

export function HoneycombMap({ root, projectId, heatOn, links, selectedRel, onOpen, onBees, seek }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // A change on disk is fitted into the map on screen; a new vault or new links lay it out afresh.
  const last = useRef<{ map: HoneyMap; links: Props['links']; name: string } | null>(null);
  const map = useMemo(() => {
    if (!root) return (last.current = null);
    const old = last.current;
    const prev = old?.name === root.name ? old.map : undefined; // afresh, but every project stays about where it was
    const next = (prev && old!.links === links && evolveHoneycomb(prev, root, links)) || buildHoneycomb(root, links, prev);
    last.current = { map: next, links, name: root.name };
    return next;
  }, [root, links]);
  const placing = useMemo(() => (map ? place(map) : null), [map]);
  const legend = useMemo(() => (map ? legendEntries(map) : []), [map]);
  const [legendSel, setLegendSel] = useState(-1);
  const [bees, setBees] = useState<Bees>({ all: 0, agents: 0, ids: [], list: [] });
  const [snap, setSnap] = useState(savedSnap);

  const [zoomed, setZoomed] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById('legend-slot')), []);

  const paint = useRef<Painter | null>(null);
  const hover = useRef<HexCell | null>(null);
  const drawn = useRef<HoneyMap | null>(null);

  const [limit, setLimit] = useState(0);
  const [held, setHeld] = useState<HeldBee | null>(null);
  const [heat, setHeat] = useState<HeatData | null>(null);

  // Whatever is written in the vault shows on the map.
  useEffect(() => window.hive.onChange((item) => paint.current?.noteChange(item)), []);
  // The heat map: read when it is switched on, and again after changes.
  useEffect(() => {
    if (!heatOn || !projectId) return paint.current?.setHeat(null);
    let on = true;
    let timer = 0;
    const read = (): void => {
      timer = 0;
      window.hive.heat(projectId).then((d) => on && (setHeat(d), paint.current?.setHeat(d.counts))).catch(() => undefined);
    };
    read();
    const off = window.hive.onChange(() => (timer ||= window.setTimeout(read, 400)));
    return () => {
      on = false;
      clearTimeout(timer);
      off();
    };
  }, [heatOn, projectId]);
  useOnRefresh(async () => {
    if (!heatOn || !projectId) return;
    const d = await window.hive.heat(projectId);
    setHeat(d);
    paint.current?.setHeat(d.counts);
  });
  // Every Claude Code agent at work has a bee.
  useEffect(() => {
    if (!projectId) return;
    const off = window.hive.onAgents((list) => paint.current?.setAgents(list));
    window.hive.startAgents(projectId).catch(() => undefined);
    return off;
  }, [projectId]);

  const live = useRef({ map, placing, legendSel, onOpen, onBees });
  live.current = { map, placing, legendSel, onOpen, onBees };

  const switchSnap = (on: boolean): void => {
    setSnap(on);
    saveSnap(on);
    paint.current?.setFollow(on);
  };
  /** The map is moved by hand: snap to action lets go. */
  const byHand = (): void => {
    if (paint.current?.follows) switchSnap(false);
  };

  // Fit a world box into the canvas.
  const fitTo = (b: Box, pad: number): View => fitView(b, paint.current!.w, paint.current!.h, pad);
  const fitAll = (): View => paint.current?.fit() ?? { x: 0, y: 0, k: 1 };
  const toWorld = (sx: number, sy: number): [number, number] => {
    const { view: v, w, h } = paint.current!;
    return [(sx - w / 2) / v.k + v.x, (sy - h / 2) / v.k + v.y];
  };

  // Highlight state for the ui-smoke, written at once (a background window may run animation frames late).
  const publish = (): void => {
    const el = canvas.current;
    const m = live.current.map;
    if (!el || !m) return;
    const [hv, pk, pj] = [hover.current?.comb ?? -1, paint.current?.picked ?? -1, live.current.legendSel];
    let lit = 0;
    if (hv >= 0 || pk >= 0 || pj >= 0) for (const c of m.cells) if (isLit(c, hv, pk, pj)) lit++;
    el.dataset.zoomedComb = String(pk);
    el.dataset.hoverComb = String(hv);
    el.dataset.lit = String(lit);
  };
  const goTo = (target: View): void => {
    byHand();
    publish();
    setZoomed(target.k > paint.current!.home.k * 1.25);
    paint.current!.zoomTo(target);
  };

  /** Escape, or a click beside the hive: with a sound when there is something to leave. */
  const leave = (): void => {
    const p = paint.current;
    if (p && (p.picked >= 0 || p.project >= 0 || p.view.k > p.home.k * 1.25)) play('close');
    zoomOut();
  };
  const zoomOut = (): void => {
    if (!paint.current) return;
    paint.current.picked = paint.current.project = -1;
    setLegendSel(-1);
    goTo(fitAll());
  };

  const pickProject = (index: number): void => {
    if (!paint.current || !live.current.placing || legendSel === index) return zoomOut();
    paint.current.picked = -1;
    paint.current.project = index;
    setLegendSel(index);
    goTo(fitTo(live.current.placing.projects[index], 0.86));
  };

  const hitAt = (sx: number, sy: number): HexCell | null => {
    const { map: m, placing: pl } = live.current;
    if (!m || !pl || !paint.current) return null;
    return cellUnder(m, ...toWorld(sx, sy), 3 / paint.current.view.k); // zoomed far out a hex is tiny: forgive 3 px
  };

  const click = (sx: number, sy: number): void => {
    const cell = hitAt(sx, sy);
    const { map: m, placing: pl } = live.current;
    const p = paint.current;
    if (!cell || !m || !pl || !p) return leave();
    play('open');
    p.picked = cell.comb;
    p.project = -1;
    setLegendSel(-1);
    const b = pl.combs[cell.comb];
    const k = Math.min(Math.max(fitTo(b, 0.9).k, READ_RS / HEX_SIZE), Math.max(p.view.k, 8));
    // A section bigger than the screen is centred on the clicked hex, without scrolling past its edges.
    const [cx, cy] = cellXY(cell);
    const centre = (at: number, lo: number, hi: number, half: number): number => (hi - lo <= half * 2 ? (lo + hi) / 2 : Math.max(lo + half, Math.min(hi - half, at)));
    goTo({ x: centre(cx, b.x0, b.x1, (p.w / 2 / k) * 0.9), y: centre(cy, b.y0, b.y1, (p.h / 2 / k) * 0.9), k });
    live.current.onOpen(cell);
  };

  const setHover = (cell: HexCell | null): void => {
    if (cell === hover.current) return;
    const other = cell?.comb !== hover.current?.comb;
    hover.current = cell;
    if (cell) hoverTile(cell.rel);
    publish();
    paint.current?.setHover(cell, other);
  };

  // The painter lives as long as the canvas: size it, and fit the map the first time.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const p: Painter = (paint.current = new Painter(
      el,
      (n) => {
        setBees(n);
        live.current.onBees(n.list);
      },
      setLimit,
      setHeld,
      (to) => {
        p.picked = p.project = -1; // nothing stays dimmed where the bees are
        setLegendSel(-1);
        setZoomed(to.k > p.home.k * 1.25);
        publish();
      },
    ));
    p.setFollow(snap);
    let held = false; // V1.8.3: a divider is being dragged: the canvases are only stretched until it is let go
    const fitSize = (): void => {
      if (document.documentElement.dataset.resizing) return void (held = true);
      held = false;
      const atHome = !p.w || p.view.k <= p.home.k * 1.02;
      p.resize(el.clientWidth, el.clientHeight);
      const all = fitAll();
      if (atHome && p.picked < 0) p.show(all);
    };
    const ro = new ResizeObserver(fitSize);
    ro.observe(el);
    const resized = (): void => void (held && fitSize());
    window.addEventListener('hive:resized', resized);
    let on = true;
    void document.fonts.ready.then(() => {
      forgetLabels(); // measured with the fallback font until Inter is there
      if (on) p.repaint();
    });
    return () => {
      on = false;
      ro.disconnect();
      window.removeEventListener('hive:resized', resized);
      p.destroy();
      paint.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const p = paint.current;
    const el = canvas.current;
    if (!p || !el || !map || !placing) return;
    rememberLooks(map.projects);
    hover.current = null;
    // Sections and projects are numbered anew: find the picked ones again by name.
    const was = drawn.current;
    drawn.current = map;
    const folder = p.picked >= 0 ? was?.combs[p.picked] : undefined;
    p.picked = folder ? map.combs.findIndex((c) => c.rel === folder.rel) : -1;
    if (p.project >= 0) {
      p.project = map.projects.findIndex((q) => q.key === was?.projects[p.project]?.key && q.cells > 0);
      setLegendSel(p.project);
    }
    const lost = !!folder && p.picked < 0;
    p.setScene(makeScene(map, placing, map.projects.map(lookOfProject)));
    // Zoomed in: stay on the same folder, also when it moved. Zoomed out: keep the whole vault in view.
    const atHome = p.view.k <= p.home.k * 1.02;
    const all = p.w ? fitAll() : null;
    if (folder && was && p.picked >= 0) {
      const [a, b] = [cellXY(was.cells[folder.cells[0]]), cellXY(map.cells[map.combs[p.picked].cells[0]])];
      if (a[0] !== b[0] || a[1] !== b[1]) p.zoomTo({ ...p.view, x: p.view.x + b[0] - a[0], y: p.view.y + b[1] - a[1] });
    } else if (all && (lost || !was)) p.show(all);
    else if (all && atHome && p.project < 0) p.zoomTo(all);
    if (lost) setZoomed(false);
    const n = countMap(map);
    el.dataset.combs = String(n.combs);
    el.dataset.files = String(n.files);
    el.dataset.ready = '1';
    publish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  useEffect(() => {
    if (paint.current) paint.current.selected = selectedRel;
    paint.current?.repaint();
    publish();
  }, [selectedRel, legendSel]); // eslint-disable-line react-hooks/exhaustive-deps

  // A card of "Status now" was clicked: go to its file.
  useEffect(() => {
    const p = paint.current;
    const cell = seek && map ? map.cells[map.byRel.get(seek.rel) ?? -1] ?? tileOf(map, seek.rel) : null;
    if (!p || !cell) return;
    p.picked = p.project = -1;
    setLegendSel(-1);
    const [x, y] = cellXY(cell);
    goTo({ x, y, k: Math.max(p.aim.k, READ_RS / HEX_SIZE) });
    if (seek!.open) live.current.onOpen(cell); // "Show me" of a suggestion also selects it
  }, [seek]); // eslint-disable-line react-hooks/exhaustive-deps

  const painterNow = useCallback(() => paint.current, []);
  // Escape clears the selection and zooms out; a probe lets the ui-smoke hover and click a real note hex.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') leave();
    };
    window.addEventListener('keydown', onKey);
    window.__hiveMapProbe = () => {
      const { map: m, placing: pl } = live.current;
      const el = canvas.current;
      const p = paint.current;
      if (!m || !pl || !p || !el) return null;
      const pick =
        m.cells.find((c) => c.kind === 'file' && c.depth >= 2 && /\.md$/i.test(c.name) && m.combs[c.comb].cells.length > 3) ??
        m.cells.find((c) => c.kind === 'file' && /\.md$/i.test(c.name));
      if (!pick) return null;
      const [sx, sy] = toScreen(p.view, p.w, p.h, ...cellXY(pick));
      const rect = el.getBoundingClientRect();
      return { x: rect.left + sx, y: rect.top + sy, rel: pick.rel, comb: pick.comb, combSize: m.combs[pick.comb].cells.length };
    };
    window.__hiveMapBuild = (rel) => paint.current?.demoBuild(rel);
    window.__hiveMapIdle = (on) => paint.current?.demoIdle(on);
    window.__hiveMapCost = (n, bare) => paint.current?.demoCost(n, bare) ?? 0;
    window.__hiveMapCarry = (from, to) => paint.current?.demoCarry(from, to);
    window.__hiveMapPath = (n) => paint.current?.demoPath(n);
    window.__hiveMapUnderMark = (on) => {
      const p = paint.current;
      if (!p) return;
      p.demoUnder = on;
      p.repaint();
    };
    window.__hiveMapState = () => {
      const m = live.current.map;
      const resting = m?.cells.filter((c) => c.rel.endsWith('.md') && detailFor(c.rel) === 5).map((c) => c.rel); // tiles with the still bee
      return m && paint.current ? { ...paint.current.state(), resting, tiles: Object.fromEntries(m.cells.map((c) => [c.rel, [c.q, c.r]])) } : null;
    };
    return () => {
      window.removeEventListener('keydown', onKey);
      delete window.__hiveMapProbe;
      delete window.__hiveMapState;
      delete window.__hiveMapBuild;
      delete window.__hiveMapIdle;
      delete window.__hiveMapCarry;
      delete window.__hiveMapPath;
      delete window.__hiveMapUnderMark;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pan by drag, zoom by wheel at the cursor, hover to outline a section, click to select it.
  const drag = useRef<{ sx: number; sy: number; vx: number; vy: number; moved: boolean } | null>(null);
  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const rect = canvas.current!.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  };

  const key = lookOfProject(legend.find((p) => p.name === 'The Hive') ?? legend[0] ?? { key: '', shallow: '#f3e3a6', deep: '#faf2d2' });
  return (
    <>
      <canvas
        ref={canvas}
        className="honeycomb"
        role="img"
        aria-label="Honeycomb map of every folder and file, coloured by project. Click a section to zoom in and preview it; Escape zooms out."
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const [sx, sy] = local(e);
          drag.current = { sx, sy, vx: paint.current?.view.x ?? 0, vy: paint.current?.view.y ?? 0, moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          const [sx, sy] = local(e);
          if (!d) {
            paint.current?.point({ x: sx, y: sy });
            setHover(hitAt(sx, sy));
            return;
          }
          if (!d.moved && Math.hypot(sx - d.sx, sy - d.sy) < 4) return;
          d.moved = true;
          byHand();
          paint.current?.point(null);
          const p = paint.current;
          if (p) p.show({ ...p.view, x: d.vx - (sx - d.sx) / p.view.k, y: d.vy - (sy - d.sy) / p.view.k });
        }}
        onPointerLeave={() => {
          setHover(null);
          paint.current?.point(null);
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (d && !d.moved) click(...local(e));
        }}
        onWheel={(e) => {
          const p = paint.current;
          if (!p) return;
          byHand();
          const [sx, sy] = local(e);
          const [wx, wy] = toWorld(sx, sy);
          const [lo, hi] = p.bounds ? zoomRange(p.bounds, p.w, p.h) : [p.view.k, p.view.k];
          const k = Math.max(lo, Math.min(hi, p.view.k * Math.exp(-e.deltaY * 0.0015)));
          p.show({ k, x: wx - (sx - p.w / 2) / k, y: wy - (sy - p.h / 2) / k });
          setZoomed(k > p.home.k * 1.25);
        }}
      />
      <MapTools
        snap={snap}
        onSnap={() => switchSnap(!snap)}
        limit={limit}
        onFit={zoomOut}
        onZoom={(f) => {
          const p = paint.current;
          if (p) goTo({ ...p.aim, k: p.aim.k * f });
        }}
      />
      <button type="button" data-sound="close" className={`map-back${zoomed ? ' on' : ''}`} onClick={zoomOut}>
        <Icon name="chevron" size={14} /> Whole vault
      </button>
      {!zoomed && !heatOn && <p className="stage-note">Click a section to zoom in, drag to pan, wheel to zoom</p>}
      <MapKey look={key} heatSince={heatOn && heat ? heat.since : null} />
      <BeeCount bees={bees} />
      <BeeButtons ids={bees.ids} onHold={(id) => paint.current?.holdBee(id)} />
      <QueenMark painter={painterNow} />
      <BeeCard bee={held} w={paint.current?.w ?? 0} h={paint.current?.h ?? 0} />
      {slot && legend.length > 0 && createPortal(
        <div className={`hex-legend${heatOn ? ' is-cold' : ''}`} role="group" aria-label="Projects (click to zoom to one)">
          {legend.map((p) => (
            <button key={p.key} type="button" className={`hex-legend-row${legendSel === p.index ? ' on' : ''}`} aria-pressed={legendSel === p.index} data-sound={legendSel === p.index ? 'close' : 'open'} onClick={() => pickProject(p.index)}>
              <TileIcon look={lookOfProject(p)} art={plainArt(p.shallow, 'file')} size={26} />
              <span className="hex-legend-name">{p.name}</span>
              <span className="hex-legend-count">{p.files}</span>
            </button>
          ))}
        </div>,
        slot,
      )}
    </>
  );
}
