---
title: Tweaks Done Archive 2026-12-23 2
tags: [file-and-folder-visualizer, history, archive]
updated: 2026-12-23
---

# Tweaks Done Archive 2026-12-23 2

Part of [[The Hive]] and [[Projects/The Hive/notes/History/History Index|History Index]]. Copied word for word from the `## Done` section of TWEAKS.md. 12 items.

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
