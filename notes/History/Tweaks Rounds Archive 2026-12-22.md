---
title: Tweaks Rounds Archive 2026-12-22
tags: [history, archive]
updated: 2026-12-22
---

# Tweaks Rounds Archive 2026-12-22

Part of [[The Hive]] and [[History Index]]. Finished rounds (Done or replaced) moved word for word out of TWEAKS.md by queue-archive.mjs.

## V1.6.0: Status now, new bees, queen bee, snap to action

**Recommended priority: High** (visual work; the Art Director brief comes first). Colin, 2026-12-22, chat. Applies to every item: the watched vault stays read-only; no transcript text is kept or shown (only the fields already collected for bees); no new dependency; small new modules; respect reduce motion; do not commit.

- **V1.6.0-1** (role: Art Director). Add a short V1.6.0 section to `notes/Art Brief.md`: (a) worker bee (subagents) and drone bee (visiting bees: a file changed with no known agent), clearly different from each other at far and near zoom; (b) a queen bee, larger with a crown-like mark, that stands for the Assistant; (c) the look of the "Status now" panel and the "Snap to action" button. Brief only, no code. Done (Art Director 2026-12-22).
- **V1.6.0-2** (role: Builder). "Status now" panel on the right, above the file preview panel: one card per working bee (bee picture, kind, project, current file, reading or writing, time working), updating live, growing and shrinking with the number of bees, scrolling past a sensible height so the preview stays usable. With no bees it says the queen is waiting for the next task. Clicking a card moves the map to that file. Done (Builder 2026-12-22).
- **V1.6.0-3** (role: Builder). New bee drawings per the brief: subagents are worker bees, visiting bees are drone bees. Any session that is editing files itself also shows as a worker. A queen bee is always present, never works on a tile: idle she hovers gently at the edge of the hive; while bees work she hovers near the area they are in and watches. Hovering her says she is the Assistant. Done (Builder 2026-12-22).
- **V1.6.0-4** (role: Builder). A "Snap to action" toggle with the map buttons top right, off by default and remembered: while on, the map pans and zooms smoothly to fit every place being worked on, and refits when bees move or other files change (not more than about once every 2 seconds, within the existing zoom limits). Dragging or zooming by hand switches it off. With nothing happening the view stays put. Reduce motion: jump without animation. Done (Builder 2026-12-22).
  - **Done when (whole round):** tests cover the status list contents, which bee design each kind gets, and the fit area and throttle of snap to action; `npm --prefix app test`, `npm --prefix app run build` and `npm --prefix app run smoke` (alone) pass; smoke screenshots show the panel with several bees, the new bees with the queen, and snap to action on; `app/package.json` version is 1.6.0; results are in `TEST_LOG.md`.
