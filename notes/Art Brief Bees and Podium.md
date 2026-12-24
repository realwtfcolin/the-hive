---
title: The Hive - Art Brief: Bees and Podium
tags: [the-hive, art, brief]
updated: 2026-12-23
---

# Art Brief: Bees and Podium

Part of [[The Hive]]. Split from [[Projects/The Hive/notes/Art Brief|Art Brief]] (2026-12-23); the shared look, tokens and palette are there.

## V1.8.0: a grander podium
Number 1 is a treasure, not a bigger pile. Every place below it is plainly less, so the order reads from the art alone. Both podiums of the Usage view use the same art.

| Place | Art |
|---|---|
| 1 | light rays, a golden plinth, an open treasure chest running over, a crown of tokens on top, a bag and a pile at each side |
| 2 | two bags before a big pile, exactly as now |
| 3 | one bag before a pile |
| 4, 5, 6 | a coin pile, a smaller one, a smaller one still |
| 7, 8, 9, 10 | one stack of 4, 3, 2, 1 coins, exactly as now |

**Shared rules**
- Drawn in code in `panes/TokenArt.tsx`, from the coins, `Bag`, `Heap` and `pile()` that exist. If that file would pass about 200 lines, number 1 goes in its own file. New gradients go in `TokenDefs`, once per page.
- Frame: x = 0 is the middle, y = 0 the ground, up is negative, light from the upper left, outline `#4A2902`. Coins and the big bag are the same size on screen at places 2 and 3.
- Flat and crisp: no blur, filter, glow or halo. The rays are flat wedges.
- The number medal covers the bottom middle of the art (|x| under 24, y below -6). Nothing that matters goes there.
- Hidden from screen readers, as now. Steps, medals, names and numbers do not change.

**Number 1**: `viewBox="-160 -236 320 254"`, width 99% as now. From back to front:
1. **Rays:** 9 wedges from (0, -116), every 21 degrees from -84 to 84 around straight up. In turn long (116 units, 10 degrees wide) and short (96 units, 6 degrees wide), starting and ending long. `#FFD15C`, 0.3 at the center to 0 at the tip. They stay inside the frame, off the neighbors.
2. **Side piles:** left peak x -104, height 104, half width 56; right peak x 106, height 92, half width 54.
3. **Plinth:** two golden tiers, the lower one x -112 to 112, y 4 to -14, the upper one x -92 to 92, y -14 to -30. Front `#FFF0A8` to `#F0A51A` to `#9C5A08`, with a 3 unit `#FFF0A8` top edge on each.
4. **Chest lid, open, behind the coins:** an arch x -70 to 70, y -84 up to -150. Dark inside `#2A1200`, wooden rim `#8A4F1C`, gold edge 5 units wide.
5. **Coins in the chest:** a pile of height 62, half width 64, standing on y -84.
6. **Chest body:** x -66 to 66, y -30 to -84, wood `#8A4F1C` to `#4A2408` with two plank lines. Gold bands `#FFD95E` to `#D8920F`: along the top, along the bottom, and upright at x -44 and 44. In the middle a gold hexagon lock, radius 13, with a dark `#4A2408` hexagon in it.
7. **Overflow:** 10 to 14 loose coins over the front edge of the chest, left of the lock (x -58 to -20), down over the plinth to the ground, and 4 or 5 at the right (x 30 to 58). The lock stays free.
8. **Crown of tokens:** on top of the coins, middle x 0, base at y -138, 64 wide, top at y -184. A gold band 10 high with three small dark hexagons, five points, and on each point a coin seen from the front, radius 6. It stands clear above the lid.
9. **Bags:** `Bag` at x -118 and x 118, size 0.95, in front of the plinth's ends.
10. **Foot and sparkles:** loose coins along the ground from x -145 to 145, and four of the present sparkles: at the crown, on the coins in the chest, one at each side pile.

**Number 2:** no change.

**Number 3**: `viewBox="-100 -90 200 108"`, width 77% (now 84%), which gives its coins and bag the size of number 2's.
- Pile: peak x -22, height 64, half width 76, and a low one at x 40, height 30, half width 56.
- One `Bag` at x 34, size 1.12, in front. It is on the outer side, as number 2's big bag is, so the two sides mirror each other.
- Four loose coins in front, one of them seen from the front. Together with its step it stays clearly lower than number 2.

**Numbers 4, 5, 6**: small piles from flat coins, placed by hand in rows like a pyramid: 17 units between coins, 8 between rows, each row shifted by half a coin, up to 2 units and 8 degrees of disorder. Shades mixed. No bags, no sparkles.

| Place | Rows, from the ground | viewBox | Width | Width when the podium is under 820 px |
|---|---|---|---|---|
| 4 | 5, 4, 3, 2, and one coin seen from the front leaning at the right foot (x 30, y -1) | `-49 -32 98 46` | 80 px | 64 px |
| 5 | 4, 3, 2 | `-41 -24 82 36` | 66 px | 54 px |
| 6 | 3, 2, 1 | `-33 -16 66 28` | 52 px | 42 px |

**Numbers 7 to 10:** no change (28, 25, 22 and 20 px).

```
             \   |   /
           \  _o_o_o_  /          rays, crown
         ___ /ooooooo\ ___
        |   ooooooooooo   |       lid, coins
   oo   |=|=====⬡=====|=|   oo
  (⬡)   |o|___________|_|  (⬡)    chest, bags
 (___) [oo_______________] (___)  plinth
```

**Entrance**, once, at most 1.6 seconds: steps rise as now; plinth and chest rise with their step; the coins drop into the chest, then the overflow; the bags land; the crown lands last with the bags' small bounce; then rays and sparkles fade in. After that all of it is still: rays do not turn or pulse. With reduced motion everything is there at once; new animation classes go in both reduced-motion lists in `podium.css`.

**Test:** in one screenshot with the names covered, anyone can put the ten in order. Number 1 still reads as a chest with a crown when the podium is 420 px wide. No art touches a neighbor or a name, and long names in 4 to 6 still fit on two lines at 980 px.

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
