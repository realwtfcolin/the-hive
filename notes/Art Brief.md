---
title: The Hive - Art Brief
tags: [the-hive, art, brief]
updated: 2026-12-23
---

# Art Brief: V1.5.3 "Honey cells, living hive"

Part of [[The Hive]]. Picked by Colin from `notes/mockup/Hive Look Mockup.html` (2026-12-22). V1.2.0 follows Colin's review of V1.1.0: a real hive with dripping honey, names always on top, a glow where files are written, a live map, no spare hexes, connected projects. V1.2.1 adds file types, mixed shades and single tiles that light up instead of a sweep. V1.3.0 adds working bees. V1.4.0 adds zoom limits, a heat map instead of the treemap, and running borders instead of the glow. V1.5.0 adds bee cards and the Context and Problems views. V1.5.1 adds the dashboard's sounds, refresh and full screen. V1.5.2 turns the Context lists into a winner's podium. V1.5.3 makes the heat map thermal, moves the file types onto the map and gives the window its own title bar. V1.6.0 adds the queen and visiting bees, the Status now panel and Snap to action. V1.6.2 redraws the queen and the visiting bees from the worker model and lets the queen build new cells. V1.8.0 makes the podium grander. V1.8.2 makes the honey flow and drip. V1.9.0 puts the whole map inside a drawn hive.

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
An old comb behind the map (empty, honey-filled and wax-capped cells) that moves slower than the tiles, living honey running from the top edge ("V1.8.2: living honey" below), and still drips under the sections.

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
- Podium (`panes/Podium.tsx`, `panes/TokenArt.tsx`, `panes/token-piles.ts`, `app/podium.css`): 1 in the middle and highest, 2 on the left, 3 on the right. Places 4 to 10 are panels that get smaller and quieter. What each place shows: "V1.8.0: a grander podium" below. The art shows the place, not the amount; the number does that. Coins carry the hexagon.
- `More` opens the rest as a list with bars (`panes/CostList.tsx`) over a blurred backdrop.
- Entrance, once: steps rise, coins drop from the ground up, bags land, in about 1.2 seconds. Off with reduced motion.
- Problems: broken links, orphan notes, unreadable frontmatter. `Select all` per section, and a bar at the bottom that counts the selection and its tasks. Queuing leads to a confirm that shows every exact line. Queued problems say `In the queue`.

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

## V1.8.2: living honey
Real honey runs over the top edge: heavy, glossy, slow. The eye goes there first; the comb behind the map only just lives. Nothing beats in time. This replaces the still curtain and the drop every 12 seconds.

**Shared rules**
- Drawn in code, no pictures, no dependency. Light from the upper left. Crisp shapes: no blur, glow or halo.
- Layers, back to front: comb, glints and ooze, top honey with its drops, dark bee, tiles, everything else as now. So honey passes behind tiles, names and buttons, never over them.
- The honey belongs to the window: panning and zooming do not move it (from V1.9.0 it belongs to the hive: see "V1.9.0: the hive around the map"). Glints and ooze belong to the comb and move with it.
- All timing comes from one seeded random source and the clock, so a moment can be drawn again in a test. Sites are laid out from the left with a fixed seed: a resize adds or removes sites at the right and leaves the others alone.

**The lip** (whole width, top 0 to about 150 px)
1. **Shadow on the comb:** the lip's own shape, 5 px lower and 3 px right, `#0E0802` at 30%, hard edge.
2. **Back sheet:** a second, darker lip behind the first, `#6B3703` to `#9A5A08`, 8 to 16 px lower between the drips. It gives depth and does not move.
3. **Body:** 30 to 48 px thick in long uneven waves (no two alike, 90 to 220 px each), a full rounded lower edge. Top to bottom `#8A4A04`, `#B86C08` at 20%, `#E08F10` at 60%, `#FFC84A` at the thin lower ends. Outline 2 px `#462200` at 75%.
4. **Drips:** 16 to 60 px apart, 9 to 24 px wide, wide shoulders into the lip, slim neck, round heavy end. Two in three are short (20 to 45 px below the lip), the others long (60 to 105 px).
5. **Gloss:** a broad soft-ended band `#FFE7A0` at 45% along the upper third of the lip, broken where it dips; a sharp 2.4 px line `#FFF0BE` at 75% on the left of every drip; a dot `#FFFBE8` on every round end; a thin `#FFDD80` line at 60% just inside the lower right edge, where light comes through.
6. **Inside:** 1 or 2 bubbles per 100 px, radius 1.5 to 3, a pale ring with a dot at the upper left.

