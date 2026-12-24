---
title: The Hive - Art Brief
tags: [the-hive, art, brief]
updated: 2026-12-23
---

# Art Brief: V1.5.3 "Honey cells, living hive"

Part of [[The Hive]]. Picked by Colin from `notes/mockup/Hive Look Mockup.html` (2026-12-22). V1.2.0 follows Colin's review of V1.1.0: a real hive with dripping honey, names always on top, a glow where files are written, a live map, no spare hexes, connected projects. V1.2.1 adds file types, mixed shades and single tiles that light up instead of a sweep. V1.3.0 adds working bees. V1.4.0 adds zoom limits, a heat map instead of the treemap, and running borders instead of the glow. V1.5.0 adds bee cards and the Context and Problems views. V1.5.1 adds the dashboard's sounds, refresh and full screen. V1.5.2 turns the Context lists into a winner's podium. V1.5.3 makes the heat map thermal, moves the file types onto the map and gives the window its own title bar. V1.6.0 adds the queen and visiting bees, the Status now panel and Snap to action. V1.6.2 redraws the queen and the visiting bees from the worker model and lets the queen build new cells. V1.8.0 makes the podium grander. V1.8.2 makes the honey flow and drip. V1.9.0 puts the whole map inside a drawn hive.

**Idea:** the shell is the Network Dashboard (dark, quiet, Inter, 2px borders); the map is a lit beehive. All the boldness is in the map.

**More in two linked notes:**
- [[Art Brief Bees and Podium]]: "V1.8.0: a grander podium", "V1.6.2: the bees, all from one worker model", "V1.6.2: the queen builds a new cell", "V1.6.0: Status now, Snap to action".
- [[Art Brief Honey and Hive]]: "V1.8.2: living honey", "V1.9.0: the hive around the map".

## Tokens (`app/src/renderer/design/tokens.css`)
- Shell: bg `#07090D`, panels `#0E1117` / `#141821` / `#1B202B`, line `#3D3F43`, text `#E6E9EF`, muted `#98A1B2`. Borders `--bw` 2px, `--bw-strong` 3px for selected. No glow or halo.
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

Every tile gets one of six shades (lighter, darker, warmer, more lemon) with its own gradient direction, picked from its path (`honey/variety.ts`). A test keeps each shade closest to its own project and labels at 4.5:1. The depth step is under it, so it now shows as an average, not on every single tile.

## Hive background (`honey/background.ts`, `honey/drips.ts`)
An old comb behind the map (empty, honey-filled and wax-capped cells) that moves slower than the tiles, living honey running from the top edge ("V1.8.2: living honey" in [[Art Brief Honey and Hive]]), and still drips under the sections.

## Shape of the map (`panes/honeycomb-layout.ts`, `panes/honeycomb-live.ts`)
- A folder is exactly its own hex plus its files, packed ring by ring. No spare hexes: an empty folder is one tile.
- Every project shares at least one edge with another, so the map is one hive.
- A change on disk keeps every other tile where it is when it fits; otherwise the map is laid out again and the tiles travel.

## Tiles (`app/src/renderer/honey/tile-art.ts`)
Pointy-top hexagon centred on 0,0, light from the upper left, one sprite per project color, depth, kind and size (radius 12 to 192 px).
- **File:** raised wax rim, cell wall going down, honey pool lit from below, wet highlight, a few bubbles, stamp near the top.
- **File types** (`honey/file-types.ts`): told apart by shape, never by color. Bold pattern while tiles have no name; soft pattern plus a small mark under the name close up. The key is under the tree.
  Markdown = lines, code = angle brackets, web and style = rings, picture = hills and a sun, data = dots, other (backups, logs, fonts, text) = plain honey.
- **Folder:** a comb of small cells with a pale name plate across the middle.
- **Extras:** about 1 in 3 files gets one of: drip, pooled honey, bubbles, wax cap, a bee. Picked from the file path, so it never changes (`honey/tile-details.ts`).
- Detail is dropped under 20 px radius. Labels: Inter 600 (folders 700), up to 3 lines, 4.5:1 or better.

## Controls and zoom (`honey/limits.ts`, `panes/MapTools.tsx`)
- Top left: Hexes / Heat map / Context / Problems, with `Whole vault` under it when zoomed in. Top right: fit, zoom out, zoom in. Bottom left: bee count. Bottom right: the file types, foldable (`panes/MapKey.tsx`); only its header takes clicks.
- Not full screen: no Windows title bar. The top bar runs edge to edge, drags the window and holds the three window buttons in the app's colors.
- Furthest out is 82% of the fitted view (from V1.9.0: 90%, and the fit is the whole hive); furthest in is a tile about 220 px wide. The hive cannot be dragged off screen.

