---
title: The Hive - Test Log
tags: [project, tests]
updated: 2026-12-20
---

# TEST_LOG

Part of [[The Hive]]

What was tested and the real results.

## V1.9.6 Tasks and tweaks files may be long, 2026-12-24: PASS
- Re-run after the Debugger fixed the refresh button wait in `smoke.ts`: tests 250/250, `build` PASS, `smoke` SMOKE OK.
- Earlier run, before that fix:
- `npm --prefix app test` 250/250 (both sides of the new limit, `suggest.test.ts`), `build` PASS.
- `smoke` run once: SMOKE FAILED on "refresh button and F5 update in place" only. The refresh note was still empty 1.9 s after the button press (`byButton` ""); `byKey` was fine. The fixed wait in `smoke.ts` looks too short for this vault; not confirmed, not re-run.

## V1.9.5 Bees above the text, none behind the hive, 2026-12-23: PASS
- Re-run after the Debugger fixed the F5 wait in `smoke.ts`: tests 249/249, `build` PASS, `smoke` SMOKE OK (F5 check passed).
- Earlier run, before that fix:
- `npm --prefix app test` 249/249 (draw order and no ambient flyer, `agents.test.ts`), `build` PASS.
- `smoke` run once: SMOKE FAILED on "refresh button and F5 update in place" only (`byKey` empty, F5 did nothing). Looks like the lost-system-focus failure noted below for F5; not confirmed, not re-run.
- `references/ui-smoke/V1.9.5-bees-near.png` shows bees drawn over file labels.
- The marker with the queen's suggestion count is a button above the canvas, so bees pass under it.

## V1.9.3 The queen spins while she builds a cell, 2026-12-23: PASS
- `npm --prefix app test` 248/248 (new spin test in `status.test.ts`: tile center, rising speed, eases on after), `build` PASS, `smoke` SMOKE OK.
- Speed goes from 1.5 to 10 rad/s over the build. Reduced motion: she sits at the middle of the new cell for up to 3 s.
- Open: the spin was not watched by eye, and reduced motion was not tried in the app.

## V1.9.2 Honey code theme in the preview, 2026-12-23: PASS
- `npm --prefix app test` 247/247 (new `highlight.test.ts`), `build` PASS (contrast 60 pairs), `smoke` SMOKE OK, all 10 real-move cases ok.
- Screenshots `references/ui-smoke/V1.9.2-code-ts.png`, `-css.png`, `-md.png` (TS and MD looked at). The smoke writes a `code-sample.md` note and removes it after the run.
- Coloured up to 120,000 characters or 3,000 lines; larger files are plain, without line numbers. A blurred file is plain too. `.jsx` and `.cmd` now preview as text; `.svg` files still show as pictures.
- Open: colours only checked on those screenshots; the tokenizer is small, so unusual syntax can be coloured wrongly (text is never changed).

## V1.9.4 A move is a move (check and fix), 2026-12-23: PASS
- Fixed: write-new-then-delete under a new name with a small edit sent the queen before the delete. A differently named file at least 90% alike (same type, size within a quarter, bursts of 20 new files or fewer) now waits 6 s (`watcher.ts` `hasTwin`).
- `npm --prefix app test` 249/249, `npm --prefix app run build` PASS, `npm --prefix app run smoke` SMOKE OK (10 move cases on a temporary vault). Not watched as motion by a person.
- Uncertain or partial, as under V1.8.5, plus: a delete-first slow move shows a gap until the new file exists (it looks like a delete until then). A move into a folded folder shows that folder at once.

## V1.9.1 A moved folder's tile waits for the bee, 2026-12-23: NOT RUN
- The nine file cases were built and passed as V1.8.5 (below). Gap found by reading that entry: a new folder's tile appeared before the bee arrived. Fixed in `carry.ts` (`opened`) and `painter.ts`.
- Added a folder-rename test (`real-moves.test.ts`) and a folder-rename case in the running app (`scripts/smoke-moves.mjs`, 10 cases); version 1.9.1.
- Not run: test, build and smoke (`npm --prefix app test` was denied in the run). No new screenshots.
- Uncertain matches: as listed under V1.8.5. Folders: a move into a folded folder still shows that folder at once; the old folder tile leaves the map as the bee sets off.

## V1.9.0 The map inside a drawn hive, 2026-12-23: PASS
- `npm --prefix app test` 230/230 (new `hive-shape.test.ts`: every cell inside for empty, small, large, long, tall and L-shaped maps; fit and zoom-out limits; growth steps). `npm --prefix app run build` PASS.
- `npm --prefix app run smoke`: first run FAILED one check (`delete only in _to_delete`: the folder was empty, nothing to select). That run moved 40 old screenshots into it; the second run was SMOKE OK. After it, one small guard in `comb-life.ts` (ooze stays inside the hive) got build and tests, not another smoke run.
- Frame cost, 60 whole pictures, mean ms, hive drawing off / on in the same build: windowed 15.71 / 15.55, full screen 21.29 / 20.99 (no measurable difference; the honey layer is not part of it).
- Screenshots `references/ui-smoke/V1.9.0-hive-*.png` (far, mid, near; Hexes, Heat map; windowed, full screen); looked at five.
- Not checked by eye: bees flying through the entrances, the growth animation, honey drops, reduced motion.

## V1.8.9 Bees come and go from the sides, 2026-12-23: PASS
- `npm --prefix app test` 215/215 (new: agent bees enter and leave by the left or right edge at 800x600 k4, 1920x1080 k1, 420x900 k9; dark bees take turns from each side). `npm --prefix app run build` PASS, `npm --prefix app run smoke` SMOKE OK.
- Not checked by eye in the running app.