**Flow** (always, very slow)
- The lower edge sags and recovers by up to 4 px: two waves together, of 11 and 17 seconds, each part of the lip at its own point in them.
- One or two bulges, 70 to 100 px wide and 5 px thick, creep along the lip at 5 to 8 px a second. The gloss bends with them.
- Now and then (each long drip every 15 to 30 seconds) a bead of thicker honey slides down inside a long drip in 4 seconds and makes its end 1 to 2 px fuller.

**The drops:** about one site per 110 px, always at the end of a drip, short or long, never two neighbors of the same size.

| Size | Share | Radius when it lets go | Thread | End |
|---|---|---|---|---|
| Small | 50% | 3 to 4 px | 10 to 20 px | fades out while falling, between 35% and 60% of the height |
| Medium | 35% | 5 to 7 px | 25 to 40 px | fades out between 65% and 90% of the height |
| Large | 15% | 8 to 10 px | 45 to 70 px | falls to the bottom and splashes |

One turn of a site, every number picked anew each time:

| Step | Time | What it looks like |
|---|---|---|
| Rest | 12 to 40 s | a plain drip end, flowing with the lip |
| Swell | 5 to 10 s | the end fills from nothing to full size, slow at first; it sinks 6 to 12 px, its gloss dot grows |
| Stretch | 1.6 to 3 s | the weight wins: the drop sinks, speeding up, and pulls a thread that thins from the drip's width to 1.2 px. Drop is a teardrop, widest low |
| Break | 0.12 s | the thread parts one third from the top: the upper bit springs into the drip, the lower bit into the drop as a short tail |
| Fall | about 1.3 s for 800 px | starts at 40 px a second, gains 900 px a second every second; up to 1.25 times longer than wide, tail gone after 0.2 s |
| Recoil | 1.2 s | the drip jumps up 5 px (small: 2), swings twice, each less, and rests |

- **Splash** (large only, 12 px above the bottom edge): the drop flattens to an ellipse 3 times as wide as high in 0.12 s, 3 to 5 beads of radius 1 to 2 px hop 8 to 18 px sideways and up to 12 px high, then all of it sinks and fades within 0.9 s. No puddle stays.
- **Never in unison:** at least 0.7 s between two breaks (the later one keeps stretching), at most 3 drops in the air, at most 4 sites swelling or stretching, never two neighbors. On a 1400 px map one lets go about every 3 seconds, sometimes two close together, sometimes none for 8.
- **At the start** the sites are already spread over their turns; the first drop lets go after 2 to 4 seconds.

```
 rest      swell     stretch    break      fall     recoil
══╲ ╱══   ══╲ ╱══   ══╲ ╱══   ══╲ ╱══   ══╲ ╱══   ══╲_╱══
   U         ( )        |          '         U          ~
              U         |          .
                       ( )        ( )
                        U          U         (_)
```

**Living background** (you notice it only when you look)
- **Glints:** in a honey-filled comb cell a short highlight, `#FFE296`, slides along the honey's surface from left to right in 4 seconds, fading in and out, at most 30%. A new one every 3 to 6 seconds, at most 2 at once, never in cells next to each other.
- **Ooze:** every 40 to 70 seconds one honey-filled cell runs over: a drip 8 to 10 px wide creeps 40 to 60 px down over the wax in 14 seconds, holds for 4, fades in 6. Comb honey colors (`#B26208` to `#EEA628`) at 55%, one thin gloss line, no falling drop. One at a time.
- Both prefer cells no tile covers. The comb itself, its light and its shadow stay still.
- The drips under the sections stay as they are, still: they are part of the tiles.

**Heat map:** the same shapes and timing in thermal colors. Honey is cold here: the top honey stays blue to violet, never magenta, red, orange or yellow, because those mean changes.

