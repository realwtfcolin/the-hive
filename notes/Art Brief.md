---
title: The Hive - Art Brief
tags: [the-hive, art, brief]
updated: 2026-12-23
---

# Art Brief: V1.5.3 "Honey cells, living hive"

Part of [[The Hive]]. Picked by Colin from `notes/mockup/Hive Look Mockup.html` (2026-12-22). V1.2.0 follows Colin's review of V1.1.0: a real hive with dripping honey, names always on top, a glow where files are written, a live map, no spare hexes, connected projects. V1.2.1 adds file types, mixed shades and single tiles that light up instead of a sweep. V1.3.0 adds working bees. V1.4.0 adds zoom limits, a heat map instead of the treemap, and running borders instead of the glow. V1.5.0 adds bee cards and the Context and Problems views. V1.5.1 adds the dashboard's sounds, refresh and full screen. V1.5.2 turns the Context lists into a winner's podium. V1.5.3 makes the heat map thermal, moves the file types onto the map and gives the window its own title bar. V1.6.0 adds the queen and visiting bees, the Status now panel and Snap to action. V1.6.2 redraws the queen and the visiting bees from the worker model and lets the queen build new cells.

**Idea:** the shell is the Network Dashboard (dark, quiet, Inter, 2px borders); the map is a lit beehive. All the boldness is in the map.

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
An old comb behind the map (empty, honey-filled and wax-capped cells) that moves slower than the tiles, a honey curtain dripping from the top edge, and drips under the sections.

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
- Furthest out is 82% of the fitted view; furthest in is a tile about 220 px wide. The hive cannot be dragged off screen.

## Heat map (`honey/heat.ts`; counts in `src/main/heat.ts`)
- The same map as a thermal camera sees it. No changes = cold blue `#3C3FAE` on a near-black violet comb, then magenta `#B81AA6`, red `#EF3B5D`, orange `#FF9320`, yellow `#FFE14D` and nearly white `#FFF6BF`. Zoomed out each folder has one color, zoomed in each file has its own. Names are white on cold tiles and dark on hot ones. No soft lights here, they would look like heat.
- Changes of the last 7 days, on a scale where each step is a few times more: a file is hottest at 25, a folder at 200. Kept in the app's own data. The first count gives each file dated in those 7 days one change; the scale says so.
- The scale is at the bottom right of the map, above the file types, which start folded there.

## Bees (`honey/swarm.ts`, `honey/bee-art.ts`; detection in `src/main/agents.ts`)
- One bee per Claude Code agent at work. It flies in from the top, sits at the tile of the file its agent has in hand and leaves when the agent stops. Writing = buzzing about, reading = sitting with folded wings. No file for 45 seconds, or a file outside the vault: it goes round its project.
- Zoomed out a bee circles the place; zoomed in it sits on the rim, clear of the name. Bees at one file each get their own seat.
- A change nobody claims gets the bee of an agent that is running a shell command there, or else a visitor (at most 4).
- A dark, small, slow bee crosses the old comb behind the tiles now and then.
- Card (`honey/bee-catch.ts`, `panes/BeeCard.tsx`): the pointer catches a bee from 30 px away and holds it still, with a pale ring; Tab reaches each bee too. Shows its name, session or subagent, project, what it does, file and working time. A visitor says that no known agent changed the file.
- The count is at the bottom left ("3 bees working"), hidden at zero. Drawn in code, with a pale edge so a yellow bee shows on yellow tiles.

## Context and Problems (`panes/CostView.tsx`, `panes/ProblemsView.tsx`, `app/panels.css`)
- They lie over the map in the shell's own dark style: 2px borders, amber only for totals, bars, icons and the main button. No honey here, these are for reading, except for the podium.
- Context: two large totals (every session, on use), then a podium for each. A click previews the file. Always called an estimate.
- Podium (`panes/Podium.tsx`, `panes/TokenArt.tsx`, `panes/token-piles.ts`, `app/podium.css`): 1 in the middle and highest with a mountain of tokens, 2 on the left with two bags before a big pile, 3 on the right with a pile. Places 4 to 10 are panels that get smaller and quieter, with a stack of 7 down to 1 coins. The art shows the place, not the amount; the number does that. Coins carry the hexagon.
- `More` opens the rest as a list with bars (`panes/CostList.tsx`) over a blurred backdrop.
- Entrance, once: steps rise, coins drop from the ground up, bags land, in about 1.2 seconds. Off with reduced motion.
- Problems: broken links, orphan notes, unreadable frontmatter. `Select all` per section, and a bar at the bottom that counts the selection and its tasks. Queuing leads to a confirm that shows every exact line. Queued problems say `In the queue`.

