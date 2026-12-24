---
title: File and Folder Visualizer - Decisions
tags: [file-and-folder-visualizer, decisions]
updated: 2026-12-22
---

Part of [[The Hive]]

# DECISIONS

Interview summary, written after rounds 1-4 (Q1-40, R3-1 to R3-10, R4-1 to R4-8). **Status: CONFIRMED. Colin said "interview complete" on 2026-12-20.** Sources are in INTERVIEW.md.

## Fixed by the original brief
- **Read-only on the visualized folder**, unless Colin says otherwise. Reason: must never alter Claude's memory. App data (cache, change history, snapshots) lives outside watched folders.
- **Purpose:** see what Claude remembers and how memory is organised; a viewer/visualizer, not note-taking.
- **First full test of the Network Dashboard;** problems with it are reported honestly.

## Product
- **Name: The Hive.** Visual identity: honeycomb hexagons (projects as hex-cell clusters, notes as glowing cells). Reason: Colin's name choice and R3-1.
- **User and platform:** Colin only, Windows 11, one desktop window, started from a desktop shortcut; remembers window size and last view. Reason: Q10, Q11, Q35.
- **Usage:** always open on a second monitor, so live updating matters. Reason: Q2.
- **Primary questions answered:** what does Claude remember; how is memory organised. At a glance: what changed in the last 24 hours and an overall map. Reason: Q1, Q3, R3-4.
- **Sources (v1):** all `~/.claude/projects/*/memory` folders (auto-discover new ones, project switcher), `~/.claude/CLAUDE.md` and project CLAUDE.md files, settings.json files, `~/.claude/skills`, vault `Claude/Skills`, plugins/hooks config, vault `Claude/Agents`, and the whole vault as a watchable folder. Not session transcripts. Local files only, with a visible "local files only, server memory not shown" note. Reason: Q4-Q7, Q29, Q38.
- **Show everything**, except `node_modules` and `.git`, which appear as one collapsed cell with a file count. Reason: Colin wants nothing hidden (R3-5); those two folders can hold 100,000+ files (R3-9).

## Look and feel
- **Dark theme**, modern, slick, professional, scalable; **bold Spotify-like colour and visuals**; **amber hero colour plus a neon spectrum** for data (type/project colours, glowing changes). Custom crisp line icons. Rich animation (floating graph, pulsing changed nodes, transitions) with a reduce-motion switch. Reason: Q13, Q14, Q22, Q23, R3-2, R3-3.
- **Failure test:** it is a failure if it does not look and feel better than Obsidian, MindCorpus, AstraMind and Notion. Checked by traits (graph beauty, typography and spacing, motion and polish, colour and depth), with screenshots. Reason: Q19, Q21, Q21b.
- **Look review:** the build runs automatically but pauses once, after the first visual round, for Colin's OK on the look. Reason: R3-8, R3-10.