| Part | Color |
|---|---|
| Back sheet | `#120A33` to `#1E1457` |
| Body, top to lower ends | `#1B1150`, `#2A1C78`, `#3F2FA6`, `#6A4FD0` |
| Outline, shadow | `#080418` |
| Gloss lines and dots | `#CFC6FF`, at two thirds of the normal strength |
| Drop | `#7A55DC` while it hangs, cooling to `#2F3AA0` as it falls; the splash is `#2F3AA0` |
| Ooze | `#2A1C78` to `#4A36C0` at 55% |
| Glints | none, a light in the comb would look like heat |

Use these colors directly; do not run the map's recoloring for moving honey.

**Panels:** none. They are for reading, and the honey says enough. No sheen on borders, no drips on Usage, Problems, the sidebar or the podium. While Usage or Problems covers the map, the honey stops.

**Animations setting**

| Choice | Top honey | Glints and ooze |
|---|---|---|
| Full | moves | move |
| Light | moves | none |
| Off, or reduced motion | still: the full lip and its gloss, three sites caught swelling at different sizes, nothing in the air | none |

It governs only this section; bees and borders keep their own rules. Changing it works at once.

**Cheap to draw**
- Own canvas between the comb and the tiles, so a honey frame never redraws the map. At most 30 frames a second; glints and ooze need 10.
- Pre-draw what holds still (back sheet, body colors, bubbles, drop sprites per size). Per frame move the lower edge, the gloss and the active drops. Clear only the top strip (about 230 px) and the boxes around falling drops.
- Runs while the window is visible. Hidden, minimized or covered: no frames at all. On return it goes on from where it was, without a burst of drops.

**Test:** two screenshots 2 seconds apart show different drops and a different lower edge. In one screenshot at least three sizes or stages of drop can be seen. With the names read aloud, nobody loses one to honey. In the Heat map no honey can be taken for a changed file. After a minute of work beside it, the background has not drawn the eye.

## V1.9.0: the hive around the map
The honeycomb hangs inside one real hive, seen as if its front were cut away: a thick shell all round, the old comb as its back wall, honey under its ceiling, a branch above, a way in on the left and on the right. Zoomed out you see a hive; zoomed in you are in it. It is detailed but dark: the tiles stay the only bright thing.

```
 ════════════╦═══════════════════╦═══════════   branch
             ╚╗ ╭─────────────╮ ╔╝              two straps, collar
            ╭─┴─┴─────────────┴─┴─╮
         ╭──┤ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ ├──╮          coils; honey under the ceiling
       ╭─┤ ▓▓  U   ▓ U    ▓  U  ▓▓  ├─╮
      ╭┤ ▓      U    ⬡⬡⬡    U      ▓ ├╮        rim (inner edge of the shell)
      ├┤ │  .  ⬡⬡⬡⬡ ⬡⬡⬡⬡⬡  .     │ ├┤
      ├┤ │    ⬡⬡⬡⬡⬡⬡⬡⬡⬡⬡⬡⬡      │ ├┤
      ╰╯ ╯   ⬡⬡⬡⬡⬡⬡⬡⬡⬡⬡⬡⬡⬡    ╰ ╰╯
 bee ~~>      ⬡⬡⬡⬡⬡⬡⬡⬡⬡⬡⬡⬡         <~~ bee    entrances
    ▀▀▀▀▀╮   ⬡⬡⬡⬡⬡⬡⬡⬡⬡⬡⬡    ╭▀▀▀▀▀           landing boards
      ├┤ │     ⬡⬡⬡⬡⬡⬡⬡⬡     . │ ├┤
      ╰┤ │  .    ⬡⬡⬡⬡⬡         │ ├╯             old comb behind the tiles
       ╰┤ ╲        ⬡⬡         ╱ ├╯
        ╰─┤ ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒ ├─╯                pooled honey on the floor
           ╰──┬───────────┬──╯
              ╰───────────╯                     foot
```

**Layers, back to front:** outside, branch, comb (back wall), glints and ooze, pooled honey, top honey and drops, dark bee, shell with rim and entrances, tiles, everything else as now. Comb, honey and dark bee are cut off at the rim. Only the shell lies over the honey, so the lip seems to come out from behind the rim.

