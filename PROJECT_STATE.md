---
title: The Hive - Project State
tags: [project, state]
updated: 2026-12-22
---

# PROJECT_STATE

Part of [[The Hive]]

**Current phase:** 3 - Build. App version 1.5.4 (R1) (code in `app/`). Phases 1 (interview) and 2 (plan, approved by Colin 2026-12-20) are complete.

**Current round:** none queued (`TWEAKS.md`).

## Done
- R1-R5 and R7-R12b built (R6 graph superseded by the honeycomb map).
- V1.0.1: organic honeycomb and secrets-detector fix. V1.0.2: biggest folder in the middle of each project.
- 2026-12-22: R11 (V1.0.3, settings, accessibility, errors): build passed, tests 73/73, smoke 16/16. See `TEST_LOG.md`.

## Next (not queued)
- Colin to Run V1.6.0 (queued in TWEAKS.md) from the dashboard. Colin's review of V1.5.4; register the MCP server if wanted. Later: move from Obsidian (editing is not in The Hive).
- R14 packaging: files written, but no packaged exe or shortcut was made or checked (the install was denied then; `electron-builder` is now listed in `app/package.json`).
- R13 tile is built (2026-12-22); memory health is calculated (1.0.5); still to check: the tile on screen and the Launch click.
- R15 release verification (V1.0.0 was never verified as release-ready).

## Open problems
- Not covered by tests: the second-launch single-instance lock.
- The map canvas has no keyboard control (the tree opens the same notes).
- The 5,000-file jank check was never measured.

## Dashboard observations (honest log, for the Network Dashboard test)
- The prompt asks for the strongest model at highest effort every round. This session started on Sonnet 5.5, and I cannot change my own model. Dashboard fix: set the model and effort per queued round, or show which model each round ran on.
- Round 1 needed no questions answered mid-round, so nothing here tested the dashboard's ability to ask Colin questions. The interview-by-file approach (answers written into INTERVIEW.md) is the workaround.
- Added to the dashboard by hand (hub, notes, TWEAKS.md, Claude Home link, graph color, exclusions). The dashboard discovers a project only if `Projects/<Name>/TWEAKS.md` exists. It queues work from TWEAKS.md rounds, so the chat-driven interview and plan phases have no queue entries until phase 3. Not yet confirmed visually in the dashboard window.
- Project folder location was not specified; I chose `Projects/File and Folder Visualizer` in the vault because the other projects live there. Dashboard fix: pass the project folder path with the queued prompt.
