---
title: File and Folder Visualizer - Plan
tags: [file-and-folder-visualizer, plan]
updated: 2026-12-20
---

Part of [[File and Folder Visualizer]]

# PLAN: The Hive

**Status: DRAFT 1, then reviewed (see "Self-review log" at the end). Waiting for Colin's approval. No code exists.**
Every item traces to DECISIONS.md. Where I had to invent something, it is listed under "Assumptions for Colin to confirm".

## 1. What we are building

The Hive is a dark Windows desktop app (Electron) that watches Claude's memory folders and related files and shows them as: a clustered honeycomb link graph (centre), a file tree (left), a "Changed in the last 24 hours" strip, a preview panel (right), and a treemap view. It never writes to anything it watches. It is the first full test of the Network Dashboard.

**Success = DECISIONS.md "Failure test":** it must look and feel better than Obsidian, MindCorpus, AstraMind and Notion, judged on four traits (graph beauty, typography and spacing, motion and polish, colour and depth) with screenshots, plus the hard functional targets in section 8.

## 2. Architecture

Three layers in one Electron app:

1. **Main process (Node):** the only code that touches disk. Modules: `sources` (discover and classify), `scanner`, `parser`, `graph-builder`, `watcher`, `changes` (change detection, snapshots, diffs), `sensitive` (blur spans), `search-index`, `appdata` (the app's own storage), `dashboard-bridge` (status file for the Network Dashboard), `ipc`.
2. **Worker threads:** `layout-worker` (force layout for the graph) and `scan-worker` (parse files without blocking the UI). Results are cached in app data.
3. **Renderer (React + TypeScript + Vite):** panes, design system, and a WebGL graph (PixiJS). No Node access; it talks to main only through a small, typed preload API.

**Read-only guarantee (the most important rule), enforced four ways:**
- All access to watched folders goes through one module, `ro-fs`, which exposes only `readFile`, `readdir`, `stat`, `watch`, `open` (read flag). No write API is exported.
- A test greps `src/` and fails the build if any write-capable call (`writeFile`, `appendFile`, `unlink`, `rename`, `rm`, `mkdir`, `copyFile`, `createWriteStream`, `chmod`, `truncate`, `fs.open` with write flags) appears outside `appdata/`. `appdata/` refuses any path that is not inside the app's data folder.
- An integration test hashes a fake watched tree before and after a full session of every feature and requires identical hashes and timestamps.
- Real folders are only ever read, and this is proved by recording every file's size and modified time before and after each real-data test and requiring them to be identical (fake folders are proved by content hash).
"Open in default app" and "Reveal in Explorer" are the only actions that leave the app (`shell.openPath`, `shell.showItemInFolder`). The other program may edit; The Hive never does.

**Security and privacy:** `contextIsolation: true`, `nodeIntegration: false`, sandboxed renderer, strict Content-Security-Policy, **zero network requests** (a test blocks and asserts none), markdown rendered through a sanitizer, file contents never written to logs, sensitive text blurred before it reaches any DOM text node unless the user reveals it.

**App data location:** `%APPDATA%\The Hive\` (override with env `THE_HIVE_DATA_DIR`, used by every test so tests never touch the real data folder). Contents: `settings.json`, `baseline/` (last-seen text copies), `history/` (change events and diff snapshots), `layout-cache/`, `status.json` (dashboard heartbeat).

## 3. File structure (inside `Projects/File and Folder Visualizer/app/`)

```
app/
  package.json  tsconfig.json  vite.config.ts  electron-builder.yml
  src/
    main/            index.ts  window.ts  ipc.ts  menu.ts
    main/core/       ro-fs.ts  sources.ts  classify.ts  scanner.ts  parser.ts
                     links.ts  graph-builder.ts  watcher.ts  changes.ts
                     diff.ts  sensitive.ts  search-index.ts  duplicates.ts
                     appdata.ts  dashboard-bridge.ts  versions.ts
    main/workers/    scan-worker.ts  layout-worker.ts
    preload/         index.ts            (typed API surface only)
    renderer/
      app/           App.tsx  store.ts  shortcuts.ts
      design/        tokens.css  hex.ts  icons/ (custom line icon set)  fonts/
      panes/         Tree.tsx  Preview.tsx  Changed.tsx  Toolbar.tsx  Settings.tsx
      graph/         GraphView.tsx  render.ts  layout-client.ts  interactions.ts
      views/         Treemap.tsx  Compare.tsx  Diff.tsx
  tests/
    unit/  integration/  e2e/  perf/  fixtures/ (generator only, no real data)
  scripts/  make-fixtures.mjs  fake-claude.mjs (simulated writer)  make-shortcut.ps1
```
Each file stays under about 400 lines; every feature lives in its own module.

## 4. Technology choices and reasons

| Choice | Reason | Alternative rejected |
|---|---|---|
| Electron (matches Network Dashboard's Electron 45.x) | Decided Q33; same toolchain already working on this PC (Node 26, npm 11) | Tauri needs Rust; Edge app-mode is not a real app |
| TypeScript + React 19 + Vite 7 | Same stack as the dashboard, so the dashboard tile and code are familiar; types catch data-model mistakes | Plain JS: more silent bugs |
| PixiJS (WebGL) for the graph | Handles 5,000+ sprites at 30+ fps, custom shaders for glow, hex cells as sprites | SVG/Canvas 2D: too slow with glow at 5,000 nodes; sigma.js: less control of look |
| d3-force in a worker | Proven force layout, runs off the UI thread | Custom layout: avoidable risk |
| Fast file watching: Node `fs.watch` (recursive on Windows) with our own debounce; fall back to polling on error | No native dependency to compile; Windows supports recursive watch | chokidar: extra dependency, same underlying API |
| `markdown-it` + `DOMPurify` | Fast, safe rendering | Raw HTML injection: unsafe |
| `diff` (jsdiff) | Line and word diffs | Hand-written diff |
| Vitest (unit/integration), Playwright for Electron (e2e + screenshots), `axe-core` (accessibility) | Real runs, real screenshots | Manual-only testing |
| Fonts bundled locally (variable sans + mono) | No network, consistent look | Web fonts: violates zero-network |
| electron-builder "portable" like the dashboard | Same packaging path already proven | Installer: not chosen (Q35) |

All dependency versions are verified at install time in R1 and written to TEST_LOG.md; none is assumed to exist.

## 5. Features and where they are built

| Feature (from DECISIONS) | Round |
|---|---|
| Read-only guard, app data, no-network | R1 |
| Source discovery, classification, collapsed node_modules/.git | R2 |
| Parsing, wikilinks (by `name:` and file name), index edges, folder/type hubs | R3 |
| Live watch, change events, baseline, snapshots, diffs, retention cap | R4 |
| Design system, hex motif, tree, shell layout, project switcher | R5 |
| Clustered WebGL graph, glow, edge filters, neighbours focus | R6 (**look review gate**) |
| Preview panel, backlinks, open/reveal | R7 |
| Sensitive blur everywhere, manual toggles, reveal-all | R8 |
| Changed-24h strip, glow/fade wiring, diff view, treemap | R9 |
| Search, filters, sort, Ctrl+K, duplicates, compare, orphans | R10 |
| Settings, accessibility, error states, local-only note, window memory | R11 |
| Honeycomb map of the whole vault (replaces Visual polish) | R12 |
| One merged honeycomb: no lines, Tetris packing, dividers, colour by project | R12b |
| Network Dashboard tile and launch button | R13 |
| Packaging, shortcut, version labels | R14 |
| Full verification, performance report, honest dashboard report | R15 |

## 6. Data model

All ids are stable hashes of the absolute path (lower-cased on Windows).

- **Source** `{ id, label, rootPath, kind: memory | claude-md | settings | skills | agents | plugins | vault, project?, available }`
- **Node** `{ id, sourceId, relPath, absPath, kind: file | folder | collapsed, ext, size, mtimeMs, birthMs, fileClass: memory-index | memory-note | claude-md | settings | skill | agent | vault-note | other, memoryType?: user | feedback | project | reference, scope?, title, name?, description?, frontmatterOk, outLinks[], sensitiveCount, flags[], contentHash }`
- **Edge** `{ from, to, kind: wikilink | index | folder-hub | type-hub, ambiguous? }`. Folder and type connections use hub nodes (one hub per folder and per type), **not** pairwise edges, because pairwise edges for 1,000 notes would create 500,000 lines.
- **ChangeEvent** `{ id, ts, nodeId, kind: created | modified | deleted | renamed, beforeHash?, afterHash?, snapshotId?, via: live | startup-compare }`
- **Snapshot** `{ id, nodeId, ts, bytes, blurred spans metadata }` stored under `history/`.
- **Settings** `{ sources[], motion: full | reduced, fontScale, blurRules, sensitiveFiles[], revealAll, duplicateSensitivity, homeScope }`
- **Status (for the dashboard)** `{ running, pid, version, lastChangeTs, health: { orphans, possibleDuplicates, warnings } }`

Memory-file facts verified read-only on this PC (2026-12-20): each project memory folder is `~/.claude/projects/<encoded-path>/memory/` with a `MEMORY.md` index (a plain bullet list of `[name](file.md) - description`, no frontmatter) and note files with frontmatter `name`, `description`, `type`, and sometimes `scope`; notes link each other as `[[name]]`. Three folders exist today (vault, Network Dashboard, Clip N Farm).

## 7. Edge cases (each gets a test)

Missing/renamed watched folder; folder appears later (new project); permission denied; file locked or half-written (read retried until stable); empty file; huge file (first 256 KB only, marked truncated); binary file; BOM and CRLF; non-UTF-8 text; frontmatter missing, broken YAML, or duplicated keys; `[[name]]` matching two files (marked ambiguous, resolved to the nearest and shown as a warning); links to missing notes (shown as dangling ghost links, not nodes); link cycles; very long filenames and paths over 260 characters; Unicode and emoji names; symlinks/junctions (not followed, shown as a link icon, prevents loops); files renamed (detected as delete+create with matching hash); a burst of 500 changes (batched into one update); the system clock changing; two Hive windows (second launch focuses the first); app killed mid-write of its own data (writes are atomic via temp file + rename inside app data only); disk full in app data (feature degrades, never crashes); 20,000-file vault.

## 8. Test plan

Rule: nothing is called working until it has been run and the real output is in TEST_LOG.md.

- **Unit (Vitest):** parser, wikilink resolution, classifier, hub-edge builder, sensitive detector (positive and negative cases, including false-positive rate on real notes reported honestly), diff, duplicate scorer, retention cap, version labels.
- **Static:** the read-only grep test; a no-network test; CSP present.
- **Integration (fake folders only):** `fake-claude.mjs` writes, edits, partially writes, renames and deletes files in a fake memory folder while the app runs; assertions on events and timing (a change shows within 1 s; no events for unchanged content; no double events). Tree hash proves read-only.
- **Real-data smoke (read-only):** scan the three real memory folders and the vault; record counts, parse warnings, and OS mtimes before and after (must be equal).
- **Performance (scripted, numbers recorded):** fixtures of 1,000, 5,000 and 20,000 files; first usable screen under 2 s at 5,000; graph at 5,000 nodes 30+ fps while panning (frame-time capture); changed file visible within 1 s; idle CPU measured over 60 s in two states: window hidden/unfocused (target near 0%) and focused with ambient motion (target at most 3% of one core; see Self-review log item 1).
- **E2E (Playwright for Electron):** launch, switch project, select node, preview, blur, reveal, search, Ctrl+K, filters, diff, treemap, settings, keyboard-only navigation, reduce-motion.
- **Accessibility:** `axe-core` run, contrast ratios computed from design tokens, keyboard path through every pane, colour never the only signal (shape/label checks).
- **Visual:** Playwright screenshots at 1080p and 1440p per major view, saved to `tests/screenshots/`, compared with `references/`, scored against the four traits.
- **Failure injection:** delete watched folder while open, lock a file, corrupt `settings.json` in app data, fill app-data quota, kill the app and relaunch.

## 9. Known risks

1. **Subjective success bar** (beautiful). Mitigation: traits checklist, references, one early look review (R6). Real risk remains that the first look misses; budget R12 for repair.
2. **Rich motion vs idle CPU** (see review log).
3. **Graph readability at thousands of nodes:** clustering must really work; fallback is neighbours-only mode.
4. **Sensitive detection is imperfect:** false negatives leak text on screen, false positives blur harmless text. Reported honestly, with manual toggles and a visible "detection is pattern-based" note in settings.
5. **Server-side memory not visible:** the app shows a permanent local-only note.
6. **Windows file watching quirks:** recursive watch can drop events under bursts; mitigated by a periodic cheap rescan (mtime+size) every 30 s.
7. **Editing the Network Dashboard** could break it. Mitigation: R13 starts with a backup (`.bak-` file like the vault does), minimal change, run the dashboard's own checks, ask before any large architecture change.
8. **Tooling in this environment:** builds run from a Claude session; packaged output and `%APPDATA%` behaviour must be tested from a normal shell. Tests use `THE_HIVE_DATA_DIR` to avoid the problem.
9. **Dependencies unverified until R1:** names and versions above are my plan, not yet installed.
10. **Dashboard queue fit:** the dashboard queues rounds from `TWEAKS.md`; unknown whether it can pause a round for a human gate (R6). Logged as a dashboard problem if it cannot.

## 10. Build rounds (queued one at a time; each ends with TEST_LOG.md entries and PROJECT_STATE.md update)

Version label per round: V0.R.0 (R6 = V0.6.0); the final verified build is V1.0.0. Every round: re-read PROJECT_STATE.md, run the build once and the round's checks, fix failures before ending, stop. No commits unless asked.

**R1: Scaffold and guards (V0.1.0).** Create `app/`, install dependencies, Electron window with dark base, typed preload, `appdata`, `ro-fs`, version label, the read-only grep test, no-network test, CSP, test runner wiring, fixtures generator, `fake-claude.mjs`. *Done when:* `npm test` passes; app launches and shows "The Hive V0.1.0"; the grep test demonstrably fails when I plant a `writeFile` outside appdata (shown, then removed); versions installed are recorded.

**R2: Sources and scanner (V0.2.0).** Discover memory folders (auto, with project switcher data), CLAUDE.md files, settings, skills, agents, plugins/hooks, the vault; classify; collapsed node for `node_modules`/`.git` with count; scanner streams results. *Done when:* real-data smoke finds the 3 memory folders and their notes; the 5,000-file fixture scans so the first batch arrives under 2 s; 20,000-file fixture completes without freezing the UI; counts match an independent `ls` count.

**R3: Parser and graph data (V0.3.0).** Frontmatter, `[[links]]` (name, file name, path, alias, heading), index (`MEMORY.md`) edges parsed from both `[name](file.md)` and `[[name]]` syntax, folder and type hubs, ambiguity and dangling links. *Done when:* on the real memory folders every `[[x]]` is resolved or reported with a reason; all edge-case fixtures pass; a spot-check of 10 real notes matches by hand.

**R4: Watcher, changes, snapshots (V0.4.0).** Live watch with debounce and stable-read, 30 s safety rescan, baseline store, change events, diffs, 30-day / 500 MB retention, startup comparison against baseline. *Done when:* the fake-claude scenarios (create, edit, partial write, rename, delete, burst of 500) produce correct events within 1 s; no events for unchanged content; retention test evicts oldest first; tree hash unchanged.

**R5: Design system and shell (V0.5.0).** Tokens (amber hero + neon spectrum on near-black), bundled fonts, custom line icon set, hex motif, layout (tree, centre, Changed strip, preview shell), project switcher, virtualized tree on real data, window state memory. *Done when:* app shows real data in the tree at 5,000 files without jank; screenshots captured; contrast ratios of tokens computed and recorded.

**R6: The graph (V0.6.0) and LOOK REVIEW GATE.** PixiJS clustered hex graph, worker layout with cache, expand on click, neighbours focus, glow, per-kind edge colours and filters, ambient motion with reduce-motion. *Done when:* 5,000-node fixture holds 30+ fps while panning (numbers recorded); real memory data renders readably; screenshots saved. **Then the build stops and waits for Colin's OK on the look** (Colin's R3-10 decision). I fix what Colin dislikes before R7.

**R7: Preview panel (V0.7.0).** Rendered markdown, frontmatter chips, raw toggle, clickable links, backlinks, metadata, open/reveal buttons, images/binary as icon plus metadata. *Done when:* e2e covers each control; sanitizer test with a hostile note passes; open/reveal verified on a fake file.

**R8: Sensitive blur (V0.8.0).** Detector, per-file toggles, global reveal-all, blur in preview, graph labels, search results, diffs, snapshots. *Done when:* a fixture of known secrets is fully blurred in every surface (checked in the DOM text, not just visually); false-positive rate on real notes is measured and reported; manual toggle persists.

**R9: Changes UI, diff, treemap (V0.9.0).** Changed-24h strip, glow then fade, diff view, treemap (size-weighted hex-styled), startup "changed by mtime, no diff available" labelling. *Done when:* live changes from fake-claude appear and fade; diff matches the actual edit; treemap rect areas are proportional to size (tested).

**R10: Search, filters, duplicates (V0.10.0).** Full-text index, filters (project, type, changed recently, orphans, sensitive), sort, Ctrl+K, balanced duplicate heuristics, side-by-side compare. *Done when:* search returns results under 100 ms at 5,000 files; known duplicate pairs in a fixture are flagged and unrelated pairs are not; orphan count matches the graph.

**R11: Settings, accessibility, errors (V0.11.0).** Settings screen, keyboard navigation, font scale, reduce-motion, error states, permanent local-only note, single-instance lock. *Done when:* axe-core has no serious violations; a keyboard-only run reaches every pane; each failure-injection case ends in a clear message, not a crash.

**R12: Honeycomb redesign (V0.12.0)** (replaces Visual polish after Colin's R6 look review). Whole-vault honeycomb map, depth shading, click = zoom + note panel, fixed left tree, no top bar, one shared version. Full spec and done-when: `TWEAKS.md` V0.12.0.

**R12b: Honeycomb merge (V0.12.1)** (Colin's feedback on the R12 build, 2026-12-21). No connector lines; combs Tetris-pack into ONE continuous honeycomb (any orientation, no gaps); thicker dividers between folder sections; hover or click highlights a whole section; colour by project with a legend and depth shading kept inside each colour. Full spec and done-when: `TWEAKS.md` V0.12.1.

**R13: Network Dashboard tile (V0.13.0).** The Hive writes `status.json`; the dashboard shows running state, last change time, memory health and a launch button. Back up edited dashboard files first; minimal change; ask Colin before anything beyond a small, self-contained addition. *Done when:* the dashboard shows the tile with correct live values (screenshot) and the launch button starts The Hive; the dashboard's own checks still pass.

**R14: Packaging (V0.14.0).** Portable build, desktop shortcut script, version shown in window, Timeline entry. *Done when:* the packaged exe starts from the shortcut on a clean user data folder and from the real one.

**R15: Verification and report (V1.0.0).** Full test suite, full performance run, real-data smoke, failure injection, trait scorecard, final honest report including "Dashboard problems". *Done when:* every DECISIONS.md line is marked verified or honestly marked not met in TEST_LOG.md.

## 11. Assumptions for Colin to confirm

- **A1.** The look-review gate comes after R6 (shell plus graph), not after the very first visual round (R5), because the graph is the main look. 
- **A2.** To diff the first edit after a restart, the app keeps a "baseline" copy of small text files (up to 256 KB each, up to 300 MB total, separate from the 500 MB history cap) in its own data folder. Blur rules apply when displayed. If you do not want copies of your notes stored, say so; diffs would then work only for files seen changing while the app is open.
- **A3.** Window title and icon: "The Hive" with a honeycomb hex icon I design.
- **A4.** Version labels run V0.R.0 during the build and V1.0.0 on final verification.
- **A5.** Fonts are bundled open-licence fonts; I will name and check the licences in R5.

## Self-review log

Review done after writing draft 1, reading it against DECISIONS.md and INTERVIEW.md. Problems found and what I changed:

1. **Conflict: rich animation (Q23) vs near-zero idle CPU (Q34).** A constantly floating graph cannot also idle near 0%. Fix: idle CPU target is split: window hidden, minimised or unfocused = near 0% (rendering fully paused); focused with ambient motion = at most 3% of one core on this PC, with a 20 fps cap while nothing is interacting, and 60 fps during interaction. Section 8 now measures both states. Colin should confirm this reading of "near-zero".
2. **Gap: DECISIONS says "changed in the last 24 hours" but a freshly started app has no event history.** Fix: R9 labels startup items as "changed (file time), no diff available" unless a baseline exists (A2).
3. **Gap vs Q17:** persistent baseline copies go beyond what Colin approved. Fix: A2 added as an explicit assumption with a "no" option.
4. **Design error: folder/type "same X" connections as pairwise edges would explode.** Fix: hub nodes (section 6).
5. **Weak read-only item:** my run-time self-check line was muddled. Fix intent: real folders are only read, and proved by comparing OS-reported mtimes before and after (R2 smoke, R15); fake folders are proved by content hash. The muddled bullet in section 2 has been rewritten.
6. **Missing: heading/alias/path wikilinks and `MEMORY.md` index syntax.** The real index uses `[name](file.md)` markdown-link style, not wikilinks, while Colin chose "listed together in an index file" as a connection: R3 now parses both syntaxes in `MEMORY.md`.
7. **Risk missed: running from a Claude session can virtualise `%APPDATA%`.** Added as risk 8 with the `THE_HIVE_DATA_DIR` mitigation.
8. **Gate mechanics:** R6's pause may not fit the dashboard queue. Added as risk 10 and a dashboard-problems entry if confirmed.
9. **Scope check against the brief:** viewer only, read-only, folder-first, honest dashboard report, state files updated each round: all present. No code before approval: true.
10. **Unverified claims:** package names and versions, Windows recursive `fs.watch` behaviour under bursts, and PixiJS hitting 30 fps at 5,000 nodes with glow are expectations, not facts. They are tested in R1, R4 and R6, and the plan says so (risk 9, 6, 1).