**Shape and size** (map coordinates, y down; pure code with tests, for example `honey/hive-shape.ts`)
- Cavity: with u = (x - cx) / A and v = (y - cy) / B, a point is inside when |u / (1 + 0.06 v)|^2.5 + |v|^2.5 <= 1. A soft barrel, slightly fuller at the bottom.
- A / B is the width / height of the structure, kept between 0.85 and 1.35. cx is the structure's middle; cy is 0.03 B above its middle.
- B is the smallest that keeps the corners of every tile, plus 2 tile radii of room, inside the cavity and between v = -0.86 (honey above) and v = 0.92 (pool below). Never under 14 tile radii, so a tiny vault still gets a hive.
- Shell thickness T = 0.13 x the smaller of A and B. Its outer edge is the same curve with A + T and B + T.
- **Growing:** B goes up in steps of 3%, and down only when it is two steps too big, so one file rarely changes it. A change takes 0.9 seconds, `--ease`, together with the travelling tiles. Reduced motion: at once.

**Parts**

| Part | How it is drawn |
|---|---|
| Outside | `#140C05` in the middle to `#090603` at the corners. No comb, sky or leaves here: calm behind the buttons |
| Branch | runs across the whole window above the hive, 0.11 B thick, gently uneven. Bark `#4A3015`, `#2E1C0B`, `#1A0F05`, 5 to 7 long grain lines, two knots, one short broken twig. Its underside is 0.04 B above the shell |
| Mount | a wax collar on top of the shell, 0.5 A wide, that grips the branch with two straps (`#5A3A16`, seam lines `#1C0F04`) |
| Outer shell | 11 stacked coils like an old straw and wax hive. Each bulges 0.015 B, so the outline is softly scalloped. Lit `#7A5120` at the upper left, `#4E3010`, `#2A1807` at the lower right. Between coils a 2 px seam `#1C0F04` with a 1.5 px light line `#8A5E28` under it |
| Coil texture | short fibres along each coil, 6 to 18 px, one tone lighter or darker than the coil (at most 8%). On about one coil in three a stitch of slanted ties; four small wax patches, smooth, `#6B4518` |
| Middle layer | inside the coils, a quarter of T: two thin wavy layers of dark wax, `#3A220B` and `#2C1908`, like the rings of a tree |
| Rim | the inner edge, a fifth of T: smooth rounded wax, `#8F6226` at the lit side to `#4E3010`, one 2 px line `#A87830` on the edge facing the upper left. On it 5 or 6 small half-built cell cups |
| Shadow | from the rim into the cavity, 0.08 B wide, `#0E0802` from 70% to 0, a little wider at the upper left. It gives the depth |
| Back wall | the present old comb, unchanged: same cells, same slower movement, same shade over it |
| Foot | the lowest coil, narrower, with one still honey drip under it |

**Entrances:** one left, one right, middle at v = 0.12, mirrored in place but not in detail.
- An opening straight through the shell, 0.18 B high, rounded, dark inside (`#0E0802`), so the comb is seen through it at the inner end. The coils bend around it.
- Around it a frame of worn wood `#6E4A20` to `#3A2410`, 0.03 B wide, with a thin lit upper edge.
- Below it a wooden landing board, sticking 0.12 A out of the shell, 0.035 B thick, two grain lines and one small support. One still run of honey, 0.1 B long, hangs from the frame of the left one only.
- **Bees** (keeps V1.8.9: from the sides, taking turns, off by the nearer side, on a bent way): from the window's edge over the landing board, through the middle of the opening, then to the tile. The same way out. They stay above everything, at full size.
- Zoomed in with that entrance out of view: the bee crosses the window's left or right edge as now, at the entrance's height, kept within the middle 60% of the window. It never flies through the shell.
- The dark bee behind the map appears from behind the rim and vanishes there. The idle queen's place at the edge of the structure lies inside the cavity, never on the shell.

**Honey belongs to the hive.** This replaces "the honey belongs to the window" of V1.8.2; its shapes, colors, order of steps and timing stay.
- **Lip:** hangs from the ceiling between u = -0.7 and 0.7 and follows its curve; it thins to nothing at both ends. Drips hang straight down.
- **Scale:** the lip is always 700 honey units wide, and 1 unit replaces 1 px in every size, distance and speed of V1.8.2. So the lip has one fixed form that pans and zooms with the hive, and a window resize no longer changes its sites.
- **Drops:** about 6 sites, so one lets go about every 6 seconds. "Height" now means from ceiling to floor.
- **Floor:** a still pool below v = 0.9, `#8A4A04` to `#C67A0C`, flat top with one soft highlight line. The splash of a large drop lands on it.
- **Glints and ooze:** as in V1.8.2, only in comb cells inside the cavity.
- **Zoomed in** until the lip is over 120 px thick: lip and drips stand still, no drops. Ceiling out of view: no honey frames at all.
- **Animations setting:** Full, Light and Off work on the honey as in V1.8.2. Shell, branch and pool never move.