## Motion
- Open: cells fill outwards from each project's biggest folder, once, under a second.
- Layers: background, tiles, soft lights, borders of changed files, hovered tile, bees, names. Nothing is drawn over a name.
- Hover: the tile lifts and its honey sloshes, then settles. Its section gets an outline.
- Click a section or a legend row: the map zooms in and other projects dim. Escape or `Whole vault` zooms out.
- Activity (`honey/activity.ts`, `honey/rings.ts`): the border of a changed file runs outwards and fades, again and again, for 20 seconds after the last write. Zoomed out the border of its folder does the same; a delete shows at its folder. In the tree the file's icon does it, or the closed folder it is in.
- Added files are built by the queen (V1.6.2 below), removed ones fade out, moved ones travel (0.9 seconds).
- Ambient (`honey/twinkle.ts`): about one tile in fifty, picked at random, slowly turns pale and fades again (3 to 5 seconds, no halo, never orange). A drop falls every 12 seconds. Only while the window is focused and visible.
- Off with the OS reduced-motion setting or the app's Reduce motion switch: bees sit still at their files, no lift, slosh, soft lights, drop, tile travel or zoom tween, and the border of a changed file is steady.

## V1.6.2: the bees, all from one worker model
Colin likes the worker (the session and subagent bees) and not the first queen and drone. So there is **one model, the worker, and it does not change**. The queen and the visiting bee are that same drawing with the small changes below, nothing else. The slate drone and the long queen of V1.6.0 are dropped. How bees fly, sit and get caught stays.

**Shared by all three:** body outline, amber `#FFDC5E` / `#FFB514` / `#C26A02`, three stripes and dark tail tip `#1F1002`, legs, dark head `#2A1703` with two eyes and antennae, furry middle, clear veined wings with the same beat and the same fold at rest, line widths, light from the upper left, pale edge `#FFFBE8` (never a glow). Seen from above, facing right, centred on the middle of the body; 1 unit = half a worker's length. Paint all three with the worker's own drawing code plus options, not with copies of it. The image box stays 1.9 units each way, so shadows, seats and the catch ring line up.

| | Worker | Visiting bee | Queen |
|---|---|---|---|
| Stands for | a subagent, or a session editing files itself | a file changed, no known agent | the Assistant |
| Size | 1 (32 to 48 px long, as now) | 1 | 1.35, everything scaled together |
| Difference | none | the furry middle is cream instead of brown | a crown, and an abdomen 1.15 times as long |

**Visiting bee:** only the fur changes: `#FFF6D2` in the middle, `#EBD9A6` at 0.55, `#A98A4E` at the edge, with the worker's dark strands `#4A2604` around it. Same size and place as the worker's fur (radius 0.29 at x 0.24). It is about 9 px wide on the smallest bee, so it reads at every zoom. No grey, no big eyes, no other wings.

**Queen**
- Abdomen: the worker's, stretched 1.15 times backwards from where it meets the fur; the three stripes and the dark tip stretch with it. No extra stripes, no pale collar. Fur, head, legs and wings are the worker's; the wings are not shortened.
- Crown: three points and a flat base, `#FFF6D2` with a dark edge `#2A1200` (about 2 px), no jewels or shine. It sits over the back of the head, points forward and turns with her; the outer half of each eye and the antennae stay visible. About 0.5 units wide; never under 9 px on screen.
- Always one. Drawn above the workers, under the names. Not counted in "3 bees working".
- Idle: hovers at the edge of the hive, a slow drift of about 6 px over 4 seconds. Bees at work: glides next to their area, 60 to 90 px outside it, and faces it. She is over a tile only while she builds a cell (below). Reduced motion: she is simply at her place, still.
- Hover card, same style as the others: title `Queen bee`, then `Who: The Assistant` and `Now: Watching 3 bees`, `Building a new cell` (or `Building 12 new cells`) or `Waiting for the next task`.

**At every zoom:** the same drawing, detail included; nothing is swapped or left out when far. In the panel all bees are 40 px long, the queen too: there the crown tells her apart.

**Names:** the queen is `Queen bee`. Every other bee is `Forager bee`, `Guard bee` or `House bee`, picked at random and kept for as long as that bee exists. The name says nothing about the look: any of the three can have cream fur. `Drone bee` and `Visiting bee` are never shown. Session, subagent or `Changed by no known agent` may be a detail line in the hover card.

The dark bee behind the map stays as it is: small, brown, without a pale edge, under the tiles.

**Test:** beside each other in one screenshot, all three look like the same species. In grey-scale at both zooms the queen (crown, larger) and the visiting bee (pale middle) can still be told from a worker.

## V1.6.2: the queen builds a new cell
When a new file appears while the app runs, whoever made it, the queen builds its cell. Not for files there at start, nor for moved or renamed ones. For these cells this replaces the "grow in" of added files.

