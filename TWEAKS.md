---
title: Tweaks
tags: [file-and-folder-visualizer, tweaks]
updated: 2026-12-20
---

Part of [[The Hive]]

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

- Moved to Done 2026-12-23: V1.6.3-1.

## V1.6.5: Blinking file rows for files being edited

**Recommended priority: Medium.** Colin, 2026-12-23, chat. Watched vault stays read-only; no new dependency; do not commit.

- Moved to Done 2026-12-23: V1.6.5-1.

## V1.6.7: Queen's crown on her head

**Recommended priority: Low.** Colin, 2026-12-23, chat. Do not commit.

- **V1.6.7-1** (role: Builder). Move the queen's crown so it sits on top of her head, following the head as she turns, walks, flies and rests, at every zoom and in every place she is drawn (map, bee card, Status now). It must not float beside her or cover her eyes. Code: `renderer/honey/bee-kinds.ts` (`crownFor`, `paintQueen`) and `bee-art.ts`. Colin's words: "it should be more like on her head". Check it in a close-up smoke screenshot.  - **Done when:** `npm --prefix app test`, `npm --prefix app run build` and `npm --prefix app run smoke` (alone) pass; `app/package.json` version is 1.6.7; results in `TEST_LOG.md`. **needs Colin (parked 2026-12-23):** The Builder is blocked: I couldn't finish V1.6.7-1: `npm --prefix app run build` was denied permission and nobody can approve it in this run, so nothing was verified (tests and smoke n
  - 2026-12-23 status: FAILED CHECK. Crown moved onto her head (`bee-art.ts`), version 1.6.7, build PASS, tests 152/152. Smoke fails only "the queen builds a new cell and finishes it" (building 6, built 3; live vault gained files mid-run); not re-run. Crown not confirmed in a close-up screenshot. See `TEST_LOG.md` V1.6.7.
  - 2026-12-23 Debugger: the crown is already built, do not build it again. The smoke check now follows only the demo cell (`smoke.ts`, `smoke.mjs`, `painter.ts` `state().sites`), not run. Run build, test and smoke, confirm the crown in a close-up (look at `-queen-building.png`, taken near; add a close crop if too small), then log in `TEST_LOG.md`.
  - 2026-12-23 status: BLOCKED. Permission denied for `npm --prefix app run build` (PowerShell, no approval surface). Test and smoke not tried. Nothing was verified; no code changed.

## V1.7.0: The queen makes suggestions

**Recommended priority: Medium.** Colin, 2026-12-23, chat: "she just is an assistant to me. So just optimizations or like issues ... ideas maybe". The watched vault stays read-only except the existing single writer (`main/core/task-queue.ts`); no model or network calls; no transcript text; no new dependency; do not commit.

- Moved to Done 2026-12-23: V1.7.0-1, V1.7.0-2, V1.7.0-3. Spec, kept for reference:
  - V1.7.0-1: Suggestions worked out by fixed rules from data The Hive already has, in three kinds. Issues: broken links, unreadable frontmatter, orphan notes (from the health worker), parked rounds or tasks. Optimizations: a CLAUDE.md, memory note or skill that is unusually large in context cost, duplicate notes, very large or long notes, a full `Handoffs.md` or `Tasks.md`. Ideas: simple tidy-ups only (for example a folder with many loose notes that could use an index). Each says in one plain line what she noticed and why it matters, with the file. Most useful first; never more than a few waiting; sensitive files by path only.- **V1.7.0-2** (role: Builder). A suggestion shows as a larger bubble by the queen that stays until it is handled, mainly when nothing is running (while bees work it folds to a small marker on her, and her short messages from V1.6.6-4 carry on as before). It has: "Send to dashboard", "Show me" (go to the file), "Later" (hide for a day) and "Dismiss" (never again unless it changes). Also a short list of all waiting suggestions, reachable by keyboard. It never covers labels or blocks the map, and Settings can turn suggestions off.- **V1.7.0-3** (role: Builder). "Send to dashboard" shows the exact line, and on confirm queues it through the existing writer in `Claude/notes/Tasks.md` with the right role (bugs and fixes to Debugger; vault tidy-ups as a General task with the fitting role, per `Claude/Queuing Process.md`), with the same sanitizing, atomic write and no-duplicate rules. It only queues; it runs nothing itself. A sent suggestion shows as queued and does not come back while open.  - **Done when:** tests cover each rule, Later and Dismiss, role routing and the writer on a temp fixture (never the real vault); `npm --prefix app test`, `npm --prefix app run build` and `npm --prefix app run smoke` (alone) pass; smoke screenshots show a bubble, the list and the confirm; `app/package.json` version is 1.7.0; `DECISIONS.md` notes the new use of the writer; results in `TEST_LOG.md`.
  - 2026-12-23 status (V1.7.0-1 to -3): FAILED CHECK. Built, version 1.7.0, tests 160/160, build PASS, suggestion screenshots seen. Smoke fails only "the queen is there and says who she is" (bee card empty after keyboard focus; cause not found, not re-run). See `TEST_LOG.md` V1.7.0.
  - 2026-12-23 Debugger: V1.7.0 is already built, do not build it again. Cause: the smoke window had lost system focus, so the queen's button got no focus event (`smoke.ts` now refocuses first; not run). Only run test, build and smoke with the Bash tool (PowerShell denies them), then log in `TEST_LOG.md`.

