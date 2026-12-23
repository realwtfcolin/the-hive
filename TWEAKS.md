---
title: Tweaks
tags: [file-and-folder-visualizer, tweaks]
updated: 2026-12-20
---

Part of [[The Hive]]

# TWEAKS: File and Folder Visualizer

**CURRENT ROUND: V1.6.4**

Rules: follow [[Token Efficiency Rules]]. Round contents, files and done-criteria live in `PLAN.md` section 10 (single source; do not copy them here). All items: role: Builder. Plan approved by Colin 2026-12-20 (A1-A5 and the idle-CPU split accepted).

## How to work
- Phase 1 (interview) and phase 2 (plan) are driven by `PROJECT_STATE.md`, not this file. Build rounds are added here after Colin approves `PLAN.md`.
- When rounds exist: do ONLY the CURRENT ROUND, in order; touch only what each item names; run the build and the round's real check; record real results in `TEST_LOG.md`; set CURRENT ROUND to the next round (or "none") and STOP. Do not commit.
- The app is read-only on the folders it visualizes. Never edit, move or delete files there.
- One version (from R12): bump only `app/package.json` `version` each round (V0.R.0, e.g. 0.13.0 for R13). `app/src/main/core/versions.ts` reads it from there; never hard-code a second number. The window title, the status.json heartbeat and the dashboard all show it.

## Round plan
| Round | Contents | Notes |
|---|---|---|
| R1 | Scaffold and guards (V0.1.0) | Recommended priority: Medium (setup, many small files) |
| R2 | Sources and scanner (V0.2.0) | Medium |
| R3 | Parser and graph data (V0.3.0) | Medium |
| R4 | Watcher, changes, snapshots (V0.4.0) | Medium |
| R5 | Design system and shell (V0.5.0) | High (visual work; Art Director brief first) |
| R6 | The graph (V0.6.0) and LOOK REVIEW GATE | High (visual). STOP after R6 and wait for Colin's OK on the look (A1) |
| R7 | Preview panel (V0.7.0) | Medium |
| R8 | Sensitive blur (V0.8.0) | Medium |
| R9 | Changes UI, diff, treemap (V0.9.0) | Medium |
| R10 | Search, filters, duplicates (V0.10.0) | Medium |
| R11 | Settings, accessibility, errors (V0.11.0) | Medium |
| R12 | Honeycomb redesign (V0.12.0) | High (visual; replaces Visual polish) |
| R12b | Honeycomb merge (V0.12.1) | High (visual; no lines, Tetris-packed, colour by project) |
| R13 | Network Dashboard tile (V0.13.0) | Medium; ask Colin before anything beyond a small addition |
| R14 | Packaging (V0.14.0) | Medium |
| R15 | Verification and report (V1.0.0) | Medium |

## V0.3.0: Parser and graph data (R3)

**Recommended priority: Medium**

- Moved to Done 2026-12-20: V0.3.0-1.

## V0.4.0: Watcher, changes, snapshots (R4)

**Recommended priority: Medium**

- Moved to Done 2026-12-20: V0.4.0-1.
  - (history) 2026-12-20 status: FAILED CHECK. `npm --prefix app run build` passes; `npm --prefix app test` ran: 59 pass, 3 watcher tests fail (fake-claude create/edit/rename/delete: tree hash unchanged; 500-file burst: no events; retention `prune(3200)` returns [] instead of [h2]) plus 1 sensitive failure (R8, not R4). Needs a Debugger fix of `watcher.ts`/`snapshots.ts`; not retried.
  - 2026-12-21 FIXED (Assistant, debugging): the 3 "failed" R4 watcher tests were 2 wrong tests and 1 real slowness, not missing work. (1) `watcher.test.ts` asserted the tree hash differs after create + edit + rename + delete of one file, which ends exactly where it started (now: differs after the create, equal after the delete). (2) the retention test used a 1500 ms age limit but expected a file only 1200 ms old to be evicted (now 1000 ms; `prune` was right). (3) REAL: a 500-file burst took about 1.6 s to report because every snapshot write also rewrote the whole index file (500 times in a row): `SnapshotStore` now saves the index once per burst (`flush`), reads it once (a parallel-write race is fixed and tested), and the watcher writes snapshots 32 at a time, stats paths 64 at a time and reads files 256 at a time: now about 0.7 s. `npm --prefix app test`: 62 pass, 1 fail (the R8 sensitive-secrets test, not R4). Re-run this round to verify and move it to Done.

