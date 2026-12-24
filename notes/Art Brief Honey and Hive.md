---
title: The Hive - Art Brief: Honey and Hive
tags: [the-hive, art, brief]
updated: 2026-12-23
---

# Art Brief: Honey and Hive

Part of [[The Hive]]. Split from [[Projects/The Hive/notes/Art Brief|Art Brief]] (2026-12-23); the shared look, tokens and palette are there.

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
