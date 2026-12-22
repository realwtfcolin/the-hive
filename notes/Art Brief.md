---
title: The Hive - Art Brief
tags: [the-hive, art, brief]
updated: 2026-12-22
---

# Art Brief: V1.2.0 R1 "Honey cells, living hive"

Part of [[The Hive]]. Picked by Colin from `notes/mockup/Hive Look Mockup.html` (2026-12-22). V1.2.0 follows Colin's review of V1.1.0: a real hive with dripping honey, names always on top, a glow where files are written, a live map, no spare hexes, connected projects.

**Idea:** the shell is the Network Dashboard (dark, quiet, Inter, 2px borders); the map is a lit beehive. All the boldness is in the map.

## Tokens (`app/src/renderer/design/tokens.css`)
- Shell: bg `#07090D`, panels `#0E1117` / `#141821` / `#1B202B`, line `#3D3F43`, text `#E6E9EF`, muted `#98A1B2`. Borders `--bw` 2px, `--bw-strong` 3px for selected. No glow or halo, except the activity glow on the map (asked for by Colin).
- Map: comb `#5E3F0C` (lit) to `#3A2508` to `#1A1004` (deep). Dark label ink `#140B00`.
- One font: Inter. Monospace only inside code blocks and raw text.

## Palette: all yellow, told apart by lightness, saturation and warmth
| Project | Color | Stamp |
|---|---|---|
| The Hive | `#F5A800` | hexagon |
| Network Dashboard | `#FFE438` | nodes |
| Clip N Farm | `#B8A51E` | play |
| Claude | `#BE7F1F` | spark |
| Everything else | `#F3E3A6` | ring |

Other projects get their own yellow and stamp (`honeycomb-layout.ts`, `honey/looks.ts`). Second cues, because yellows are close: stamp on every tile, a bead of honey where two projects touch, a 2px outline and a name plate. Deeper folders are slightly lighter inside the same yellow.

## Hive background (`honey/background.ts`, `honey/drips.ts`)
An old comb behind the map (empty, honey-filled and wax-capped cells) that moves slower than the tiles, a honey curtain dripping from the top edge, and drips under the sections.

## Shape of the map (`panes/honeycomb-layout.ts`, `panes/honeycomb-live.ts`)
- A folder is exactly its own hex plus its files, packed ring by ring. No spare hexes: an empty folder is one tile.
- Every project shares at least one edge with another, so the map is one hive.
- A change on disk keeps every other tile where it is when it fits; otherwise the map is laid out again and the tiles travel.

## Tiles (`app/src/renderer/honey/tile-art.ts`)
Pointy-top hexagon centred on 0,0, light from the upper left, one sprite per project color, depth, kind and size (radius 12 to 192 px).
- **File:** raised wax rim, cell wall going down, honey pool lit from below, wet highlight, a few bubbles, stamp near the top.
- **Folder:** a comb of small cells with a pale name plate across the middle.
- **Extras:** about 4 in 10 files get one of: drip, pooled honey, bubbles, wax cap, bee stripes, a bee. Picked from the file path, so it never changes (`honey/tile-details.ts`).
- Detail is dropped under 20 px radius. Labels: Inter 600 (folders 700), up to 3 lines, 4.5:1 or better.

## Motion
- Open: cells fill outwards from each project's biggest folder, once, under a second.
- Layers: background, tiles, glow, light, hovered tile, names. Nothing is drawn over a name.
- Hover: the tile lifts and its honey sloshes, then settles. Its section gets an outline.
- Click a section or a legend row: the map zooms in and other projects dim. Escape or `Whole vault` zooms out.
- Activity (`honey/activity.ts`, `honey/glow.ts`): a written file glows, breathes for 25 seconds and fades over 5 minutes. Zoomed out, its whole project section glows. A delete lights up its folder for 15 seconds.
- Added files grow in, removed ones fade out, moved ones travel (0.9 seconds).
- Ambient: a band of light crosses the comb and a drop falls about every 12 seconds, only while the window is focused and visible.
- Off with the OS reduced-motion setting or the app's Reduce motion switch: no lift, slosh, light, drop, tile travel or zoom tween, and the glow is steady.

## Done when
- Adding, writing, renaming and deleting files shows on the map within a second, without a restart.
- `npm test`, `npm run build` (contrast) and `npm run smoke` pass.
- Screenshots: `references/ui-smoke/V1.2.0-*.png`.
- No gradients are built per tile per frame; nothing repaints while idle between light sweeps, and nothing runs while the window is hidden.