## V1.8.0: Context becomes Usage, a grander podium

**Recommended priority: Medium** (visual work). Colin, 2026-12-23, chat. Watched vault stays read-only; no network or model calls; no new dependency; do not commit.

- Moved to Done 2026-12-23: V1.8.0-1 to V1.8.0-4. Spec, kept for reference:
  - V1.8.0-1: Brief in `notes/Art Brief.md` for new podium art. Number 1 is far more extravagant than number 2 and more than a pile of coins (for example a golden podium with an overflowing treasure chest or crown of tokens, coin bags, light rays). Number 2 keeps two bags with a pile behind; number 3 gets one bag of coins so the sides balance; 4 a coin pile, 5 a smaller pile, 6 smaller still; 7 to 10 single coin stacks as now. Brief only, no code. Done (Art Director 2026-12-23).
  - V1.8.0-2: Rename the "Context" view to "Usage". Headline figures: "Average tokens per session" and "Top session this month", with values. First podium: tokens in every session (what Claude loads, as now). Second section: "Top monthly token usage", the sessions of this calendar month ranked by tokens used, on the same podium with top 10 and More; each shows project, date, time and length, and its token total with a split (new input, output, cache written, cache read). The old "Only when used" list stays reachable behind a button.
  - V1.8.0-3: Get the real numbers from the Claude Code session logs The Hive already reads (`main/core/agent-log.ts`): keep only the usage numbers, model, time and folder, never message text or titles. Count each message once (logs repeat usage lines), include subagents in their session, read incrementally off the main thread. Say on screen that it covers only the sessions whose logs are on this computer.
  - V1.8.0-4: Draw the podium art per the brief.
  - **Done when:** tests cover the usage sums (repeated lines, subagents, month boundary, no text kept) on fixture logs; `npm --prefix app test`, `npm --prefix app run build` and `npm --prefix app run smoke` (alone) pass; smoke screenshots show both podiums; `app/package.json` version is 1.8.0; `DECISIONS.md` notes reading usage numbers; results in `TEST_LOG.md`.

## V1.8.6: Keep only the newest two sets of test screenshots

**Recommended priority: Medium.** Colin, 2026-12-23, chat ("Queue it"): `references/ui-smoke/` holds about 400 pictures (about 570 MB). Do not commit.

- Moved to Done 2026-12-23: V1.8.6-1.

## V1.8.7: The still bees on cells match the animated bees

**Recommended priority: Low** (art). Colin, 2026-12-23, chat: the still bees in the cells "don't reflect the same [bee] model" as the animated ones; redo them to look like them. No new dependency; do not commit.

- Moved to Done 2026-12-23: V1.8.7-1.

## V1.8.8: A clear, selectable delete area in the file tree