## V0.5.0: Design system and shell (R5)

**Recommended priority: High** (visual work; Art Director brief first)

- Moved to Done 2026-12-20: V0.5.0-1.

## V0.8.0: Sensitive blur (R8)

**Recommended priority: Medium**

- Moved to Done 2026-12-21: V0.8.0-1.

## V0.9.0: Changes UI, diff, treemap (R9)

**Recommended priority: Medium**

- Moved to Done 2026-12-20: V0.9.0-1.

## V0.10.0: Search, filters, duplicates (R10)

**Recommended priority: Medium**

- Moved to Done 2026-12-20: V0.10.0-1.

## V1.0.3: Settings, accessibility, errors (R11)
- Re-queued 2026-12-22: was V0.12.2, renamed to V1.0.3 on re-queue because later rounds had passed it.
- Re-queued 2026-12-21: was V0.11.0, renamed to V1.0.3 on re-queue because later rounds had passed it.

**Recommended priority: Medium**

- Moved to Done 2026-12-22: V1.0.3-1.

## V0.12.0: Honeycomb redesign (R12)

**Recommended priority: High** (visual; Colin's R6 look review is done, so this replaces "Visual polish")

- R12 spec, kept for reference (this replaces PLAN.md section 10 R12). The item itself is finished: see Done (2026-12-20).
  - **Honeycomb map (main view):** every folder is one honeycomb (a cluster of hexagons) and every file is one hexagon, all on one uniform hex grid. A comb grows as files are added; separate folders are separate combs placed on the same grid and linked to each other.
  - **Links between combs:** combs join by BOTH folder nesting (child folder comb attached to its parent) AND notes linked with `[[wikilinks]]` (a line between the two hexagons or combs). The two kinds look different (nesting = solid, wikilink = thin accent line).
  - **Depth shading:** a file's hexagon gets lighter the deeper it sits in the folder tree (one lightness step per level, capped so text stays readable; keep the contrast check passing).
  - **Click:** clicking a hexagon zooms the map in on its comb AND opens that note's text in the side panel (the existing Preview panel, sanitized, read-only). Clicking empty space or Escape zooms back out.
  - **Show everything:** every file and folder in the vault (Colin's Dome) is on the map, not only about 6 memory files. Like Obsidian's graph, but clearer (no overlapping labels; labels only at readable zoom). Large vaults stay smooth (draw only what is on screen).
  - **Left side:** a fixed file tree of the whole Colin's Dome vault. It never changes as you click around the map (clicking a hexagon may highlight its row but never collapses, reorders or filters the tree).
  - **Top bar:** remove the top bar of memory-type tabs completely (and any code and settings only it used).
  - **One version:** make `app/package.json` and `app/src/main/core/versions.ts` share one version: `versions.ts` reads it from `package.json` (no second hard-coded number). Set it to 0.12.0 now. Every later round bumps `package.json` only (V0.R.0), and the title, the status.json heartbeat and the dashboard all show that number. Add this rule to the Builder steps in this file's "How to work".
  - **Done when:** (1) a test scans the Colin's Dome vault and asserts every file and folder has a hexagon or comb on the map (counts equal); (2) a test asserts a deeper file is lighter than a shallower one; (3) a test or ui-smoke step clicks a hexagon and asserts the map zoomed AND the side panel shows that note's text; (4) the left tree is identical before and after clicks and zooms (same rows, same order); (5) no top bar of memory-type tabs exists in the DOM; (6) `package.json` version equals `APP_VERSION` (test) and the window title shows it; (7) `npm --prefix app run build`, `npm --prefix app test` and `npm --prefix app run smoke` pass, and the ui-smoke saves a screenshot of the honeycomb map (whole vault, one zoomed-in comb with the side panel open) to `references/ui-smoke/R12-honeycomb.png`; (8) results are in `TEST_LOG.md`.

## V0.12.1: Honeycomb merge (R12b)

**Recommended priority: High** (visual; Colin's feedback on the R12 build, 2026-12-21)

- R12b spec, kept for reference. The item itself is finished: see Done (2026-12-20).
- V0.12.1-1 (role: Builder). Do round R12b (Honeycomb merge) as written below (it follows PLAN.md section 10 R12b); run the build, the tests and the ui-smoke, record real results in `TEST_LOG.md`, and do not start the next round. Read-only on the vault, always. If a step cannot be finished, stop, say so in one plain line and do not retry (the script sends it to the Debugger once and moves on). Create no new file unless this item names it.
  - **One merged honeycomb, no lines:** remove ALL connector lines (folder-nesting lines and wikilink lines). Relationships are shown only by hexagons touching.
  - **Tetris packing:** each folder's group of hexagons is a piece that fits wherever its shape fits on the one uniform hex grid, in any orientation (rotation allowed), so all combs merge into ONE continuous honeycomb with no gaps and no floating combs. Placement is deterministic (same vault, same layout) and stays stable when a file is added (a comb grows; others move as little as possible). A folder and its sub-folders sit next to each other where the shapes allow; notes that link each other with `[[wikilinks]]` are placed close when there is a choice.
  - **Dividers:** a clear divider (a thicker border) between sections inside the one honeycomb, so each folder's section is easy to tell apart. The border sits on the hex edges where two different folders meet; edges inside one folder stay thin.
  - **Select a section:** hovering a section highlights the whole section (all its hexagons, dimming the rest a little); clicking selects it (stays highlighted) AND keeps the R12 behaviour: the click zooms to that comb and opens the note in the side panel. Escape or clicking empty space clears the selection and zooms out. A section label appears at readable zoom.
  - **Colour by project:** each project is one colour family: The Hive, Network Dashboard, Clip N Farm, MC Modding, Central Information Network, Claude (agents, skills, automation) and a neutral for everything else (use the project folders that exist in the vault; no hard-coded list beyond a colour table with a fallback). Inside a colour the lighter-the-deeper depth shading stays. A legend (colour, project name, file count; click a legend entry to highlight that project) sits in a corner and never covers the map.
  - **Unchanged:** every file and folder is still shown; the left file tree stays fixed; no top bar; read-only on the vault; one version in `package.json` (bump to 0.12.1; `versions.ts` reads it).
  - **Done when:** (1) a test asserts the layout has no connector lines (the map code draws no line elements; relationships come from adjacency only); (2) a test asserts the layout is ONE connected region: every comb touches at least one other comb and there are no gaps inside the region (flood fill over the occupied cells); (3) a test asserts every file and folder still has a hexagon (counts equal, as in R12); (4) a test asserts a thicker divider exists exactly on edges between different folders and not between hexagons of the same folder; (5) a test asserts same-vault layouts are identical run to run, and that adding one file moves at most a small, bounded number of other hexagons; (6) a ui-smoke step hovers and clicks a section and asserts the whole section is highlighted, the map zoomed AND the side panel shows the note text; (7) a test asserts each project gets its own colour, the depth shading is still lighter-when-deeper inside it, and the legend lists every project present; (8) `npm --prefix app run build`, `npm --prefix app test` and `npm --prefix app run smoke` pass, and the ui-smoke saves a screenshot of the merged honeycomb with the legend (whole vault, plus one section selected with the side panel open) to `references/ui-smoke/R12b-honeycomb.png`; (9) results are in `TEST_LOG.md`.

## V1.0.2: Biggest folder in the middle of each project

**Recommended priority: High** (visual layout change Colin asked for)

- Moved to Done 2026-12-22: V1.0.2-1. Spec, kept for reference: in each project section of the honeycomb map, put the biggest folder's hexagon in the middle and grow outward along the folder tree. Read-only on the vault, always. Follow Token Efficiency Rules; touch only `app/src/renderer/panes/honeycomb-layout.ts` (mainly `placeSections`), its test, `app/package.json` version and `TEST_LOG.md`. Do not start another round.
  - **Colin's words (2026-12-22):** "the biggest folder is the middle of the project section" and "the next biggest folders should be directly connected to the center biggest folder ... as it branches out, the hexagons get smaller and smaller" while "it still follows the file structure".
  - **Center (Colin chose this):** the folder with the most items of its own (the largest hexagon), not the project's top folder. Ties: the shallower folder, then path order. Applies to every colour group.
  - **Order:** starting at the center, walk the folder tree as neighbors (a folder's parent and its subfolders). Among the folders next to what is already placed, place the biggest first. Each one must share a border with that tree neighbor. So the center's biggest parent or subfolders sit against it, and size falls off outward as far as the tree allows.
  - **Structure wins over size:** a big folder that is deeper in the tree stays next to its own parent or subfolder, never jumps to the center. If a neighbor has no free spot touching it, use the closest free spot.
  - **Unchanged:** hexagon size and shape per folder, project colours, project-to-project packing, dividers, linked notes side by side. A group that is not one connected tree (loose folders) applies the rule to each connected piece. If a different folder becomes biggest, that project may re-arrange; that is expected (update any old test that says otherwise for this case only).
  - **Done when:** (1) a test asserts each project's biggest folder is the first placed and sits inside its section, not on an edge of the group, on a fixture with enough folders to surround it; (2) a test asserts every folder shares an edge with its tree neighbor toward the center on that fixture, including a case where the biggest folder is a subfolder and a case where a big folder is two levels down; (3) `npm --prefix app run build`, `npm --prefix app test` and `npm --prefix app run smoke` pass; (4) set `app/package.json` version to 1.0.2; (5) results are in `TEST_LOG.md`.

## V1.6.1: Farthest zoom shows only the projects

**Recommended priority: Medium.** Colin, 2026-12-22, chat. Watched vault stays read-only; do not commit.

- Moved to Done 2026-12-22: V1.6.1-1.

## V1.6.2: Queen and bees redrawn, real worker bee names, queen builds new cells

**Recommended priority: Medium** (visual work). Colin, 2026-12-22 and 23, chat: "I do not like how the models look at all" (queen and visiting bees); "I do like the agent bees, the session bees". Watched vault stays read-only; no new dependency; do not commit.

- Moved to Done 2026-12-23: V1.6.2-1, V1.6.2-2, V1.6.2-3.

## V1.6.3: Button to jump to the Network Dashboard

**Recommended priority: Medium.** Colin, 2026-12-22 and 23, chat. Watched vault stays read-only; no new dependency; do not commit. Change only The Hive: the dashboard already focuses its open window on a second launch (`Network Dashboard/main.js`, `second-instance`).

- **V1.6.3-1** (role: Builder). In the top bar, right of the version number, a small clickable Network Dashboard icon (the dashboard's own, copied from `Projects/Network Dashboard/assets/icon.svg`), with a tooltip and keyboard focus. A click opens the dashboard the same way its desktop shortcut does, or brings its window to the front if it is already open (also when The Hive is full screen), with no console window and never a second copy. The dashboard path is found relative to the vault, not typed by the page; if it cannot start, say so in a short message. Colin's words: "it'll reopen the dashboard, or go to that window if it's already open. So it's like I'm able to click in between each of them, even in full screen." Check the way back too: the dashboard's Hive icon brings the running, full-screen Hive to the front. **needs Colin (parked 2026-12-23):** Review check failed for V1.6.3: NEEDS-FIX: LOOP: CONTINUE (V1.6.4 is the next Pending round; V1.6.3-1 is left for the script to park, and I changed no files)
  - **Done when:** tests cover the launch command (fixed path and arguments, no shell); `npm --prefix app test`, `npm --prefix app run build` and `npm --prefix app run smoke` (alone, without starting the real dashboard) pass; a smoke screenshot shows the icon; `app/package.json` version is 1.6.3; results in `TEST_LOG.md`, saying whether switching was tried with both real windows.
  - 2026-12-23 status: FAILED CHECK. Button built, version 1.6.3, build PASS. Tests 141 pass, 1 fail (500-file watcher timing); smoke fails only "snap to action". Both are in code this item did not touch; not re-run. Switching not tried with real windows. See `TEST_LOG.md` V1.6.3.

## V1.6.4: Bees walk on their cell, clearer worked-on cell, queen orbits

**Recommended priority: Medium** (visual work). Colin, 2026-12-23, chat. Watched vault stays read-only; no new dependency; respect reduce motion (bees and queen stay still); do not commit.

- **V1.6.4-1** (role: Builder). Zoomed in, a bee at its file no longer just sits: it walks around the cell (legs moving, facing the way it walks, small pauses), both while reading and writing, without covering the file name. Writing looks busier than reading. Catching a bee for its card still works. Code: `renderer/honey/swarm.ts`, `bee-art.ts`.
- **V1.6.4-2** (role: Builder). Make it obvious which cell is being worked on, at every zoom where names show. Today the running borders come only from file changes (`activity.ts`, `rings.ts`), so a file a bee is only reading has no mark, and seated bees sit at the rim beside neighbouring cells. Give every cell a bee is at its own clear highlight for as long as the bee is there, with two clearly different animations, one for a cell being viewed (for example a calm light sweeping across it) and one for a cell being edited (for example honey filling it with a stronger pulse), told apart by movement and shape, not only colour. Colin's idea: "one animation of the cell being viewed versus one cell being edited". Also check that a write by a watched bee does show its running border (if it does not, find the cause and fix it). Colin's words: "it's not really showing that well if something's being worked on, like which one is being worked on."
- **V1.6.4-3** (role: Builder). The queen does not sit still: she flies a slow orbit around the area she is watching, and around the hive when nothing is working, clear of the labels, and still goes to build new cells.
- **V1.6.4-4** (role: Builder). With Snap to action on, when the queen starts building a new cell the camera zooms in on her for as long as she builds, then returns to fitting whatever else is being worked on (or, if nothing is, to where the view was before). A burst of new files gets one close-up of the area, not one per file; never stays longer than about 8 seconds; zooming or dragging by hand takes over as now; off means the camera never moves by itself. Reduce motion: jump, no animation. Colin's words: "temporarily zoom into the queen bee ... Once she's finished and it's done, then you can zoom back out". Add a test for the zoom in, the return and the burst.
- **V1.6.4-5** (role: Builder). Subtle ambient bee sounds as an indicator of what is happening, three clearly different ones: the queen building a cell, a bee viewing a file, a bee editing a file. Quiet and soft, made in the existing sound code (`copy of the dashboard's sound engine`, no downloaded files); a sound starts with the action and stays low while it lasts or repeats sparingly; many bees never stack into noise (at most one of each kind at a time, throttled); silent when the window is hidden; follows the existing mute and volume, plus its own "Bee sounds" volume in Settings. This replaces the V1.5.1 rule that bees are silent. Colin's words: "maybe you can add a sound for all those. So it's a good indicator." Add a test for which action triggers which sound and the throttle.
  - **Done when:** tests cover that a seated bee's position changes over time and stays on its cell, that a read-only file is highlighted while a bee is there, and that the queen's position circles her area; `npm --prefix app test`, `npm --prefix app run build` and `npm --prefix app run smoke` (alone) pass; smoke screenshots show a walking bee and the highlighted cell; `app/package.json` version is 1.6.4; results in `TEST_LOG.md`.

## Done
- **V1.6.2-1** (Art Director, 2026-12-23). Bee section of `notes/Art Brief.md` rewritten: queen and visiting bee from the worker model, and the queen building a new cell.
- **V1.6.2-2, V1.6.2-3** (Builder, 2026-12-23). Queen and visitor drawn from the worker, bees named Forager, Guard or House bee, the queen builds the cell of a new file (`honey/build.ts`, `honey/build-art.ts`). Tests 138/138, build and smoke PASS. See `TEST_LOG.md` V1.6.2.
- **V1.6.1-1** (Builder, 2026-12-22). Farthest zoom (and fit) shows only the root projects: one border and a name each; folder names, file names and folder borders fade in between 1.05x and 1.5x of the fitted view (`honey/far.ts`). Short change rings on a folder still show when a file in it changes. Tests 133/133, build and smoke PASS. See `TEST_LOG.md` V1.6.1.
- **V1.6.0-2, V1.6.0-3, V1.6.0-4** (Builder, 2026-12-22, Opus). R1 Status now panel, worker, drone and queen bees, Snap to action. Tests 130/130, build and smoke PASS. See `TEST_LOG.md` V1.6.0.
- **V1.5.4-1** (Builder, 2026-12-22, Opus). Restart to update button. Tests 122/122, build and smoke PASS. See `TEST_LOG.md` V1.5.4.
- **V1.5.3-1** (Builder, 2026-12-22, Opus). Custom window frame, thermal heat map, file-type legend bottom right of the map, Select all in Problems. Tests 117/117, build and smoke PASS. See `TEST_LOG.md` V1.5.3.
- **V1.5.2-1** (Builder, 2026-12-22, Opus). Context view is a token podium (top 3 with coin art, 4 to 10 as panels, More pop-up), and scrolled cards no longer show under the view switch. Tests 116/116, build and smoke PASS. See `TEST_LOG.md` V1.5.2.
- **V1.5.1-1** (Builder, 2026-12-22, Opus). Dashboard sounds, Refresh and Full screen buttons, opens full screen. Tests 115/115, build and smoke PASS. See `TEST_LOG.md` V1.5.1.
- **V1.5.0-1** (Builder, 2026-12-22, Opus). R1 Read-only MCP server for Claude, Context cost view, bee detail cards, Problems view that queues a Debugger task (the app's only vault write). Tests 111/111, build and smoke PASS. See `TEST_LOG.md` V1.5.0.
- **V1.4.0-1** (Builder, 2026-12-22, Opus). R1 Zoom limits with fit and zoom buttons, Heat map view replaces the treemap, expanding rings on changed tiles and tree icons instead of glow. Tests 92/92, build and smoke PASS. See `TEST_LOG.md` V1.4.0.
- **V1.3.0-1** (Builder, 2026-12-22, Opus). R1 Working bees: one per working Claude agent (from session transcripts, read-only), flying to its file; darker background bees; count bottom left. Tests 88/88, build and smoke PASS. See `TEST_LOG.md` V1.3.0.
- **V1.2.1-1** (Builder, 2026-12-22, Opus). R2 File-type tile designs with a key, random twinkle instead of the shimmer wave, mixed shades per project. Tests 81/81, build and smoke PASS. See `TEST_LOG.md` V1.2.1.
- **V1.2.0-1** (Builder, 2026-12-22, Opus). R1 Colin's look feedback: dripping-honey background and tile details, labels above the hovered tile, activity glow, live moving map, no spare hexes, connected projects; fixed a snapshot bug. Tests 79/79, build and smoke PASS. See `TEST_LOG.md` V1.2.0.
- **V1.1.0-1** (Builder, 2026-12-22, Opus). R1 Honey cells: dashboard-style UI, golden comb background, five yellow project colours, honey-cell file tiles and mini-comb folders, Changed strip removed (no new changed indicator yet; Colin decides later). Tests 77/77, build and smoke PASS. Brief: `notes/Art Brief.md`; see `TEST_LOG.md` V1.1.0.
- **V1.0.5-1** (Builder, 2026-12-22). Memory health for the dashboard tile: orphans, possible duplicates, warnings (broken links and unreadable frontmatter), counted off the main thread. See `TEST_LOG.md` V1.0.5.
- **V1.0.4-1** (Builder, 2026-12-22). Tree and map reload on folder changes (deleted folders included); tests 74/74, build and smoke PASS. See `TEST_LOG.md` V1.0.4.
- **V1.0.4-2** (Builder, 2026-12-22). R13 Network Dashboard tile built; checks and UI build PASS. Open: tile screenshot, launch click, memory health not measured. See `TEST_LOG.md` V1.0.4.
- **V1.0.3-1** (Builder, 2026-12-22). R11 Settings, accessibility, errors finished (`axe-core` installed by Colin): build PASS; tests 73/73; smoke OK 16/16 with no serious axe violations, keyboard reaching every pane and working Settings; failure-injection tests added; a missing watched folder now shows a message. Not covered: second-launch lock. See `TEST_LOG.md`.
- **V1.0.2-1** (Builder, 2026-12-22). Biggest folder in the middle: each project grows from its biggest folder (own items) along the folder tree, biggest first (`growOrder`, `growPiece`, `placeSections` in `honeycomb-layout.ts`), then the finished projects are packed together. Version 1.0.2. Build PASS, tests 68/68, smoke OK 12/12. Limits on the real vault: a middle folder with only one tree neighbour (Claude's `Automation`, partly Network Dashboard's `core`) still has an open side, and folders with more sub-folders than fit around them (such as `src/ui`, 16) put the rest in the closest free spot. See `TEST_LOG.md` V1.0.2.
- **V0.8.0-1** (Builder, 2026-12-21). R8 Sensitive blur verified: `npm --prefix app run build` PASS (CONTRAST OK 36 pairs); `npm --prefix app test` 10 files, 65 pass, 0 fail (secrets fixture now detected). Graph/search/diff/snapshot surfaces must use `<Redact>` when built. See `TEST_LOG.md` R8.
- **V0.6.0-1** (Builder, 2026-12-21). R6 graph closed as superseded: Colin's look review is done and R12/R12b replaced the graph with the honeycomb map (`HoneycombMap.tsx`). No PixiJS/d3-force install or build needed.
- **V1.0.1-1** (Colin, 2026-12-21). R16 verify of the organic honeycomb and the secrets-detector fix closed: Colin ran build, tests and smoke himself and asked to skip the round (the Debugger's own run had the code edits passing 65/65 tests; only smoke hit a Windows file lock). Not re-run.
- Older Done items (9, all 2026-12-20) moved out on 2026-12-23: see [[Tweaks Done Archive 2026-12-23]] in notes/History.