## Views and behaviour
- **Default screen:** map (graph) centre, file tree left, Changed-today strip on one side, preview panel right. Alternate view: treemap. No change-timeline view. Reason: Q12, Q24, Q24b.
- **Graph at scale:** cluster by folder/project, expand on click, selected note shows neighbours, fast WebGL engine. Reason: Q25.
- **Connections:** `[[wikilinks]]` (resolved by the note's `name:` as well as file name), same folder, same type, and listed together in an index file such as MEMORY.md. Not markdown links or name mentions. Per-kind colours and on/off filters. Reason: Q26.
- **Contradictions and wrong facts:** heuristics (possible-duplicate flags by similarity) plus a side-by-side compare view. No AI judge in v1. The app cannot know what is true and says so. Reason: Q8, Q27.
- **Sensitive content:** blurred by default everywhere (preview, graph labels, search results) using pattern detection (emails, phones, keys/tokens, long random strings) plus a manual per-file sensitive toggle; one global reveal-all switch. Reason: Q16, Q28, Q28b.
- **Live changes:** changed items glow then fade; Changed-last-24h list; diff view for edits seen while the app is open (snapshots stored by the app); no deleted-note ghosts. History starts when the app begins watching. Reason: Q3, Q17, Q30, Q30b.
- **Preview:** rendered markdown, frontmatter as chips, raw-text toggle, clickable links, backlinks list, file metadata. Never editable. Open-in-default-app and reveal-in-Explorer buttons allowed (the app itself never edits). Reason: Q9, Q31, R3-6.
- **Search and filters:** instant full-text search; filters by project, type, changed recently, orphans, sensitive; sort by name, modified, size, links; Ctrl+K jump to any file. Reason: Q32.
- **Errors:** missing folder = clear message; bad frontmatter = note shown with warning badge; huge files = first part only; binary = icon only; locked files = quiet retry. Reason: Q36.
- **Accessibility and settings:** keyboard navigation, adjustable font size, reduce-motion, good contrast, colour never the only signal, settings screen (folders, blur rules, motion). Reason: Q37.

## Tech, performance, integration
- **Electron** (HTML/CSS/JS desktop app). Reason: proven, matches the Network Dashboard's style, Q33.
- **Performance targets:** first screen under 2 s for 5,000 files; graph 30+ fps at 5,000 nodes; a changed file appears within 1 s; near-zero idle CPU. Reason: Q15 (thousands of files), Q34.
- **Network Dashboard:** the app gets a status tile in the dashboard. Colin allows reading and editing the dashboard code if needed; large architecture changes are still asked first. Reason: Q35, Q35b.
- **Testing:** real memory folders may be read (read-only); live-update write tests use a fake folder I create, never real memory. Reason: R3-7.
- **Dashboard honesty:** a running "Dashboard problems" list in PROJECT_STATE.md and the final report. Reason: Q18.

## Round 4 additions
- **Snapshots:** kept 30 days, capped at 500 MB, oldest removed first; blurred with the same rules; stored in the app's own data folder, never in a watched folder. Reason: R4-1, R4-2.
- **Dashboard tile:** running status plus last change time, a launch button, and memory health (orphans, possible duplicates, warnings). Reason: R4-3.
- **Duplicate flags:** balanced sensitivity (more flags, some noise; Colin overrode my Strict recommendation). Reason: R4-4.
- **File colours:** memory notes by type; CLAUDE.md amber; settings/hooks/plugins cyan; skills violet; agents/roles magenta; other vault notes by project. Reason: R4-5.
- **Versions:** V1.x.x labels per build round, shown in the window and logged in [[Project Timeline]]. Reason: R4-6.
- **Look references:** Colin adds screenshots to `references/` before the design round. Reason: R4-7.
- **Home screen:** Claude memory folders first; the vault is a switchable source. Reason: R4-8.

## V1.3.0
- **Session transcripts:** the app now reads Claude Code's session transcripts (`~/.claude/projects`, sessions and subagents), locally and read-only, to show a bee per working agent. It takes only tool names, file paths, the working folder, times and whether a turn or tool ended; no text is kept, logged, shown or written. Replaces "Not session transcripts" under Sources. Reason: Colin asked for bees that follow the agents (2026-12-22).

## V1.5.0
- **MCP server:** `app/dist/mcp/server.js` answers Claude's questions about the vault (search, links, recent changes, problems, context cost) over stdio, read-only and without the window. Secrets are taken out before the text is searched, sensitive files are known by path only, and paths outside the vault are refused; the context cost gives only names and sizes of files in `~/.claude`. Colin registers it, the app never does. Reason: fewer tokens spent on looking things up (Colin, 2026-12-22).
- **One exception to read-only:** queuing fixes from the Problems view adds one line per task (up to 10 problems each, since V1.5.3 several tasks in one write) under New in `Claude/notes/Tasks.md` for the Debugger, after a confirm that shows every line. Only `app/src/main/core/task-queue.ts` may do this, and the guard test names it. It starts nothing. Reason: one-click fixes (Colin, 2026-12-22).

## V1.7.0
- **A second use of the one writer:** "Send to dashboard" on a queen's suggestion adds one line under New in `Claude/notes/Tasks.md` through `task-queue.ts`, after a confirm that shows it: fixes for the Debugger, tidy-ups as a General task (`[lane general]`) for the Vault Librarian, with the same atomic write and no-duplicate keys. It only queues. Suggestions come from fixed rules; only paths, item numbers and counts go into the words. "Later" and "Dismiss" are kept in the app's own localStorage. Reason: Colin asked for suggestions from her (2026-12-23).

## V1.7.1
- **The one delete (exception to view-only):** what lies strictly inside the vault-root `_to_delete/` can be sent to the Windows Recycle Bin, never deleted permanently. Only `app/src/main/core/trash-delete.ts` does it (the guard test names it); `_to_delete` itself, same-named folders elsewhere, links and junctions are refused, checked again at the moment of acting. It needs a confirm in the window (Cancel is the default) and a real click or key press that the main process sees itself; scripts, agents and the MCP server cannot trigger it. The log is `deleted-log.md` in The Hive's app data, not `Claude/Deleted Log.md`, which would need a new vault write path. Reason: Colin wants to remove what Claude is not able to delete (2026-12-23).

## V1.8.0
- **Reading usage numbers:** the Usage view reads all Claude Code session logs on this computer, read-only, in a worker thread. Of each record it keeps only the token numbers, message id, model, time and working folder, in memory, never message text or titles; nothing is written or sent. A message counts once by its id, subagents count in their session, a month is the local calendar month. Average = all sessions with a log here; the monthly ranking counts only this month's messages. Reason: Colin asked for real usage (2026-12-23).

## V1.8.3
- **Pictures:** still not read on their own; "Show picture" reads one file read-only (up to 12 MB) and hands it to the window as a `data:` URL shown in an `<img>`, so an SVG cannot run. Sensitive files stay hidden until unblurred. Reason: Colin asked for a preview on click (2026-12-23).
- **Suggestions:** the card in "Status now" replaces the bubble of V1.7.0-2; the map keeps only a marker. Reason: the pop-up lagged (2026-12-23).

## Known tensions to watch
- "More beautiful than Obsidian/Notion" is subjective: handled by the traits list and one early look review.
- Rich animation plus a 5,000-node graph: needs WebGL and a performance budget.
- Pattern-based blur will miss some sensitive text and over-blur harmless text.
- Claude memory partly lives on a server; the app only shows local files and says so.