1. **Marked, at once:** the empty place shows a thin hexagon outline, 2 px, wax `#F3D27A` at 45%, on the dark comb. The change is on the map within a second even while she is still on her way. If other tiles have to move, they move now.
2. **Flight, 0.5 to 1.2 seconds** by distance, `--ease`: she faces where she flies, wings beating, and slows down over the place.
3. **Walls, 1.2 seconds:** she hovers over the middle of the cell, her shadow close under her. The wax rim is drawn along the outline, edge by edge, clockwise from the top corner, 0.2 seconds each, in solid `#F3D27A`. She turns slowly with the edge being drawn, so her head points at it.
4. **Honey, 0.4 seconds:** honey in the tile's own color rises from the middle out to the walls, and the wax rim turns into the tile's normal rim. From here on it is an ordinary tile and it stays.
5. **Off again:** she lifts off, the name and stamp fade in (`--dur`), the border of a changed file starts to run as usual, and she glides back to watching.

- **New folder:** the same, with the small comb of a folder in place of the honey.
- **Several files:** a second file while she builds waits its turn, nearest first. Three or more within a second are one visit: she hovers once over the middle of their area, turning slowly, and all cells build together, each starting 60 ms after the one before (less when there are many), all done within 2.5 seconds. Spread over the hive: she goes to the largest group, the others build at the same time without her.
- **Never kept waiting:** a cell she has not reached after 3 seconds builds itself. Caught by the pointer while building: she holds still and the cell finishes.
- **Zoomed out** (tiles under 20 px radius): no separate edges; the outline closes in one line, then fills. Same times, and she keeps her size.
- **Heat map:** the same steps, but the cell fills with its heat color.
- **Snap to action:** her building place counts as a place to show. Off: the map does not move for her.
- **Quiet:** no sparkles, dust, glow, flash or sound.
- **Reduced motion:** no flight; the finished cell is there at once with the steady border of a changed file, and she stays at her place. When the window is hidden, the finished cell is also there at once.

## V1.6.0: Status now, Snap to action

**Status now** (right column, above the preview)
- Own panel in the shell style, like the preview: `--bg-1`, `--bw` `--line` border, `--r-lg`, same width, same gap as between the other panels. No honey. Header: `Status now` as a section label, the number of bees at the right.
- Card: `--bg-2`, `--bw` `--line`, `--r-md`, padding `--s2` `--s3`, `--s2` between cards, about 64 px high. Left: the bee, 40 px, facing right, still. Right, three lines that never wrap:
  1. name (`Forager bee`, `Guard bee` or `House bee`) in `--text` 600; at the right the time working, `--text-3`, tabular
  2. file name in `--text`, cut in the middle, full path as tooltip
  3. a dot in the project's yellow, project name, then `Writing`, `Reading`, `Thinking` or `Running a command`, `--text-2`

```
┌ Status now ─────────────────── 2 ┐
│ ┌──────────────────────────────┐ │
│ │ (bee)  Forager bee    4 min  │ │
│ │        swarm.ts              │ │
│ │        ● The Hive · Writing  │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ (bee)  Guard bee             │ │
│ │        Inbox.md              │ │
│ │        ● Claude · Changed    │ │
│ └──────────────────────────────┘ │
└──────────────────────────────────┘
```
- `Writing` and `Changed` also get a small pencil icon in `--amber`; the word always stays. A visiting bee has cream fur, no time, and says `Changed`.
- The whole card is a button: hand cursor, hover `--bg-hover`, focus `--bw-strong` `--amber`. No file in the vault: not clickable, tooltip `No file on the map`.
- Order: longest at work first, visitors last; cards do not jump when their file changes. In: fade and 6 px rise, `--dur`. Out: fade, then the rest close up. Reduced motion: at once.
- Height follows the cards up to 40% of the column (about 4 cards), then the list scrolls inside and the header stays. The preview keeps the rest.
- Empty: one row, as high as one card: the queen, 40 px, and `The queen is waiting for the next task.` in `--text-2`.

**Snap to action** (`map-tools`, top right)
- First in the group, before fit, with a 2px divider `#57461F` after it. Icon only, same 32 x 28 px button: four corner brackets around a small filled hexagon, 2px strokes, so it does not look like fit.
- Off: like its neighbours. On: `#FFE9AE` with `#140B00` icon, the same as the chosen view, also on the heat map. `aria-pressed` carries the state.
- Tooltip and label: `Snap to action: follow the bees` when off, `Snap to action is on: click to stop` when on. Sounds: `toggle-on`, `toggle-off`.
- On with nothing happening: it stays lit and the map stays put. Moved by hand: it goes off at once, without a message.
- The move: 0.7 seconds, `--ease`, with about 80 px of room around the places. Reduced motion: it jumps.

## Done when
- Adding, writing, renaming and deleting files shows on the map within a second, without a restart.
- `npm test`, `npm run build` (contrast) and `npm run smoke` pass.
- Screenshots: `references/ui-smoke/V1.5.3-*.png`.
- No gradients are built per tile per frame; the soft lights redraw at most 10 times a second, and nothing runs while the window is hidden.
