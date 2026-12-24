---
title: The Hive
tags: [the-hive, hub, project]
updated: 2026-12-22
---

# The Hive

> **Start here:** every project begins with [[Claude Home]] (rules, roles, skills). To set up or review a project, follow [[Start a New Project]].

A dark, modern, always-open Windows desktop app that shows Claude's memory (and CLAUDE.md, settings, skills) as a file tree and a link graph, highlights what changed, and never writes to the folder it watches. Also the first full start-to-finish test of the [[Network Dashboard]].

## Notes
- State files (project root): [[Projects/The Hive/PROJECT_STATE|PROJECT_STATE]], [[Projects/The Hive/INTERVIEW|INTERVIEW]], `DECISIONS.md`, `PLAN.md`, [[Projects/The Hive/TEST_LOG|TEST_LOG]], `TWEAKS.md`
- [[Projects/The Hive/notes/Inbox|Inbox]]
- [[Research MCP Servers and Tools]]: MCP servers and tools worth adding
- [[Research Modern Dev Stack]]: ten-layer map, gaps and what to skip
- [[Research Stageshow Skill]]: demo-UI skill, verdict do not install for now
- [[Projects/The Hive/notes/History/History Index|History Index]], [[Projects/The Hive/notes/History/Project Timeline|Project Timeline]], [[Projects/The Hive/notes/History/Run Log|Run Log]]

## Setup
- Stack: Electron, React, Vite.
- Code folder: `Projects/The Hive/app/`.
- Repo: none.

## Workflow
- Phase 3: build one round at a time from `TWEAKS.md` (phases 1 interview and 2 plan are done).

## Status
- V1.5.4 (2026-12-22): Restart to update. V1.5.3: custom frame, thermal heat map, select all. V1.5.2: token podium in Context. V1.5.1: sounds, Refresh, full screen. V1.5.0: MCP server, context cost, bee cards, queue fixes. V1.4.0: zoom limits, heat map, change rings. V1.3.0: a bee per working Claude agent. V1.2.1: file-type designs, twinkle, mixed shades. V1.2.0: honey drips, activity glow, live map, no spare hexes. V1.1.0: Honey cells look (see `notes/Art Brief.md`). V1.0.5: memory health on the tile. V1.0.4: tree reloads on folder changes; tile on the Network Dashboard. Before that V1.0.3: settings, accessibility and errors (review PASS). No round queued (CURRENT ROUND none). See `TEST_LOG.md`.

## Key decisions
- Read-only on the watched folder, always. See `DECISIONS.md`.

## Related (vault)
- [[Claude Home]], [[Start a New Project]], [[Grill Me]], [[Network Dashboard]]
