---
title: Tweaks Rounds Archive 2026-12-24
tags: [history, archive]
updated: 2026-12-24
---

# Tweaks Rounds Archive 2026-12-24

Part of [[The Hive]] and [[History Index]]. Finished rounds (Done or replaced) moved word for word out of TWEAKS.md by queue-archive.mjs.

## V1.9.4: A move is a move, never a new file (check and fix)
- Re-queued 2026-12-23: was V1.9.1, renamed to V1.9.4 on re-queue because later rounds had passed it.
- Re-queued 2026-12-23: was V1.8.5, renamed to V1.9.4 on re-queue because later rounds had passed it.

**Recommended priority: High.** Colin, 2026-12-23, chat: "if something's being moved, it's not the same thing as being created ... the animation of the bee moving a tile should finish and actually place a tile". V1.7.2 built this but it was never tried with a real move (`TEST_LOG.md` V1.7.2). Watched vault stays read-only; no new dependency; do not commit.

- **V1.9.4-1** (role: Debugger). Run the app on a temporary copy vault and really move and rename files and folders there, including ways Claude does it: a move command, write the new file then delete the old one, a slow move split over two watcher batches, a move with a small edit, many files at once, and a move during another animation. For every case: the carrying bee finishes the flight and the tile is left in the new place (no gap, no double, no tile appearing before she arrives), and the queen does not fly over to build it. A real new file or a copy still gets the queen. Fix what fails; where a match cannot be certain, say which case and what is shown. Done (Debugger 2026-12-23).
  - **Done when:** a test per case above drives real file operations on a temp folder; `npm --prefix app test`, `npm --prefix app run build` and `npm --prefix app run smoke` (alone) pass; screenshots of a real move in the running app, mid-flight and placed; `app/package.json` version is 1.8.5; results per case in `TEST_LOG.md`.