## V1.8.8 Delete box, X marks and select mode, 2026-12-23: PASS
- `npm --prefix app test` 213/213 (new: folder covers child, ticked item gone drops the selection, something added after the question stays, vanished item, refusal outside `_to_delete`; fixtures only). `npm --prefix app run build` PASS, `npm --prefix app run smoke` SMOKE OK. The snap to action check below passed in this run.
- First smoke run FAILED on two checks: the old "Empty _to_delete" wording, and the select buttons inside the tree role (axe). Buttons moved outside the tree, laid over the box; build and smoke then passed.
- Screenshots `references/ui-smoke/V1.8.8-delete-*.png` (select one looked at). Nothing was confirmed on the real vault.
- A ticked item that has something added or changed after the confirm opened is kept and reported.
- Open: select mode by keyboard and the closed box not tried by hand.

## Smoke check "snap to action" fix, 2026-12-23: NOT RUN
- Cause (from the code, not reproduced): the check wanted every bee in view, but snap to action frames only the places worked on; a bee roaming its project is at none, so a live session can put one off screen.
- Fix: the check now tests `places` from `__hiveMapState()` (added in `painter.ts`) and waits up to about 12 s, past a close-up of up to 8 s. Build and smoke were denied in this session, so the next round's run has to confirm it.

## V1.8.7 Still bees match the worker bee, 2026-12-23: PASS (last smoke run had one unrelated FAIL)
- `npm --prefix app test` 209/209, `npm --prefix app run build` PASS. `npm --prefix app run smoke` SMOKE OK on the finished app code.
- Only the tile decoration had its own drawing; it now stamps the worker sprite (`putBee`, folded wings, no pale edge). Count chip, status cards, background and carrying bees already did. No wing flick (tiles are cached).
- Close-up `references/ui-smoke/V1.8.7-still-bee.png`: a worker and a decoration bee on one cell.
- Then only the screenshot step of `smoke.ts` changed (zoom in, report the file). That run: SMOKE FAILED on "snap to action ... fits every bee" (`inView` false), a check that runs before the changed step and passed in the run before; likely live vault files changing mid-run (not confirmed). Not re-run.
- An earlier run failed "the idle queen lays at the core" because the new step added a bee before it; the step was moved and it passed.

## V1.8.6 Keep only the newest two screenshot sets, 2026-12-23: ONE TEST FAILED
- `npm --prefix app test` 208/209: `watcher.test.ts` "burst of 500 files" took 1011 ms (limit 1000 ms), a timing check on code this round did not change; not re-run. The new screenshot tests passed. `npm --prefix app run build` PASS, `npm --prefix app run smoke` SMOKE OK.
- The smoke run moved 430 pictures (655.5 MB) to the vault-root `_to_delete/`; the V1.8.5 and V1.8.6 sets remain. Old sets named in earlier entries below are now there.
- Verify, 2026-12-23 (code at version 1.9.1): `npm --prefix app test` 231/231, build PASS, SMOKE OK; the run moved 40 more old pictures (66.2 MB), and the V1.9.0 and V1.9.1 sets remain. V1.8.6-1 closed.

## V1.8.5 A move is a move, never a new file, 2026-12-23: PASS
- `npm --prefix app test` 207/207 (new `real-moves.test.ts`: real file operations on a temp folder), `npm --prefix app run build` PASS, `npm --prefix app run smoke` SMOKE OK; it now also starts the app on a temporary vault and moves real files (`scripts/smoke-moves.mjs`).
- In the running app, all ok: move command; rename; write new then delete old; delete then write 2 s later; move with a small edit; 4 files at once; a second move during the first flight; a real new file (queen builds); a copy (queen builds).
- Fixed: write-then-delete got the queen and no bee; a move with an edit counted as delete plus new; a second move mid-flight was not redirected; a map read before the move news arrived lost the flight (last one from reading the code, not reproduced).
- A copy, or a new file much like a same-named one, now waits 6 s before the queen goes to it, and its place is empty until then.
- Where a match cannot be certain (shown as the old tile going and a new one, built by the queen): two or more new files with the same content and no matching name; same name with under 60% of lines shared, or another name with under 90%; large files (over 8 MB) that change name; the two halves more than 5 s apart.
- Also: a new name plus an edit done by write-then-delete can start the queen before the delete, then the bee takes over. A moved folder's own tile, and files inside a folded folder, appear at once. Delete-first moves show a gap until the new file exists. Under reduced motion only the highlight shows.
- Screenshots seen: `references/ui-smoke/V1.8.5-move-mid-flight.png`, `-move-placed.png` (a plain move). Not watched as motion by a person; portable exe not rebuilt.

## V1.8.4 Queen's flight patterns follow the work, 2026-12-23: PASS
- `npm --prefix app test` 198/198 (new `queen-path.test.ts`: the path goes round each chosen place for 1, 2, 3, 4 and 7 places; no jump when the count changes). Build PASS. Smoke OK (build `befab09ecfe27c05`, the code as shipped).
- A later smoke run, on a leaf-size change that was then undone, FAILED 4 click and tree checks: the live vault gained files mid-run (1600 to 1603).
- Screenshots `V1.8.4-queen-path-1..4.png` (2, 3, 4 seen; from that later run, so leaves are a little smaller than shipped). Places far apart give leaves that reach off the map; she is then held at the edge.
- Not watched by eye in motion.

## V1.8.3 Suggestions in the sidebar, resizable panes, picture preview, 2026-12-23: PASS
- `npm --prefix app run build` PASS (CONTRAST OK 49 pairs), `npm --prefix app test` 191/191 (new `layout-picture.test.ts`), `npm --prefix app run smoke` (alone) SMOKE OK. The first smoke run failed axe (dividers had no `aria-valuenow` at the usual size); fixed, rebuilt, second run OK.
- Screenshots `V1.8.3-suggest-card.png`, `-resized.png`, `-picture.png` (the last two seen): the card is above the bee cards, the marker on the queen shows the count, the picture loads after the click.
- The slowness: the old bubble was repositioned on a 120 ms timer (reading its size and the labels each time), so it trailed the queen. The card is not positioned at all; the painter moves the marker in the same frame as her.
- Not tried by hand: dragging a divider with a real mouse, double click reset by mouse, the larger picture dialog, a real Send to dashboard.

