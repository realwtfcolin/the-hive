---
title: Tweaks
tags: [file-and-folder-visualizer, tweaks]
updated: 2026-12-20
---

Part of [[File and Folder Visualizer]]

# TWEAKS: File and Folder Visualizer

**CURRENT ROUND: none**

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
| R16 | Verify the organic honeycomb and the secrets fix (V1.0.1) | Medium |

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

## V0.9.0: Changes UI, diff, treemap (R9)

**Recommended priority: Medium**

- Moved to Done 2026-12-20: V0.9.0-1.

## V0.10.0: Search, filters, duplicates (R10)

**Recommended priority: Medium**

- Moved to Done 2026-12-20: V0.10.0-1.

## V0.12.0: Honeycomb redesign (R12)

**Recommended priority: High** (visual; Colin's R6 look review is done, so this replaces "Visual polish")

- R12 spec, kept for reference (this replaces PLAN.md section 10 R12). The item itself is finished: see Done (2026-12-20).
  - **Honeycomb map (main view):** every folder is one honeycomb (a cluster of hexagons) and every file is one hexagon, all on one uniform hex grid. A comb grows as files are added; separate folders are separate combs placed on the same grid and linked to each other.
  - **Links between combs:** combs join by BOTH folder nesting (child folder comb attached to its parent) AND notes linked with [[wikilinks]] (a line between the two hexagons or combs). The two kinds look different (nesting = solid, wikilink = thin accent line).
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
  - **Tetris packing:** each folder's group of hexagons is a piece that fits wherever its shape fits on the one uniform hex grid, in any orientation (rotation allowed), so all combs merge into ONE continuous honeycomb with no gaps and no floating combs. Placement is deterministic (same vault, same layout) and stays stable when a file is added (a comb grows; others move as little as possible). A folder and its sub-folders sit next to each other where the shapes allow; notes that link each other with [[wikilinks]] are placed close when there is a choice.
  - **Dividers:** a clear divider (a thicker border) between sections inside the one honeycomb, so each folder's section is easy to tell apart. The border sits on the hex edges where two different folders meet; edges inside one folder stay thin.
  - **Select a section:** hovering a section highlights the whole section (all its hexagons, dimming the rest a little); clicking selects it (stays highlighted) AND keeps the R12 behaviour: the click zooms to that comb and opens the note in the side panel. Escape or clicking empty space clears the selection and zooms out. A section label appears at readable zoom.
  - **Colour by project:** each project is one colour family: The Hive, Network Dashboard, Clip N Farm, MC Modding, Central Information Network, Claude (agents, skills, automation) and a neutral for everything else (use the project folders that exist in the vault; no hard-coded list beyond a colour table with a fallback). Inside a colour the lighter-the-deeper depth shading stays. A legend (colour, project name, file count; click a legend entry to highlight that project) sits in a corner and never covers the map.
  - **Unchanged:** every file and folder is still shown; the left file tree stays fixed; no top bar; read-only on the vault; one version in `package.json` (bump to 0.12.1; `versions.ts` reads it).
  - **Done when:** (1) a test asserts the layout has no connector lines (the map code draws no line elements; relationships come from adjacency only); (2) a test asserts the layout is ONE connected region: every comb touches at least one other comb and there are no gaps inside the region (flood fill over the occupied cells); (3) a test asserts every file and folder still has a hexagon (counts equal, as in R12); (4) a test asserts a thicker divider exists exactly on edges between different folders and not between hexagons of the same folder; (5) a test asserts same-vault layouts are identical run to run, and that adding one file moves at most a small, bounded number of other hexagons; (6) a ui-smoke step hovers and clicks a section and asserts the whole section is highlighted, the map zoomed AND the side panel shows the note text; (7) a test asserts each project gets its own colour, the depth shading is still lighter-when-deeper inside it, and the legend lists every project present; (8) `npm --prefix app run build`, `npm --prefix app test` and `npm --prefix app run smoke` pass, and the ui-smoke saves a screenshot of the merged honeycomb with the legend (whole vault, plus one section selected with the side panel open) to `references/ui-smoke/R12b-honeycomb.png`; (9) results are in `TEST_LOG.md`.

## V1.0.1: Verify the organic honeycomb and the secrets fix (R16)

**Recommended priority: Medium** (Colin, 2026-12-21: two edits were made by hand without a shell, so nothing has run on them yet)

- **V1.0.1-1** (role: Builder). Verify, and fix only what these two edits broke: (a) `app/src/renderer/panes/honeycomb-layout.ts` was rewritten so the map is organic, not a rectangle: each folder is a round blob that grows off its parent's blob (`placeSections`, `growBlob`, `walkBlob`, `fillPockets`), and `width`, `pathCell`, `gridWidth`, `BAND` were removed; `tests/unit/honeycomb.test.ts` got a new "organic" test; (b) `app/src/renderer/panes/sensitive.ts` got a lookahead in the URL-password rule. Command forms (package.json is only in `app/`, `cd` is forbidden): use exactly `npm --prefix app run build`, `npm --prefix app test`, `npm --prefix app run smoke`; never plain `npm run build` or `npm test`. Done when: build PASS; tests 0 failures (honeycomb tests and the secrets test included); smoke OK with hover, click, select and Escape; and one screenshot `references/ui-smoke/R16-honeycomb-whole.png` of the whole map showing a branching, honeycomb-like shape. Fix a failure with a targeted edit to those two files or the new test only; do not touch other rounds' code, do not start another round, do not commit. Record real results in `TEST_LOG.md`. If a step cannot be finished, stop, say so in one plain line and do not retry. **needs Colin (parked 2026-12-21):** Review check failed for V1.0.1: NEEDS-FIX: V1.0.1-1 is still open in TWEAKS.md and not in Done. The smoke check failed (EPERM rename in the temp snapshots folder, Electron cache "Access is den
  - 2026-12-21 status: PARTIAL. Build PASS; tests 65/65 PASS after fixing a sealed-pocket seed bug in `honeycomb-layout.ts`; smoke FAILED (EPERM rename in temp snapshots + Electron cache access denied), no screenshot. Not retried; see `TEST_LOG.md` R16.

## Done
- **V0.5.0-1** (Builder, 2026-12-20). R5 Design system and shell re-verified at 0.14.0: `npm --prefix app run build` PASS (`CONTRAST OK: 36 pairs`, lowest 4.97:1); `npm --prefix app run smoke` SMOKE OK 12/12 (real vault tree 1,992 files, scan 45 ms, virtualized to 38 DOM rows, tree unchanged after click/Escape, screenshot saved). Not met: a measured 5,000-file jank check (vault has 1,992 files). See `TEST_LOG.md` R5.
- **V0.4.0-1** (Builder, 2026-12-20). R4 Watcher, changes, snapshots re-verified: `npm --prefix app run build` PASS (CONTRAST OK 36 pairs); `npm --prefix app test` 63 pass, 1 fail (R8 sensitive-secrets test: `S3cr3tDbPassw0rd` not detected; not R4). All watcher/snapshot tests pass.
- **V0.10.0-1** (Builder, 2026-12-20). R10 Search, filters, duplicates: `npm --prefix app run build` PASS; `npm --prefix app test` 59 pass, `search.test.ts` passes; 4 older failures (3 watcher, 1 sensitive) not R10. Palette UI e2e and graph-side highlighting (needs R6) not run. See `TEST_LOG.md` R10.
- **V0.9.0-1** (Builder, 2026-12-20). R9 Changes UI, diff, treemap: `npm --prefix app run build` PASS (CONTRAST OK 36 pairs); `npm --prefix app test` 59 pass, 4 older failures (3 watcher, 1 sensitive; not R9), treemap tests pass. Live fake-claude check and screenshots not done. See `TEST_LOG.md` R9.
- **V0.3.0-1** (Builder, 2026-12-20). R3 Parser and graph data: `parser.ts`, `links.ts`, `graph-builder.ts`, `parser.test.ts`. `npm --prefix app test`: parser tests PASS; 4 older failures (1 sensitive, 3 watcher) unchanged, not R3. Real-memory-folder spot-check not run. See `TEST_LOG.md` R3.
- **V0.1.0-1** (Builder, 2026-12-20). R1 verified: `npm --prefix app test` ran (54 pass; 4 older failures in sensitive/watcher, not R1), `npm --prefix app run smoke` SMOKE OK (12/12), and the guard test's planted-`writeFile` detector self-test passes (`guard.test.ts`).
- **V0.12.1-1** (Builder, 2026-12-20). R12b Honeycomb merge: one merged honeycomb, no connector lines. Every folder is a section laid along one snake path through banded columns (`honeycomb-layout.ts`), so pieces are compact, touch each other and leave no gaps; sub-folders follow their parent, wikilinked notes sit side by side; each section keeps a few faint spare cells so a new file moves no other folder. Thick dividers on edges between folders; hover lights a section, click selects + zooms + opens the note, Escape clears; per-project colour families (table + fallback) with depth shading; legend top-left (click to highlight a project), map fitted clear of it. Version 0.12.1. Build PASS, all 7 honeycomb tests PASS (4 older sensitive/watcher failures unchanged), smoke OK 12/12; screenshots `references/ui-smoke/R12b-honeycomb.png` and `R12b-honeycomb-whole.png`. See `TEST_LOG.md` R12b.
- **V0.12.0-1** (Builder, 2026-12-20). R12 Honeycomb redesign: whole-vault honeycomb map (`honeycomb-layout.ts`, `HoneycombMap.tsx`, canvas, draws only what is on screen, labels only when readable), nesting = solid amber lines, wikilinks = thin cyan lines (`map:links` IPC), depth shading with contrast-checked tokens, click zooms the comb + opens the note in Preview, Escape/empty space zooms out, fixed left tree, project tab bar removed, one version from `package.json` (0.12.0) shown in the window title. Build and smoke PASS (all 9 R12 smoke checks); new honeycomb and version tests pass. `npm test` still has 4 older failures not touched here (1 sensitive, 3 watcher); see `TEST_LOG.md` R12. Screenshots in `references/ui-smoke/`.
- **V0.7.0-1** (Builder, 2026-12-20). R7 Preview panel built; build, smoke and the new preview unit tests (sanitizer, open/reveal on a fake file) pass. Not done: UI e2e per control and screenshots (no e2e runner). Four older tests fail (not R7): appdata version string, 3 watcher tests; see `TEST_LOG.md`.