**Quiet behind tiles and names**
- Apart from the honey, nothing in the hive is lighter than `#A87830`, and that only in lines of 2 px. No surface is lighter than `#8F6226`.
- No tile, name or number ever lies on the shell, so its detail never sits under text. Behind the tiles there is only the comb as it is now.
- No yellow of a project, no hexagon the size of a tile, no text or logo on the shell. Not clickable: a click on it is a click beside the hive.
- No blur, glow or halo; the shadow is a plain gradient.

**Zoom**
- **Fit:** the shell, both landing boards and the mount fill at most 97% of the window. The round shape leaves the corners free for the buttons, the bee count and the file types. In return the tiles are about a quarter smaller than now in this view; project names keep their size.
- **Furthest out:** 90% of the fit (was 82%), the whole hive with air around it.
- **Mid:** a piece of shell at the side, sharp, with its fibres. **Near:** normally only comb and tiles.
- Seams, light lines and fibres keep 1.5 to 5 px on screen at every zoom; fibres are left out when T is under 24 px.

**Heat map:** the same hive, cold. Use these colors directly.

| Part | Color |
|---|---|
| Outside | `#070414` to `#030208` |
| Branch, mount, boards, frames | `#1E1750`, `#130E36`, `#0A0720` |
| Coils, lit to dark | `#2A2168`, `#1B1448`, `#0E0A2A`; seams `#080418`, light lines `#352B7C` |
| Middle layer | `#150F3C`, `#100B2E` |
| Rim | `#352B7C` to `#1B1448`, edge line `#4A3F9A` |
| Shadow and openings | `#05030F` |
| Pool | `#1B1150` to `#2F2480`; the still drips use the body colors of V1.8.2's thermal honey |

Nothing on the hive is magenta, red, orange or yellow, and it stays darker and greyer than a tile without changes (`#3C3FAE`), so it cannot be read as data.

**Cheap to draw**
- Everything random comes from one fixed seed: the same hive at every start and every zoom.
- Draw shell, branch and entrances once per zoom level and window size into one stored picture; panning only moves it. While zooming or growing, stretch the stored picture and redraw it sharp when the movement ends.
- Never store more than the window plus a quarter on each side. Skip the shell when only the cavity is in view.
- The honey keeps V1.8.2's method (narrow band, small canvases for drops) and may not cost more than it does now.

**Test:** zoomed out, someone who has never seen the app says "a beehive" first, and still finds each project name at once. In grey-scale the tiles are clearly the lightest area. Every tile is inside the rim for a tiny, a large and a long thin structure. A bee can be followed from the window's edge through an opening to its tile, on both sides. In the Heat map nobody points at the hive when asked where the changes are.

## Motion
- Open: cells fill outwards from each project's biggest folder, once, under a second.
- Layers: background, tiles, soft lights, borders of changed files, hovered tile, bees, names. Nothing is drawn over a name.
- Hover: the tile lifts and its honey sloshes, then settles. Its section gets an outline.
- Click a section or a legend row: the map zooms in and other projects dim. Escape or `Whole vault` zooms out.
- Activity (`honey/activity.ts`, `honey/rings.ts`): the border of a changed file runs outwards and fades, again and again, for 20 seconds after the last write. Zoomed out the border of its folder does the same; a delete shows at its folder. In the tree the file's icon does it, or the closed folder it is in.
- Added files are built by the queen (V1.6.2 below), removed ones fade out, moved ones travel (0.9 seconds).
- Ambient (`honey/twinkle.ts`): about one tile in fifty, picked at random, slowly turns pale and fades again (3 to 5 seconds, no halo, never orange). Only while the window is focused and visible. The honey has its own rules: "V1.8.2: living honey" above.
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
