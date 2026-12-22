// Honeycomb map (R12b): canvas view of the whole vault as ONE merged honeycomb. No connector lines: each folder is a
// section, with a thick divider on the hex edges where two folders meet. Colour = project, lighter = deeper.
// Hover highlights a section, click selects it (zoom + preview); a legend in the corner highlights a project.
// Draws only what is on screen; each folder's name sits in the middle of its hexagon.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TreeNode } from '../app/types';
import { hexPoints } from '../design/hex';
import { buildHoneycomb, cellsBox, cellXY, countMap, depthFill, edgeBetween, HEX_SIZE, legendEntries, mapBounds, pixelToAxial, type Box, type HexCell } from './honeycomb-layout';

interface View { x: number; y: number; k: number } // world point at the canvas centre, and zoom (px per world unit)

interface Props {
  root: TreeNode | null;
  links: Array<[string, string]>;
  selectedRel: string | null;
  onOpen: (cell: HexCell) => void;
}

const LABEL_MIN = 20; // hex screen radius (px) from which every hex is labelled
const NAME_MIN_WIDTH = 30; // below LABEL_MIN, a section at least this wide on screen (px) shows its name in the middle
const TWEEN_MS = 280;
const DIM = 0.42; // opacity of hexes outside the highlighted section or project

declare global {
  interface Window {
    __hiveMapProbe?: () => { x: number; y: number; rel: string; comb: number; combSize: number } | null;
  }
}