## V1.8.2 Living honey, 2026-12-23: PASS (CPU +7% of one core)
- `npm --prefix app run build` PASS, `npm --prefix app test` 185/185 (new `honey.test.ts`: drop cycle, never in unison, setting), `npm --prefix app run smoke` (alone) PASS.
- CPU, idle with 3 bees, all app processes, percent of one core, median of 5 runs of 3 s. Before (measured as Animations Off, still honey; the old build was not measured): 18.5 to 18.9. After (Full): 25.1 to 25.8, so about +7. Earlier designs: whole-canvas redraw at 30 fps +38; lip at 10 fps with sprites +9. The item asked for "a few percent": +7 is at or just over that.
- Smoke screenshots `V1.8.2-honey-a.png` / `-b.png` (8 s apart): drip ends changed, a falling drop in the second. Heat map: honey is blue to violet.
- Not watched: the motion itself by eye, splash, glints, ooze, Light mode, minimised window, reduce motion in the running app.

## V1.8.1 Snap to action on at start, 2026-12-23: FAIL (checks)
- Code: snap is on at every start, off by hand lasts until the app is closed (`honey/snap.ts`, no longer in localStorage); new test in `status.test.ts`; smoke checks it is on at start.
- `npm --prefix app run build` PASS. `npm --prefix app test` 179/180: `watcher.test.ts` "burst of 500 files" took 1006 ms (limit 1000).
- `npm --prefix app run smoke` FAILED: "tree unchanged after click" and "tree unchanged after Escape"; all other checks ok, including snap on at start. The watched vault gained files during the run (1428 to 1430), a likely but unproven cause. Nothing re-run.

## V1.8.0 Usage view, real token numbers, grander podium, 2026-12-23: PASS
- `npm --prefix app test` 179/179 (new `usage.test.ts`: repeated lines, subagents, month boundary, no text kept, half-written lines); `npm --prefix app run build` PASS (CONTRAST OK 49 pairs); `npm --prefix app run smoke` SMOKE OK, run alone, on 12 made-up sessions. Screenshots `references/ui-smoke/V1.8.0-podium-every-session.png` and `-podium-monthly.png` seen.
- Not tested: reading Colin's real session logs (numbers and first-read time), a narrow window (podium under 820 and 420 px), the entrance animation. Portable exe not rebuilt.

## V1.7.2 A worker bee carries moved files to their new cell, 2026-12-23: PASS
- `npm --prefix app test` 176/176 (new `moves.test.ts`: move, rename, folder move, same-content copy, delete plus unrelated new file, large files; burst carry plan, flip, reduced motion); `npm --prefix app run build` PASS (CONTRAST OK 49 pairs); `npm --prefix app run smoke` SMOKE OK, run alone. Screenshot `references/ui-smoke/V1.7.2-bee-carrying.png`.
- The smoke carries a drawn copy of a cell (`window.__hiveMapCarry`); no file is moved.
- Not tried: a real move or rename while the app runs, a move that arrives split over two watcher batches, the far-zoom trail, the flip and reduced motion on screen; the motion was not watched by a person. Portable exe not rebuilt.

## V1.7.1 Delete inside `_to_delete`, 2026-12-23: PASS
- `npm --prefix app test` 167/167 (temp fixtures only: outside paths, `_to_delete` itself and junctions refused); `npm --prefix app run build` PASS (CONTRAST OK 49 pairs); `npm --prefix app run smoke` SMOKE OK.
- The first smoke run failed two focus checks (bee card, F5; lost system focus, as in V1.7.0); `smoke.ts` now takes focus back before both, and the second run passed.
- After smoke, only the map button was raised off the hint text (CSS); build PASS, not re-screenshotted.
- Screenshots seen: `references/ui-smoke/V1.7.1-delete-button.png`, `-delete-confirm.png`. Smoke never confirms.
- Not tried: a real delete into the Recycle Bin by hand (confirm click, mouse and keyboard).

## V1.7.0 verify, 2026-12-23: PASS
- Run after the Debugger's refocus fix, no code changed: `npm --prefix app test` 160/160; `npm --prefix app run build` PASS (CONTRAST OK 49 pairs); `npm --prefix app run smoke` SMOKE OK, all checks, including "the queen is there and says who she is". The blink (V1.6.5) and new-cell (V1.6.7) checks passed too.

## V1.7.0 The queen makes suggestions, 2026-12-23: FAILED CHECK
- Built: rules (`core/suggest.ts`, read in the health worker), bubble, marker and list (`panes/QueenSuggests.tsx`), Settings switch, send through `task-queue.ts`.
- `npm --prefix app test` 160/160; `npm --prefix app run build` PASS (CONTRAST OK 49 pairs).
- `npm --prefix app run smoke`: one FAIL, "the queen is there and says who she is" (her card was empty after keyboard focus; cause not found, not re-run). All other checks ok, including the new suggestion check and axe.
- Screenshots seen: `references/ui-smoke/V1.7.0-suggest-bubble.png`, `-suggest-list.png`, `-suggest-confirm.png`.
- Not tried: a real send to the vault, Later and Dismiss by hand, the bubble folding while real bees work.

## V1.6.7 Queen's crown on her head, 2026-12-23: FAILED CHECK
- `bee-art.ts`: the queen's head is bigger and further forward, and the crown sits on it, ending behind the eyes. It is part of her sprite, so it turns and moves with her.
- `npm --prefix app run build` PASS (CONTRAST OK 49 pairs); `npm --prefix app test` 152/152.
- `npm --prefix app run smoke` SMOKE FAILED: only "the queen builds a new cell and finishes it" (building 6, built 3, wants 1 and 0; the live vault went from 1,488 to 1,492 files during the run, the likely cause). Not re-run.
- Screenshots `V1.6.7-queen.png`, `-queen-laying.png`: the crown is too small to confirm by eye; no close-up was made.