## Heat map (`honey/heat.ts`; counts in `src/main/heat.ts`)
- The same map as a thermal camera sees it. No changes = cold blue `#3C3FAE` on a near-black violet comb, then magenta `#B81AA6`, red `#EF3B5D`, orange `#FF9320`, yellow `#FFE14D` and nearly white `#FFF6BF`. Zoomed out each folder has one color, zoomed in each file has its own. Names are white on cold tiles and dark on hot ones. No soft lights here, they would look like heat.
- Changes of the last 7 days, on a scale where each step is a few times more: a file is hottest at 25, a folder at 200. Kept in the app's own data. The first count gives each file dated in those 7 days one change; the scale says so.
- The scale is at the bottom right of the map, above the file types, which start folded there.

## Bees (`honey/swarm.ts`, `honey/bee-art.ts`; detection in `src/main/agents.ts`)
- One bee per Claude Code agent at work. It flies in from the left or right (from V1.9.0 through the hive's entrances), sits at the tile of the file its agent has in hand and leaves when the agent stops. Writing = buzzing about, reading = sitting with folded wings. No file for 45 seconds, or a file outside the vault: it goes round its project.
- Zoomed out a bee circles the place; zoomed in it sits on the rim, clear of the name. Bees at one file each get their own seat.
- A change nobody claims gets the bee of an agent that is running a shell command there, or else a visitor (at most 4).
- A dark, small, slow bee crosses the old comb behind the tiles now and then.
- Card (`honey/bee-catch.ts`, `panes/BeeCard.tsx`): the pointer catches a bee from 30 px away and holds it still, with a pale ring; Tab reaches each bee too. Shows its name, session or subagent, project, what it does, file and working time. A visitor says that no known agent changed the file.
- The count is at the bottom left ("3 bees working"), hidden at zero. Drawn in code, with a pale edge so a yellow bee shows on yellow tiles.

## Context and Problems (`panes/CostView.tsx`, `panes/ProblemsView.tsx`, `app/panels.css`)
- They lie over the map in the shell's own dark style: 2px borders, amber only for totals, bars, icons and the main button. No honey here, these are for reading, except for the podium.
- Context: two large totals (every session, on use), then a podium for each. A click previews the file. Always called an estimate.
- Podium (`panes/Podium.tsx`, `panes/TokenArt.tsx`, `panes/token-piles.ts`, `app/podium.css`): 1 in the middle and highest, 2 on the left, 3 on the right. Places 4 to 10 are panels that get smaller and quieter. What each place shows: "V1.8.0: a grander podium" in [[Art Brief Bees and Podium]]. The art shows the place, not the amount; the number does that. Coins carry the hexagon.
- `More` opens the rest as a list with bars (`panes/CostList.tsx`) over a blurred backdrop.
- Entrance, once: steps rise, coins drop from the ground up, bags land, in about 1.2 seconds. Off with reduced motion.
- Problems: broken links, orphan notes, unreadable frontmatter. `Select all` per section, and a bar at the bottom that counts the selection and its tasks. Queuing leads to a confirm that shows every exact line. Queued problems say `In the queue`.

## Motion
- Open: cells fill outwards from each project's biggest folder, once, under a second.
- Layers: background, tiles, soft lights, borders of changed files, hovered tile, bees, names. Nothing is drawn over a name.
- Hover: the tile lifts and its honey sloshes, then settles. Its section gets an outline.
- Click a section or a legend row: the map zooms in and other projects dim. Escape or `Whole vault` zooms out.
- Activity (`honey/activity.ts`, `honey/rings.ts`): the border of a changed file runs outwards and fades, again and again, for 20 seconds after the last write. Zoomed out the border of its folder does the same; a delete shows at its folder. In the tree the file's icon does it, or the closed folder it is in.
- Added files are built by the queen ("V1.6.2: the queen builds a new cell" in [[Art Brief Bees and Podium]]), removed ones fade out, moved ones travel (0.9 seconds).
- Ambient (`honey/twinkle.ts`): about one tile in fifty, picked at random, slowly turns pale and fades again (3 to 5 seconds, no halo, never orange). Only while the window is focused and visible. The honey has its own rules: "V1.8.2: living honey" in [[Art Brief Honey and Hive]].
- Off with the OS reduced-motion setting or the app's Reduce motion switch: bees sit still at their files, no lift, slosh, soft lights, drop, tile travel or zoom tween, and the border of a changed file is steady.

## Done when
- Adding, writing, renaming and deleting files shows on the map within a second, without a restart.
- `npm test`, `npm run build` (contrast) and `npm run smoke` pass.
- Screenshots: `references/ui-smoke/V1.5.3-*.png`.
- No gradients are built per tile per frame; the soft lights redraw at most 10 times a second, and nothing runs while the window is hidden.