const cssVar = (name: string, fallback: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

/** Is this hex highlighted? (hovered or selected section, and the legend's project if one is picked) */
const isLit = (c: HexCell, hv: number, pk: number, pj: number): boolean =>
  (hv < 0 && pk < 0 ? true : c.comb === hv || c.comb === pk) && (pj < 0 || c.project === pj);

export function HoneycombMap({ root, links, selectedRel, onOpen }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const legendBox = useRef<HTMLDivElement>(null);
  const map = useMemo(() => (root ? buildHoneycomb(root, links) : null), [root, links]);
  const geo = useMemo(() => {
    if (!map) return [] as Array<Box & { cx: number; cy: number }>;
    return map.combs.map((c) => {
      const b = cellsBox(map, c.cells);
      return { ...b, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 };
    });
  }, [map]);
  const legend = useMemo(() => (map ? legendEntries(map) : []), [map]);
  const [legendSel, setLegendSel] = useState(-1);

  const view = useRef<View>({ x: 0, y: 0, k: 1 });
  const size = useRef({ w: 0, h: 0 });
  const picked = useRef(-1); // selected section (stays highlighted, map zoomed to it)
  const hover = useRef(-1);
  const tween = useRef(0);
  const raf = useRef(0);
  const live = useRef({ map, geo, legendSel, selectedRel, onOpen });
  live.current = { map, geo, legendSel, selectedRel, onOpen };

  // Fit a world box into the canvas, keeping clear of the legend (beside it or below it, whichever is bigger).
  const fitTo = (b: Box, pad: number): View => {
    const { w, h } = size.current;
    const lg = legendBox.current;
    const left = lg ? lg.offsetLeft + lg.offsetWidth + 12 : 0;
    const top = lg ? lg.offsetTop + lg.offsetHeight + 12 : 0;
    const fit = (aw: number, ah: number): number =>
      Math.max(0.01, Math.min(12, Math.min(Math.max(80, aw) / Math.max(1, b.x1 - b.x0), Math.max(80, ah) / Math.max(1, b.y1 - b.y0)) * pad));
    const [kl, kt] = [fit(w - left, h), fit(w, h - top)];
    const [cx, cy] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
    return kt > kl ? { x: cx, y: cy - top / (2 * kt), k: kt } : { x: cx - left / (2 * kl), y: cy, k: kl };
  };
  const fitAll = (): View => (live.current.map ? fitTo(mapBounds(live.current.map), 0.94) : { x: 0, y: 0, k: 1 });
  const toScreen = (wx: number, wy: number): [number, number] => {
    const { x, y, k } = view.current;
    return [(wx - x) * k + size.current.w / 2, (wy - y) * k + size.current.h / 2];
  };
  const toWorld = (sx: number, sy: number): [number, number] => {
    const { x, y, k } = view.current;
    return [(sx - size.current.w / 2) / k + x, (sy - size.current.h / 2) / k + y];
  };
  const hexPathTo = (ctx: CanvasRenderingContext2D, sx: number, sy: number, r: number): void => {
    ctx.beginPath();
    hexPoints(sx, sy, r).forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
  };

  const draw = (): void => {
    const el = canvas.current;
    const { map: m, geo: g, legendSel: pj } = live.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const { w, h } = size.current;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!m || !w || !h) return;
    const { k } = view.current;
    const [vx0, vy0] = toWorld(0, 0);
    const [vx1, vy1] = toWorld(w, h);
    const onScreen = (x: number, y: number): boolean => x >= vx0 - HEX_SIZE && x <= vx1 + HEX_SIZE && y >= vy0 - HEX_SIZE && y <= vy1 + HEX_SIZE;
    const rs = HEX_SIZE * k;
    const hr = rs * 0.93;
    const fills = new Map<string, string>();
    const fillOf = (c: HexCell): string => {
      const key = `${c.project}:${c.depth}`;
      let f = fills.get(key);
      if (!f) {
        const p = m.projects[c.project];
        fills.set(key, (f = depthFill(c.depth, p.shallow, p.deep)));
      }
      return f;
    };
    const hv = hover.current;
    const pk = picked.current;
    const focus = hv >= 0 || pk >= 0 || pj >= 0;

    // Hexes: project colour, lighter when deeper; spare cells are faint; the rest dims while something is highlighted.
    for (const cell of m.cells) {
      const on = isLit(cell, hv, pk, pj);
      const [wx, wy] = cellXY(cell);
      if (!onScreen(wx, wy)) continue;
      const [sx, sy] = toScreen(wx, wy);
      const spare = cell.kind === 'spare';
      ctx.globalAlpha = (spare ? 0.72 : 1) * (focus && !on ? DIM : 1);
      ctx.fillStyle = spare ? m.projects[cell.project].shallow : fillOf(cell);
      if (hr < 1.5) {
        ctx.fillRect(sx - 1, sy - 1, 2, 2);
        continue;
      }
      hexPathTo(ctx, sx, sy, hr);
      ctx.fill();
      if (cell.kind === 'folder' || cell.kind === 'collapsed') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.lineWidth = Math.max(1, Math.min(2.5, rs * 0.1));
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Dividers: a thick border on every hex edge where two different folders meet (none inside one folder).
    if (rs >= 2.5) {
      const edges = (pick: (a: HexCell, b: HexCell) => boolean): void => {
        ctx.beginPath();
        for (const [a, b] of m.dividers) {
          const A = m.cells[a];
          const B = m.cells[b];
          if (!pick(A, B) || !onScreen(...cellXY(A))) continue;
          const [x1, y1, x2, y2] = edgeBetween(A, B);
          ctx.moveTo(...toScreen(x1, y1));
          ctx.lineTo(...toScreen(x2, y2));
        }
        ctx.stroke();
      };
      ctx.lineCap = 'round';
      ctx.strokeStyle = cssVar('--bg', '#08070c');
      ctx.lineWidth = Math.max(1.5, Math.min(7, rs * 0.26));
      edges(() => true);
      if (hv >= 0 || pk >= 0) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = Math.max(1.5, Math.min(3, rs * 0.12));
        edges((A, B) => A.comb === hv || B.comb === hv || A.comb === pk || B.comb === pk);
      }
    }

    // Selected hex outline.
    const sel = live.current.selectedRel != null ? m.byRel.get(live.current.selectedRel) : undefined;
    if (sel != null) {
      const [sx, sy] = toScreen(...cellXY(m.cells[sel]));
      hexPathTo(ctx, sx, sy, Math.max(hr, 4) + 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (rs >= LABEL_MIN) {
      // Every hex labelled, inside its own hex, trimmed to fit.
      const fs = Math.min(13, Math.max(9, rs * 0.26));
      const maxW = hr * 1.55;
      ctx.fillStyle = cssVar('--hex-label', '#160f03');
      for (const cell of m.cells) {
        if (cell.kind === 'spare') continue;
        const [wx, wy] = cellXY(cell);
        if (!onScreen(wx, wy)) continue;
        const [sx, sy] = toScreen(wx, wy);
        ctx.font = `${cell.kind === 'file' || cell.kind === 'link' ? 500 : 700} ${fs}px Inter, system-ui, sans-serif`;
        let label = cell.name || 'vault';
        if (ctx.measureText(label).width > maxW) {
          while (label.length > 1 && ctx.measureText(`${label}…`).width > maxW) label = label.slice(0, -1);
          label = `${label}…`;
        }
        ctx.fillText(label, sx, sy);
      }
    } else {
      // The folder's name in the middle of its big hexagon, sized and trimmed to fit inside it.
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(8, 7, 12, 0.85)';
      ctx.fillStyle = '#ffffff';
      m.combs.forEach((c, i) => {
        const b = g[i];
        if (!b || b.x1 < vx0 || b.x0 > vx1 || b.y1 < vy0 || b.y0 > vy1) return;
        const wide = (b.x1 - b.x0) * k;
        if (wide < NAME_MIN_WIDTH) return;
        ctx.font = `700 ${Math.round(Math.min(16, Math.max(9, wide * 0.13)))}px Inter, system-ui, sans-serif`;
        let label = c.name || 'vault';
        if (ctx.measureText(label).width > wide * 0.9) {
          while (label.length > 3 && ctx.measureText(`${label}…`).width > wide * 0.9) label = label.slice(0, -1);
          label = `${label}…`;
        }
        const [sx, sy] = toScreen(...cellXY(m.cells[c.cells[0]]));
        ctx.strokeText(label, sx, sy);
        ctx.fillText(label, sx, sy);
      });
    }

    el.dataset.scale = k.toFixed(5);
  };
  // Highlight state for the ui-smoke, written at once (a background window may run animation frames late).
  const publish = (): void => {
    const el = canvas.current;
    const m = live.current.map;
    if (!el || !m) return;
    const [hv, pk, pj] = [hover.current, picked.current, live.current.legendSel];
    let lit = 0;
    if (hv >= 0 || pk >= 0 || pj >= 0) for (const c of m.cells) if (isLit(c, hv, pk, pj)) lit++;
    el.dataset.zoomedComb = String(pk);
    el.dataset.hoverComb = String(hv);
    el.dataset.lit = String(lit);
  };
  const redraw = (): void => {
    publish();
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(draw);
  };

  const animateTo = (target: View): void => {
    const reduce = document.documentElement.dataset.reduceMotion === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = { ...view.current };
    const id = ++tween.current;
    publish();
    if (reduce) {
      view.current = target;
      redraw();
      return;
    }
    const t0 = performance.now();
    const step = (now: number): void => {
      if (id !== tween.current) return;
      const t = Math.min(1, (now - t0) / TWEEN_MS);
      const e = 1 - (1 - t) ** 3;
      view.current = {
        x: from.x + (target.x - from.x) * e,
        y: from.y + (target.y - from.y) * e,
        k: Math.exp(Math.log(from.k) + (Math.log(target.k) - Math.log(from.k)) * e),
      };
      draw();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const zoomOut = (): void => {
    picked.current = -1;
    animateTo(fitAll());
  };

  const hitAt = (sx: number, sy: number): HexCell | null => {
    const m = live.current.map;
    if (!m) return null;
    const [wx, wy] = toWorld(sx, sy);
    const [q, r] = pixelToAxial(wx, wy);
    const exact = m.at.get(`${q},${r}`);
    if (exact != null) return m.cells[exact];
    // Zoomed far out a hex is a few pixels wide: accept the nearest neighbour within about 3 screen pixels.
    const reach = 3 / view.current.k;
    let best: HexCell | null = null;
    let bestD = Infinity;
    for (const [dq, dr] of [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]) {
      const i = m.at.get(`${q + dq},${r + dr}`);
      if (i == null) continue;
      const [cx, cy] = cellXY(m.cells[i]);
      const d = Math.hypot(cx - wx, cy - wy);
      if (d < bestD && d <= HEX_SIZE + reach) [best, bestD] = [m.cells[i], d];
    }
    return best;
  };

  const click = (sx: number, sy: number): void => {
    const cell = hitAt(sx, sy);
    const m = live.current.map;
    const b = cell ? live.current.geo[cell.comb] : undefined;
    if (!cell || !m || !b) return zoomOut();
    picked.current = cell.comb;
    const target = fitTo(b, 0.9);
    animateTo({ ...target, k: Math.max(target.k, LABEL_MIN / HEX_SIZE) });
    live.current.onOpen(cell.kind === 'spare' ? m.cells[m.combs[cell.comb].cells[0]] : cell); // a spare cell opens its folder
  };

  const setHover = (comb: number): void => {
    if (comb === hover.current) return;
    hover.current = comb;
    redraw();
  };

  // Size, first fit, and refit whenever the map changes.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const first = !size.current.w;
      const dpr = window.devicePixelRatio || 1;
      size.current = { w: el.clientWidth, h: el.clientHeight };
      el.width = Math.round(el.clientWidth * dpr);
      el.height = Math.round(el.clientHeight * dpr);
      if (first) view.current = fitAll();
      redraw();
    });
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Links arriving only reorder notes inside a section: keep a zoomed-in view, refit otherwise.
    if (map && picked.current >= map.combs.length) picked.current = -1;
    if (picked.current < 0) {
      tween.current++;
      if (size.current.w) view.current = fitAll();
    }
    const el = canvas.current;
    if (el && map) {
      const n = countMap(map);
      el.dataset.combs = String(n.combs);
      el.dataset.files = String(n.files);
      el.dataset.ready = '1';
    }
    redraw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  useEffect(redraw, [selectedRel, legendSel]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escape clears the selection and zooms out; a probe lets the ui-smoke hover and click a real note hex.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') zoomOut();
    };
    window.addEventListener('keydown', onKey);
    window.__hiveMapProbe = () => {
      const m = live.current.map;
      const el = canvas.current;
      if (!m || !el) return null;
      const pick =
        m.cells.find((c) => c.kind === 'file' && c.depth >= 2 && /\.md$/i.test(c.name) && m.combs[c.comb].cells.length > 3) ??
        m.cells.find((c) => c.kind === 'file' && /\.md$/i.test(c.name));
      if (!pick) return null;
      const [sx, sy] = toScreen(...cellXY(pick));
      const rect = el.getBoundingClientRect();
      return { x: rect.left + sx, y: rect.top + sy, rel: pick.rel, comb: pick.comb, combSize: m.combs[pick.comb].cells.length };
    };
    return () => {
      window.removeEventListener('keydown', onKey);
      delete window.__hiveMapProbe;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pan by drag, zoom by wheel at the cursor, hover to highlight a section, click to select it.
  const drag = useRef<{ sx: number; sy: number; vx: number; vy: number; moved: boolean } | null>(null);
  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const rect = canvas.current!.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  };

  return (
    <>
      <canvas
        ref={canvas}
        className="honeycomb"
        role="img"
        aria-label="Honeycomb map of every folder and file, coloured by project. Click a section to zoom in and preview it; Escape zooms out."
        onPointerDown={(e) => {
          const [sx, sy] = local(e);
          drag.current = { sx, sy, vx: view.current.x, vy: view.current.y, moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          const [sx, sy] = local(e);
          if (!d) {
            setHover(hitAt(sx, sy)?.comb ?? -1);
            return;
          }
          if (!d.moved && Math.hypot(sx - d.sx, sy - d.sy) < 4) return;
          d.moved = true;
          tween.current++;
          view.current = { ...view.current, x: d.vx - (sx - d.sx) / view.current.k, y: d.vy - (sy - d.sy) / view.current.k };
          redraw();
        }}
        onPointerLeave={() => setHover(-1)}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (d && !d.moved) click(...local(e));
        }}
        onWheel={(e) => {
          const [sx, sy] = local(e);
          const [wx, wy] = toWorld(sx, sy);
          const k = Math.max(0.01, Math.min(12, view.current.k * Math.exp(-e.deltaY * 0.0015)));
          tween.current++;
          view.current = { k, x: wx - (sx - size.current.w / 2) / k, y: wy - (sy - size.current.h / 2) / k };
          redraw();
        }}
      />
      {legend.length > 0 && (
        <div ref={legendBox} className="hex-legend" role="group" aria-label="Projects (click to highlight)">
          {legend.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`hex-legend-row${legendSel === p.index ? ' on' : ''}`}
              aria-pressed={legendSel === p.index}
              onClick={() => setLegendSel((s) => (s === p.index ? -1 : p.index))}
            >
              <span className="hex-legend-swatch" style={{ background: `linear-gradient(90deg, ${p.shallow}, ${p.deep})` }} />
              <span className="hex-legend-name">{p.name}</span>
              <span className="hex-legend-count">{p.files}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