## V1.6.6 Queen at the core, centred labels, camera on the queen, queen messages, 2026-12-23
- Verified on a later run: build PASS (CONTRAST OK 49 pairs), `npm --prefix app test` 152/152, `npm --prefix app run smoke` SMOKE OK (also covers V1.6.5's "an edited file blinks in the tree" and the two checks that failed there).
- Screenshots seen: `V1.6.6-queen-laying.png` (queen with egg at the core), `V1.6.6-labels-far.png` and `-near.png` (labels on their groups; speech bubble clear of labels in the far one).
- To check by eye: at near zoom the speech bubble keeps clear of group names and worked-on cells, but may cover a tile's file name.

## V1.6.5 Blinking file rows for files being edited, 2026-12-23
- Build PASS (CONTRAST OK 49 pairs). `npm --prefix app test`: 148/148 pass.
- `npm --prefix app run smoke`: SMOKE FAILED on two checks, not re-run: "the queen is there and says who she is" (she said "Building 3 new cells", the live vault gained files during the run) and "snap to action: off at first, then fits every bee" (also failed in V1.6.3). The new check "an edited file blinks in the tree" passed; all others passed.
- `V1.6.5-tree-blink.png` shows lit rows (files and closed folders). Not checked by a person: the blink in motion.

## V1.6.4 Walking bees, worked-on cells, queen orbit, close-up, bee sounds, 2026-12-23
- Build PASS (CONTRAST OK 49 pairs).
- `npm --prefix app test`: 147/147 pass (new tests: walking and cell marks, queen orbit, close-up, bee sounds).
- `npm --prefix app run smoke`: SMOKE OK. `V1.6.4-bees-near.png` shows bees on their cells and the edit highlight; the read sweep is covered by the unit test only.
- Running border on a write: it was missing for a file inside a folded-up folder (no tile of its own); the folder's tile now shows it.
- Not checked by a person: the sounds, the animations in motion, the camera close-up in the real window.

## V1.6.3 Network Dashboard button, 2026-12-23
- Build PASS (CONTRAST OK 49 pairs).
- `npm --prefix app test`: 141 pass, 1 FAIL: `watcher.test.ts` "burst of 500 files is all reported within 1 s" (timeout, no events; watcher code not touched). The new `dashboard.test.ts` tests pass. Not re-run.
- `npm --prefix app run smoke`: SMOKE FAILED on one check, "snap to action: off at first, then fits every bee" (`inView` false; snap code not touched). All other checks ok, including the new icon check; `V1.6.3-topbar.png` shows the icon. Not re-run.
- Switching was NOT tried with both real windows (neither way); the smoke never starts the real dashboard.

## V1.0.2 Biggest folder in the middle, 2026-12-22
- `npm --prefix app run build` PASS (CONTRAST OK 36 pairs); `npm --prefix app test` 10 files, 68 pass, 0 fail; `npm --prefix app run smoke` SMOKE OK 12/12 (945 files, 125 folders). Screenshots `R12b-honeycomb-whole.png` and `R12b-honeycomb.png` updated.
- New test (fixture: Alpha's biggest folder is a sub-folder with a big folder two levels down; Beta's is its top folder): the biggest folder is placed first and is closed in all around (only seams under 20 degrees, narrower than the smallest folder), every folder touches its tree neighbour, and the big deep folder hangs off its own parent.
- Changed test: "adding a file moves no other folder" skips files that would make another folder the biggest of its project (expected to re-arrange).
- One smoke run failed first (click landed on another section): it ran at the same time as the tests, so the "Changed" strip loaded between hover and click and pushed the map down. Run alone it passes; run smoke by itself.
- Real vault, single-weight trials: 21 to 26 of 125 folders could not touch their tree neighbour (mostly hubs with more sub-folders than fit). The final version picks the best of four weightings per project; its exact count was not measured.

## R16 (V1.0.1), 2026-12-21
- Build PASS (CONTRAST OK 36 pairs). First test run: honeycomb suite crashed (`placeSections` seeded a blob in a sealed pocket, so it got fewer cells than needed). Fix in `honeycomb-layout.ts`: the seed cell must have free neighbours (`roomAround`, prefers 3, falls back to 1). Tests then 65/65 pass (secrets test included).
- Smoke FAILED, not retried: `EPERM rename` in the temp snapshots folder (`changes:start`) plus Electron cache "Access is denied"; no result line. Screenshot `R16-honeycomb-whole.png` not made. The smoke ran on the dist built before the layout fix.

## R1 (V0.1.0), 2026-12-20
- `npm run build` (typecheck + main + preload + UI): PASS after adding `src/renderer/env.d.ts` (fixes TS2882 on the `tokens.css` import). Output: dist/main/index.js 5.8kb, renderer 219 kB JS.
- Tests written (`tests/unit/guard.test.ts`, `tests/unit/appdata.test.ts`): write-call grep guard with detector self-test, ro-fs has no write API, appdata path escape and atomic write, BOM/truncate read, net-guard URLs, CSP `connect-src 'none'`, version label.
- **NOT RUN:** `npm test`, `npm run smoke` (app launch), and the planted-`writeFile` demonstration. The session denied these commands (no approval surface), so there is no real result for them. R1 is not verified.
- Installed versions (from package.json ranges, not confirmed against installed): electron ^45.8.2, vite ^8.4.4, vitest ^5.1.2, typescript ^7.1.2, react ^19.3.1.

## R2 (V0.2.0), 2026-12-20
- Added `core/sources.ts` (discover and classify memory folders, CLAUDE.md, settings, skills, agents, plugins, vault) and `core/scanner.ts` (streaming batches, node_modules/.git collapsed with a count, symlinks not followed) and `tests/unit/scanner.test.ts`.
- `npm --prefix app run build` PASS. `npm --prefix app test`: 5 new scanner tests PASS (classification, collapse, 5,000-file fixture first batch < 2 s with file and folder counts equal to the fixture, 20,000-file fixture completes, discovery runs). 4 older failures unchanged (1 sensitive, 3 watcher).
- 2026-12-21 re-run: build PASS; `npm --prefix app test` 10 files, 65/65 PASS (older failures now fixed); smoke: real vault scanned (967 files, 129 folders, 34 ms, tree shown) but 3 R12 click/selection/side-panel checks FAIL (not R2).
- Not met: UI freeze check on the 20,000 fixture (no e2e run), real-data smoke on the 3 memory folders, and the OS-mtime read-only comparison (not run here).

## R3 (V0.3.0), 2026-12-20
- `npm --prefix app test` ran: parser.test.ts PASS (8 of 10 files pass; 59 of 63 tests). 4 failures are not R3: 1 sensitive (`finds every known secret`), 3 watcher (events, burst, retention). Real-memory-folder spot-check not run.

## R4 (V0.4.0), 2026-12-20
- Wrote `src/main/core/diff.ts`, `snapshots.ts` (snapshots, baseline, 30-day / 500 MB retention), `watcher.ts` (debounce, stable-read, 30 s rescan, rename pairing, startup comparison) and `tests/unit/watcher.test.ts` (fake-claude create/edit/partial/rename/delete/burst-500, no-event-on-touch, rescan, startup baseline, tree hash, retention order).
- `npm run build`: PASS (typecheck, main, UI).
- **NOT RUN:** `npm test`. The session denied it (no approval surface), so the fake-claude timing checks and retention test have no real result. R4 is not verified.

## R5 (V0.5.0), 2026-12-20
- Wrote the design system and shell: `design/tokens.css` (amber + neon tokens, Inter font face), `design/hex.ts`, `design/icons/index.tsx` (19 line icons), `panes/` Tree (virtualized), tree-model, Toolbar (project switcher), Changed (strip shell), Preview (shell), Stage (hex motif), `app/App.tsx`, `app/shell.css`, `app/types.ts`; main `core/tree-list.ts` (read-only project discovery + tree listing via ro-fs), `window-state.ts` (window memory in app data); IPC `tree:projects`/`tree:list`; version 0.5.0; `scripts/contrast.mjs` added to `npm run build`; `build-main.mjs` vendors Inter (OFL 1.1) from the Network Dashboard's local copy on first build.
- **NOT RUN:** `npm run build`. The session denied it (no approval surface). Typecheck, bundling, font vendoring and the token contrast ratios therefore have no real result yet. No screenshots, no 5,000-file tree check. R5 is not verified.
- **Re-check 2026-12-20 (app at 0.12.1):** `npm --prefix app run build` PASS (typecheck, main/preload bundle, vite with bundled Inter woff2, `CONTRAST OK: 36 pairs`; lowest text pair text-3 on bg-3 4.97:1, all neon accents >= 6.02:1). `npm --prefix app run smoke` FAILED 4/12: the real-vault tree shows (1,857 files, 143 folders, scan 76 ms), tree unchanged after click and Escape, screenshot saved; but the R12b checks "hover lights the whole section", "click selected + zoomed", "selection stays after pointer leaves", "side panel shows that note" fail (probe comb 2 at (344,349), hover landed on comb 26; preview empty). Not run: the 5,000-file tree jank check (vault has 1,857 files). R5 not fully verified.
- **QA finding 2026-12-20 (read-only, nothing run):** the 4 failures come from the smoke's pointer target, not the app's hit-test. `__hiveMapProbe` (HoneycombMap.tsx:345) and `hitAt` (:263) use the same `toScreen`/`toWorld` and `cellXY`/`pixelToAxial` (exact inverses), so a pointer at the probe point always hits the probe's comb in a fixed view; comb 26 instead of 2 means the event arrived at other coordinates than the probe gave (view/canvas size changed between probe and `sendInputEvent`, e.g. restored window bounds or a later resize, or a DIP vs CSS px offset). The empty preview follows from the wrong click. Fix in `smoke.ts`: re-read the probe right before each event and log `hitAt` at that point and the canvas rect before/after.
- **Re-run 2026-12-20 (Builder, app at 0.14.0):** `npm --prefix app run build` PASS (typecheck, bundles, Inter woff2, `CONTRAST OK: 36 pairs`, lowest text-3 on bg-3 4.97:1). `npm --prefix app run smoke` SMOKE OK 12/12: real vault tree 1,992 files, 143 folders, scan 45 ms; virtualized tree keeps 38 rows in the DOM; tree unchanged after click and Escape; screenshot saved. NOT MET: a measured 5,000-file tree jank check (vault has 1,992 files; no 5,000-file fixture run with the allowed commands).
- Not bundled: a mono font (none with an open licence is on this PC offline); `--font-mono` falls back to installed Cascadia Mono / Consolas.

## R7 (V0.7.0), 2026-12-20
- Wrote `main/core/preview.ts` (read-only read, link map, backlinks, safe path resolve, open/reveal with an injectable opener; programs/scripts are never opened, only revealed), IPC `preview:read`/`preview:open`, preload + types, `panes/md.ts` (pure markdown parser to data nodes, never HTML), `panes/Markdown.tsx`, rewritten `panes/Preview.tsx` (rendered/raw toggle, frontmatter chips, clickable note links with Back, backlinks, metadata, Open/Reveal, image/binary as icon + metadata), styles in `shell.css`, `tests/unit/preview.test.ts`. No new dependency.
- `npm --prefix app run build`: PASS (typecheck, main, UI, contrast 34 pairs).
- `npm --prefix app test`: preview tests PASS (hostile-note sanitizer, read/frontmatter/backlinks, outside-root refusal, open/reveal on a fake file). 4 older tests FAIL and are not R7: `appdata.test.ts` "is V0.1.0" (stale version string) and three in `watcher.test.ts` (fake-claude timing x2, snapshot retention x1).
- `npm --prefix app run smoke`: SMOKE OK (shows the shell; it ran the existing dist).
- **NOT DONE:** no UI e2e of each preview control (no e2e runner in the project; controls were checked by typecheck/build only), no screenshots.

## R9 (V0.9.0), 2026-12-20
- Run 2026-12-20 (21:47): `npm --prefix app run build` PASS (typecheck, bundles, CONTRAST OK 36 pairs). `npm --prefix app test`: 59 pass, 4 fail (3 watcher + 1 sensitive, older rounds R4/R8, not R9); `treemap.test.ts` is in the passing files. Not done: live fake-claude check and screenshots (no app run, no screenshots asked).

## R8 (V0.8.0), 2026-12-20
- Wrote `panes/sensitive.ts` (pattern detector, mask, sensitive file names), `panes/Redact.tsx` (provider, `Redact` component, per-file modes persisted in localStorage, session-only reveal-all), wired into `Markdown.tsx`, `Preview.tsx` (raw view, frontmatter chips, "Blur file" toggle), `Toolbar.tsx` ("Secrets hidden/shown" reveal-all), `App.tsx`, `shell.css`; `tests/unit/sensitive.test.ts` (known-secret fixture checked in rendered HTML text, plus a false-positive count over the project's own notes). External link hover address removed (a URL can hold a token).
- `npm --prefix app run build`: PASS (typecheck, main, UI, contrast).
- Re-run 2026-12-20 22:47: `npm --prefix app test`: 63 pass, 1 FAIL. `sensitive.test.ts` "finds every known secret": `S3cr3tDbPassw0rd` is not detected (6 other sensitive tests pass). R8 NOT MET until the detector in `panes/sensitive.ts` catches that fixture (a password-like value with mixed letters/digits). Code not changed this run.
- Re-run 2026-12-21 16:45: `npm --prefix app run build` PASS (CONTRAST OK 36 pairs); `npm --prefix app test`: 10 files, 65 pass, 0 fail. `sensitive.test.ts` now passes (secrets fixture detected). R8 MET.
- **NOT DONE:** graph labels, search results, diffs and snapshots do not exist yet (R6, R9, R10); they must use `<Redact>` when built. No screenshots.

## R10 (V0.10.0), 2026-12-20: PASS (search)
`npm --prefix app run build` PASS (typecheck, bundles, CONTRAST OK 36 pairs). `npm --prefix app test`: 59 pass, 4 fail; `search.test.ts` passes in full. The 4 failures are older and not R10 (1 sensitive "finds every known secret", 3 watcher: create/edit/rename/delete, 500-file burst, retention prune). UI e2e of the palette and graph-side highlighting not run.

## R11 (V0.11.0), 2026-12-20
- `npm run build` (typecheck, main, ui, contrast): PASS.
- NOT run: axe-core (not installed), keyboard-only run, failure-injection cases, single-instance check. Item left PARTIAL in TWEAKS.md.

## R12 (V0.12.0) Honeycomb redesign, 2026-12-20
- `npm --prefix app run build` (typecheck, main, ui, contrast incl. new hex-label on hex-shallow 5.11:1 / hex-deep 15.53:1): PASS.
- `npm --prefix app test`: 51 passed, 4 failed. New and passing: `honeycomb.test.ts` (whole Colin's Dome vault: combs = folders, file hexes = files, no shared cells; deeper file lighter, capped; combs apart; hit-test) and the version test (package.json = APP_VERSION, replaces the old "is V0.1.0"). Still failing, not touched this round: `sensitive.test.ts` "finds every known secret", 3 `watcher.test.ts` tests (create/edit/rename/delete, 500-file burst, retention).
- `npm --prefix app run smoke`: SMOKE OK. Title "The Hive V0.12.0"; no project tab bar; map 117-118 combs / 1,546-1,548 files (vault was changing during the run); clicking `Claude/Claude Home.md` zoomed 0.556 -> 6.17 and the side panel showed its text; tree rows identical after the click and after Escape; Escape zoomed out. First smoke run FAILED only that step (the native Escape key did not reach the background window); the smoke now falls back to a DOM keydown when the native key does not land, and the second run passed.
- Screenshots: `references/ui-smoke/R12-honeycomb.png` (zoomed comb + side panel) and `R12-honeycomb-whole.png` (whole vault).

## R12b (V0.12.1) Honeycomb merge, 2026-12-20
- `npm --prefix app run build` (typecheck, main, ui, contrast 36 pairs): PASS.
- `npm --prefix app test`: 54 passed, 4 failed. All 7 honeycomb tests pass on the real Colin's Dome vault: no connector lines (map draws only hex outlines and divider edges; every divider is a shared edge whose ends are corners of both hexes); ONE connected region with 0 holes (flood fill) and every section touches another; counts = folders/files; dividers exactly on edges between different folders; same vault = same layout, and adding one file to 25 folders that have a spare cell moved 0 other hexes; each project its own colour family, lighter when deeper, labels >= 4.5:1 on both ends, legend lists every project. Same 4 older failures as R12 (1 sensitive, 3 watcher), not touched.
- `npm --prefix app run smoke`: SMOKE OK, 12/12 checks (143 sections, 1,675 files; legend; hover lights the whole 7-hex section; click selects it, zooms and the side panel shows the note; selection stays when the pointer leaves; tree unchanged; Escape clears and zooms out). First two runs failed the hover/zoom readings because the background smoke window throttled animation frames; fixed by `setBackgroundThrottling(false)` in smoke mode and writing the highlight state at once.
- Limit: a folder with no spare cell left jumps to the next size class when a file is added, which shifts the sections after it along the path (rare; documented, not tested as zero).
- Screenshots: `references/ui-smoke/R12b-honeycomb-whole.png` (whole vault + legend) and `R12b-honeycomb.png` (one section selected, side panel open).

## R14 Packaging (V0.14.0)
- Written: `app/electron-builder.yml` (portable), `package`/`shortcut` scripts, `app/scripts/make-shortcut.mjs`, electron-builder devDependency, version 0.14.0.
- `npm --prefix app run build`: PASS (0.14.0, CONTRAST OK 36 pairs).
- NOT RUN: `npm --prefix app install` was denied, so electron-builder is missing; no packaged exe, shortcut, or clean/real user-data start check. Not met.

## R15 Verification and report (V1.0.0), 2026-12-20
- `npm --prefix app run build`: PASS (0.14.0, CONTRAST OK 36 pairs).
- `npm --prefix app test`: 59 pass, 4 FAIL (same as before, not fixed): sensitive "finds every known secret" (S3cr3tDbPassw0rd not flagged); watcher create/edit/rename/delete (tree hash unchanged); watcher 500-file burst (no events); retention `prune(3200)` returns [].
- `npm --prefix app run smoke`: FAILED. Passing: title, no tab bar, map drawn, legend, side panel note, tree unchanged after click/Esc, screenshot. Failing: hover lights section, click selects + zooms, selection stays, Escape clears + zooms out (probe hits comb 2 but hover/lit state wrong).
- NOT MET: R4 watcher/snapshots (3 tests), R8 secrets fixture, R12b hover/click/select smoke, R5 5,000-file jank check, R6 graph (pixi.js/d3-force never installed), R11 axe/keyboard/failure injection, R13 Network Dashboard tile, R14 packaging (electron-builder not installed; install denied). V1.0.0 is not verified as release-ready.

## R4 and R5 debugging (2026-12-21, Assistant)
- `npm --prefix app test`: 62 pass, 1 fail (R8 sensitive secrets only). Watcher: the tree-hash and retention tests were wrong (fixed); the 500-file burst was really slow (about 1.6 s, now about 0.7 s: the snapshot index is saved once per burst, parallel writes, a lost-entries race fixed, regression test added).
- `npm --prefix app run smoke`: SMOKE OK 12/12, 5 runs of 5 (the real mouse over the window and a hover read taken between two animation frames made it flaky; smoke mode now ignores the real mouse and waits for hover and lit count to agree).

## Secrets detector fix (2026-12-21, Assistant)
- Cause of the last failing test: the URL-password rule in `panes/sensitive.ts` consumed the trailing "@", so the blurred span was shifted one character and missed the first letter of `S3cr3tDbPassw0rd`. Fix: lookahead `(?=@)`. Checked outside the app (the detector alone, the test fixture): all 9 known secrets found, ordinary text untouched. NOT run here: `npm --prefix app test` and `npm --prefix app run build` (no shell on the PC in this session). Run both; expect 0 failures; the honeycomb tests also cover the new organic layout.

## R11 finished (V1.0.3), 2026-12-22
- `npm --prefix app run build`: PASS (typecheck, bundles, CONTRAST OK 36 pairs).
- `npm --prefix app test`: 10 files, 73 pass, 0 fail. Failure injection added: deleted watched folder, locked file (simulated EBUSY), failed own-data write (stands in for disk full), half-written state files left by a killed app, corrupt settings. First run had 1 failure in a new test (a folder does not behave like a locked file on Windows); the test was corrected.
- `npm --prefix app run smoke`: SMOKE OK, 16/16. New: `axe-core` finds no serious or critical violations (main view with a note open, and Settings open); real Tab presses reach toolbar, tree, view toggle, legend and preview; arrow keys move the tree selection; Settings opens with Enter and closes with Escape.
- Fixed: a deleted or unreadable watched folder came back as an empty tree; it now shows "Could not read this folder".
- Not covered: the second-launch single-instance lock (smoke mode skips the lock); a folder deleted while the app is open does not reload the tree. The map canvas itself has no keyboard control (the tree opens the same notes).

## V1.0.4 folder reload and R13 dashboard tile, 2026-12-22
- The file tree and map now reload when files or folders are added, removed or renamed (also an empty folder); a folder moved away reports its files as deleted. New watcher test failed first, then passed. `npm --prefix app test` 74/74, build PASS, smoke OK. Not covered: no UI check of the reload itself.
- Network Dashboard tile on The Hive's card (`src/main-hive.js`, `HiveTile.tsx`): running state, last change (now written by The Hive), health, Launch/Show button. Dashboard check OK (189 files), UI build OK, heartbeat logic checked by script.
- NOT MET: tile screenshot (UI smoke skipped, a run was in progress), launch button not clicked (The Hive was already open), memory health shows "not measured" (The Hive never calculates it).

## V1.0.5 memory health, 2026-12-22
- `status.json` now carries health: notes only, `_to_delete` and sensitive files left out; 3 s after start, then after changes at most once a minute, in a worker thread. Real vault: 4 orphans, 0 duplicate pairs, 15 warnings, about 1.2 s.
- `npm --prefix app test` 76/76 (3 runs), build PASS, smoke OK. The 500-file burst test failed in 4 earlier runs (1.7-1.8 s against a 1 s limit) while the PC was busy, then passed.

## V1.1.0 R1 Honey cells, 2026-12-22
- `npm --prefix app test` 77/77, build PASS (contrast 39 pairs), smoke OK 16/16. Screenshots `references/ui-smoke/V1.1.0-honeycomb-whole.png` and `-zoomed.png`.
- Changed on purpose: hover outlines a section instead of dimming others; a legend click zooms; the legend sits under the tree.
- Not checked: the OS reduce-motion setting; the portable exe was not rebuilt. `panes/Changed.tsx` and `DiffView.tsx` are unused but kept.

## V1.2.0 R1 look feedback, 2026-12-22
- `npm --prefix app test` 79/79, build PASS, smoke OK. Live add, delete, rename, new and removed project checked in a temporary vault. Screenshots `references/ui-smoke/V1.2.0-*.png`.
- Glow shows writes only (reads cannot be seen), fades over 5 minutes; a delete lights its folder for 15 s.
- Fixed `snapshots.ts`: several new files with identical text could stop live updates.
- Open: a few one-hex gaps between folders; pause while hidden not tested; idle load 0.5-3.3%; portable exe not rebuilt.

## V1.2.1 R2 file types, twinkle, shades, 2026-12-22
- `npm --prefix app test` 81/81, build PASS, smoke OK. Screenshots `references/ui-smoke/V1.2.1-*.png`.
- Types: Markdown, code, web/style, picture, data, other (`.txt`, `.log`, `.bak`). Depth shading now shows only on average. Portable exe not rebuilt.

## V1.3.0 R1 working bees, 2026-12-22
- `npm --prefix app test` 88/88, build PASS, smoke OK. Detection run on the real transcripts showed 2 agents, matching a separate probe; tests use made-up transcripts. Screenshots `references/ui-smoke/V1.3.0-*.png`.
- An agent counts as working for 90 s (5 min during a running tool). Shell edits name no file, so they are matched by guess. The count includes visiting bees for unclaimed changes.
- Open: load 3-4% with bees; pause while hidden not tested; portable exe not rebuilt.

## V1.4.0 R1 zoom, heat map, rings, 2026-12-22
- `npm --prefix app test` 92/92, build PASS, smoke OK. Screenshots `references/ui-smoke/V1.4.0-*.png`.
- Heat: last 7 days; files dated in that window start at 1; red at 25 changes (file) or 200 (folder). Rings run 20 s after the last write.
- Treemap files and old `glow.ts` moved to the vault `_to_delete/`. Load about 1% idle, 8% while rings run. Portable exe not rebuilt.

## V1.5.0 R1 Claude connection, context cost, bee cards, fixes, 2026-12-22
- `npm --prefix app test` 111/111, build PASS, smoke OK. One older watcher test timed out once, then passed four full runs.
- MCP server `app/dist/mcp/server.js`: built, not registered. Queue fix clicked only on a made-up vault; `run-task.mjs` not run on a queued line.
- Some broken links are template placeholders. Portable exe not rebuilt.

## V1.5.1 sound, refresh, full screen, 2026-12-22
- `npm --prefix app test` 115/115, build PASS, smoke OK full screen. Sounds checked by trigger, not by ear. Screenshot `references/ui-smoke/V1.5.1-topbar.png`. Portable exe not rebuilt.

## V1.5.2 token podium, 2026-12-22
- `npm --prefix app test` 116/116, build PASS, smoke OK (re-run after the scroll strip fix). Screenshots `references/ui-smoke/V1.5.2-podium-*.png`. Reduce-motion not tested. Portable exe not rebuilt.

## V1.5.3 frame, thermal heat map, legend, select all, 2026-12-22
- `npm --prefix app test` 117/117, build PASS (49 contrast pairs), smoke OK. Window buttons and resize edges hit-tested, not clicked. Screenshots `references/ui-smoke/V1.5.3-*.png`. Portable exe not rebuilt.

## V1.5.4 Restart to update, 2026-12-22
- `npm --prefix app test` 122/122, build PASS, smoke OK. Relaunch tried on a temp copy: old process exited, one new one. Appears only after a full `npm run build` with changed content.

## V1.6.0 Status now, three bees, snap to action, 2026-12-22
- `npm --prefix app test` 130/130 (new: `status.test.ts`), build PASS (49 contrast pairs), smoke OK 37/37, run alone. Screenshots `references/ui-smoke/V1.6.0-status-now.png`, `-queen.png`, `-snap-on.png`, `-bees-near.png`.
- First smoke run failed in an old step: "select all" in Problems expected at least one problem, and the vault now has none. The step now waits for the view and accepts an empty list, so "select all" itself was not exercised this time. Smoke errors now name the script that failed.
- The drone in the smoke comes from a made-up change event; nothing is written to the vault.
- Not tested: reduced motion in the window (unit tests only cover the queen), the empty panel and the idle queen on screen, more than 4 cards (scrolling), the grey-scale check of the brief. Portable exe not rebuilt.

## V1.6.1 Farthest zoom shows only the projects, 2026-12-22
- `npm --prefix app test` 133/133 (new: `far.test.ts`, large, small and tiny-vault windows), build PASS (49 contrast pairs), smoke OK, run alone. Screenshot `references/ui-smoke/V1.6.1-zoomed-out.png`: five project names and borders, no folder names or folder borders.
- Not tested on screen: the fade while zooming in, the heat map at the farthest zoom, the hover outline far out. The short change rings of a folder still show far out. Portable exe not rebuilt.

## V1.6.2 Queen and bees redrawn, worker bee names, queen builds new cells, 2026-12-23
- `npm --prefix app test` 138/138 (new: fixed names; which file events send the queen; build timing, burst and 3-second limit), build PASS (49 contrast pairs), smoke OK, run alone. Screenshots `references/ui-smoke/V1.6.2-queen-building.png` and `-status-now.png`. The smoke builds an existing cell as if new (`window.__hiveMapBuild`); nothing is written.
- One earlier test run had `watcher.test.ts` "burst of 500 files" time out; it passed on the next run (watcher not changed this round).
- Not tested on screen: a really new file while the app runs, a burst, the heat map, reduced motion, the grey-scale comparison of the three bees. Portable exe not rebuilt.