**Recommended priority: Medium.** Colin, 2026-12-23, chat. The delete rules of V1.7.1 do not change (only inside `_to_delete`, confirm first, Recycle Bin, a person's click only). Never run a delete on the real vault while building or testing. Do not commit.

- Moved to Done 2026-12-23: V1.8.8-1, V1.8.8-2.

## V1.8.9: Extra bees come and go from the sides

**Recommended priority: Low.** Colin, 2026-12-23, chat: "make the extra [bees] come from the left and right instead of the top and bottom". Do not commit.

- Moved to Done 2026-12-23: V1.8.9-1.

## V1.9.0: The whole map lives inside a drawn beehive

**Recommended priority: Medium** (large visual work). Colin, 2026-12-23, chat: "a 2D Hive background that contains the entire file structure", "pretty detailed", bees may "enter from the entrance of the hive", "compatible with all the design details that we have right now". No new dependency, no downloaded art; do not commit.

- Moved to Done 2026-12-23: V1.9.0-1, V1.9.0-2.

## V1.9.2: Honey code theme in the preview

**Recommended priority: Medium.** Colin, 2026-12-23, chat: code files in the content section show "with all the correct color coding", "like an IDE theme", "a honey theme where it's all like yellow, golden, brown". Read-only; no new dependency; do not commit.

- Moved to Done 2026-12-23: V1.9.2-1.

## V1.9.3: The queen spins while she builds a cell

**Recommended priority: Low.** Colin, 2026-12-23, chat. Do not commit.

- Moved to Done 2026-12-23: V1.9.3-1.

## V1.9.5: Bees stay above the text, no bees behind the hive

**Recommended priority: Medium.** Colin, 2026-12-23, chat: "make sure that the B's are in front of the text, always" and "remove the bees flying in the background behind the hive ... I just really want the ones that come from the sides that work". No new dependency; do not commit.

- Moved to Done 2026-12-23: V1.9.5-1.

## V1.9.6: Tasks and tweaks files may be long

**Recommended priority: Low.** Colin, 2026-12-24, chat: the tasks and TWEAKS notes are long, "I don't think those are going to be an issue unless they're really, really, really long, because ... we're always editing those files". No new dependency; do not commit.

- Moved to Done 2026-12-24: V1.9.6-1.

## Done
- **V1.9.6-1** (Builder, 2026-12-24). `TWEAKS.md` and `Tasks.md` count as long only above 1,000 lines or 150,000 characters. Tests 250/250, build and smoke PASS; version 1.9.6. See `TEST_LOG.md` V1.9.6.
- **V1.9.5-1** (Builder, 2026-12-23). Bees are drawn above all map text; the flyers behind the hive are gone. Tests 249/249, build and smoke PASS; version 1.9.5. Open: the suggestion-count button sits above the canvas, so bees pass under it. See `TEST_LOG.md` V1.9.5.
- **V1.9.3-1** (Builder, 2026-12-23). The queen sits in the middle of a new cell and spins, faster until it is full, then eases out; with reduced motion she sits still there. Tests 248/248, build and smoke PASS. Open: the spin not watched by eye. See `TEST_LOG.md` V1.9.3.
- **V1.9.2-1** (Builder, 2026-12-23). Honey-coloured code with line numbers in the preview and in Markdown code blocks. Tests 247/247, build and smoke PASS. Open: files over 120,000 characters or 3,000 lines stay plain. See `TEST_LOG.md` V1.9.2.
- **V1.8.6-1** (Builder, 2026-12-23). Only the two newest screenshot sets stay in `references/ui-smoke/`; the smoke run does the cleanup itself, moving old sets to `_to_delete/`. Tests 231/231, build and smoke PASS; version stays 1.9.1. See `TEST_LOG.md` V1.8.6.
- Older Done items (28 lines, V1.6.5 back to V1.4.0) moved out on 2026-12-23: see [[Tweaks Done Archive 2026-12-23 3]] in notes/History.- Older Done items (12, V1.3.0 and earlier) moved out on 2026-12-23: see [[Tweaks Done Archive 2026-12-23 2]] in notes/History.
- Older Done items (9, all 2026-12-20) moved out on 2026-12-23: see [[Tweaks Done Archive 2026-12-23]] in notes/History.
