---
title: Tweaks Rounds Archive 2026-12-21
tags: [history, archive]
updated: 2026-12-21
---

# Tweaks Rounds Archive 2026-12-21

Part of [[The Hive]] and [[History Index]]. Finished rounds (Done, replaced, or parked and handed on) moved word for word out of TWEAKS.md by queue-archive.mjs.

## V0.1.0: Scaffold and guards (R1)

**Recommended priority: Medium** (setup, many small files)

- **V0.1.0-1** (role: Builder). Do round R1 (Scaffold and guards) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round.
  - Moved to Done 2026-12-20.

## V0.2.0: Sources and scanner (R2)

**Recommended priority: Medium**

- **V0.2.0-1** (role: Builder). Do round R2 (Sources and scanner) exactly as written in `PLAN.md` section 10; run the build with `npm --prefix app run build` and the tests with `npm --prefix app test` (the only allowed forms), record real results in `TEST_LOG.md`, move this item to Done when finished, and do not start the next round.
  - 2026-12-20 status: PARTIAL. Wrote `core/sources.ts`, `core/scanner.ts`, `tests/unit/scanner.test.ts`; build and the 5 new tests pass (5,000-file first batch under 2 s, counts match, 20,000 completes). Not done: UI-freeze check, real-data smoke on the memory folders, mtime read-only check (no app run). See `TEST_LOG.md` R2.

## V0.6.0: The graph and LOOK REVIEW GATE (R6)

**Recommended priority: High** (visual; STOP after R6 and wait for Colin's OK on the look (A1))

- **V0.6.0-1** (role: Builder). Do round R6 (The graph and LOOK REVIEW GATE) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. STOP after this round and wait for Colin's OK on the look. Command form: run the build only as `npm --prefix app run build` (and tests as `npm --prefix app test`); both are allowed (Permissions.md), plain `npm run build` is denied here because `package.json` is in `app/`. `pixi.js` and `d3-force` must be installed first (needs Colin's OK, see Handoffs). **needs Colin (parked 2026-12-20):** Two blockers. (1) The Builder's build and test commands: allowed for The Hive on 2026-12-20, fixed. (2) The graph needs `pixi.js` and `d3-force`, which are not in `app/package.json`; installing a dependency is always its own ask to Colin (Debugger note, Handoffs). Approve the install, then Re-queue.
  - 2026-12-20 status: BLOCKED before any code. `npm run build` was denied (no approval surface; the only `package.json` is in `app/`). Also `pixi.js` and `d3-force`, which PLAN.md names for R6, are not installed in `app/node_modules`. The 5,000-node fps check and screenshots need the app to run. Colin: allow `npm install pixi.js d3-force` and `npm run build`/`npm run smoke` from `app/` (and build R5 first), then re-queue R6.

## V0.8.0: Sensitive blur (R8)

**Recommended priority: Medium**

- **V0.8.0-1** (role: Builder). Do round R8 (Sensitive blur) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. Command form: run the build only as `npm --prefix app run build` and tests only as `npm --prefix app test` (both allowed, Permissions.md); plain `npm test` is denied. The R8 code is already written and builds: only run the tests, record the real results in `TEST_LOG.md` R8, and move this item to Done. Do not rewrite the code. **needs Colin (parked 2026-12-20):** The Builder made no code changes and the item is still not in Done. It said: - **Result:** `npm --prefix app test` gave 63 pass and 1 fail. The failing test is `sensitive.test.ts` "finds every known secret": the detector doesn't catch `S3cr3tDbPassw0rd`.
  - 2026-12-20 status: FAILED CHECK. `npm --prefix app test` ran: 63 pass, 1 fail (`sensitive.test.ts` "finds every known secret": `S3cr3tDbPassw0rd` not detected). Needs a Debugger fix of the detector in `panes/sensitive.ts`; not retried, code unchanged. See `TEST_LOG.md` R8. Graph/search/diff/snapshot surfaces must use `<Redact>` when built.

## V0.11.0: Settings, accessibility, errors (R11)

**Recommended priority: Medium**

- **V0.11.0-1** (role: Builder). Do round R11 (Settings, accessibility, errors) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. **needs Colin (parked 2026-12-20):** Review check failed for V0.11.0: NEEDS-FIX: V0.11.0-1 is not in Done. It is still in Pending, marked PARTIAL.
  - 2026-12-20 status: PARTIAL. Built: Settings dialog (text size, reduce motion, permanent local-only note), settings applied at startup, per-pane ErrorBoundary, skip link and focus outlines, single-instance lock. `npm run build` passes. NOT done: axe-core is not installed (no new dependency allowed), so no axe run; no keyboard-only run or failure-injection run (no app launch/e2e in this session). Run those from `app/`, then move to Done.

## V0.13.0: Network Dashboard tile (R13)

**Recommended priority: Medium** (ask Colin before anything beyond a small addition)

- **V0.13.0-1** (role: Builder). Do round R13 (Network Dashboard tile) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. **needs Colin (parked 2026-12-20):** The Builder made no code changes and the item is still not in Done.
  - 2026-12-20 status: PARTIAL. Hive side written: `app/src/main/dashboard-bridge.ts` (status.json heartbeat: running, version, pid, lastChangeAt, health left null until wired) hooked in `index.ts`. NOT done: build was denied (no approval surface), so unchecked; no Network Dashboard tile or launch button (separate project with a large React/IPC app, needs Colin's OK per the round rule); `noteChange`/`setHealth` not yet called by the watcher/search; no screenshot. Run `npm run build` from `app/`, then decide on the dashboard edit.
  - 2026-12-20 re-check: `npm --prefix app run build` PASS (0.12.1, CONTRAST OK 36 pairs), so the Hive side compiles. Still NOT done: the Network Dashboard tile and launch button (edit to the separate Network Dashboard project; PLAN.md says ask Colin before anything beyond a small addition) and no screenshot. Blocked on Colin's OK for that dashboard edit.

## V0.14.0: Packaging (R14)

**Recommended priority: Medium**

- **V0.14.0-1** (role: Builder). Do round R14 (Packaging) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. Packager is decided: `PLAN.md` names `electron-builder` ("portable", like the dashboard; Q35, file `app/electron-builder.yml`), so adding it as a devDependency is allowed by the spec. Add it, write `electron-builder.yml`, a `package` script and the shortcut script; if `npm install` itself is denied, park with that exact command named. **needs Colin (parked 2026-12-20):** The Builder is blocked: - **Blocked on:** allowing `npm --prefix app install`.
  - 2026-12-20 status: PARTIAL. Written: `app/electron-builder.yml` (portable, output `app/release`), `package` and `shortcut` scripts, `app/scripts/make-shortcut.mjs` (Desktop "The Hive.lnk"), `electron-builder` devDependency in `package.json`, version 0.14.0. `npm --prefix app run build` PASS (0.14.0, CONTRAST OK 36 pairs). **needs Colin:** `npm --prefix app install` was denied (no approval surface), so electron-builder is not installed; the package, shortcut and clean/real user-data start checks are not run. Command to allow: `npm --prefix app install`.

## V1.0.0: Verification and report (R15)

**Recommended priority: Medium**

- **V1.0.0-1** (role: Builder). Do round R15 (Verification and report) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. Command forms (package.json is only in `app/`, `cd` is forbidden): use exactly `npm --prefix app run build`, `npm --prefix app test`, `npm --prefix app run smoke`; never plain `npm run build` or `npm test`. Record real results in `TEST_LOG.md`, and mark honestly "not met" any line a denied command or the unfinished R13/R14 items (dashboard tile, packaging) leave unverified; do not stop with no change. **needs Colin (parked 2026-12-20):** The Builder is blocked: - R14, packaging, is blocked because `npm --prefix app install` was denied, so `electron-builder` is missing.
  - 2026-12-20 status: DONE (report written, V1.0.0 NOT release-ready). Build PASS; tests 59 pass/4 fail; smoke FAILED (hover/click/select/Escape). Unmet lines listed in `TEST_LOG.md` R15.

## V0.1.0: Scaffold and guards (R1)

**Recommended priority: Medium** (setup, many small files)

- **V0.1.0-1** (role: Builder). Do round R1 (Scaffold and guards) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round.
  - Moved to Done 2026-12-20.

## V0.1.0: Scaffold and guards (R1)

**Recommended priority: Medium** (setup, many small files)

- **V0.1.0-1** (role: Builder). Do round R1 (Scaffold and guards) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round.
  - Moved to Done 2026-12-20.

## V0.2.0: Sources and scanner (R2)

**Recommended priority: Medium**

- **V0.2.0-1** (role: Builder). Do round R2 (Sources and scanner) exactly as written in `PLAN.md` section 10; run the build with `npm --prefix app run build` and the tests with `npm --prefix app test` (the only allowed forms), record real results in `TEST_LOG.md`, move this item to Done when finished, and do not start the next round. Removed (Colin 2026-12-21).
  - 2026-12-20 status: PARTIAL. Wrote `core/sources.ts`, `core/scanner.ts`, `tests/unit/scanner.test.ts`; build and the 5 new tests pass (5,000-file first batch under 2 s, counts match, 20,000 completes). Not done: UI-freeze check, real-data smoke on the memory folders, mtime read-only check (no app run). See `TEST_LOG.md` R2.
  - 2026-12-21 re-check: build PASS, tests 65/65 PASS, smoke scans the real vault (967 files, 34 ms) but 3 R12 click checks fail (not R2). Still not met: UI-freeze check on the 20,000 fixture, 3-memory-folder smoke, mtime read-only comparison (need an app run). Left open; not retried.

## V0.13.0: Network Dashboard tile (R13)

**Recommended priority: Medium** (ask Colin before anything beyond a small addition)

- **V0.13.0-1** (role: Builder). Do round R13 (Network Dashboard tile) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. **needs Colin (parked 2026-12-20):** The Builder made no code changes and the item is still not in Done. Removed (Colin 2026-12-21).
  - 2026-12-20 status: PARTIAL. Hive side written: `app/src/main/dashboard-bridge.ts` (status.json heartbeat: running, version, pid, lastChangeAt, health left null until wired) hooked in `index.ts`. NOT done: build was denied (no approval surface), so unchecked; no Network Dashboard tile or launch button (separate project with a large React/IPC app, needs Colin's OK per the round rule); `noteChange`/`setHealth` not yet called by the watcher/search; no screenshot. Run `npm run build` from `app/`, then decide on the dashboard edit.
  - 2026-12-20 re-check: `npm --prefix app run build` PASS (0.12.1, CONTRAST OK 36 pairs), so the Hive side compiles. Still NOT done: the Network Dashboard tile and launch button (edit to the separate Network Dashboard project; PLAN.md says ask Colin before anything beyond a small addition) and no screenshot. Blocked on Colin's OK for that dashboard edit.

## V0.14.0: Packaging (R14)

**Recommended priority: Medium**

- **V0.14.0-1** (role: Builder). Do round R14 (Packaging) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. Packager is decided: `PLAN.md` names `electron-builder` ("portable", like the dashboard; Q35, file `app/electron-builder.yml`), so adding it as a devDependency is allowed by the spec. Add it, write `electron-builder.yml`, a `package` script and the shortcut script; if `npm install` itself is denied, park with that exact command named. Colin allowed `npm --prefix app install` (The Hive, electron-builder only) on 2026-12-21; see `Claude/Permissions.md`. Re-queued 2026-12-21: Colin ran `npm --prefix app install` himself and it succeeded (electron-builder is installed), so do NOT run install again; start at the package script and the shortcut script. **needs Colin (parked 2026-12-21):** The Builder is blocked: V0.14.0-1 (R14 Packaging) is blocked, and I left it open in Pending. `npm --prefix app run package` was denied because the session has no approval surface. Removed (Colin 2026-12-21).
  - 2026-12-20 status: PARTIAL. Written: `app/electron-builder.yml` (portable, output `app/release`), `package` and `shortcut` scripts, `app/scripts/make-shortcut.mjs` (Desktop "The Hive.lnk"), `electron-builder` devDependency in `package.json`, version 0.14.0. `npm --prefix app run build` PASS (0.14.0, CONTRAST OK 36 pairs). **needs Colin:** `npm --prefix app install` was denied (no approval surface), so electron-builder is not installed; the package, shortcut and clean/real user-data start checks are not run. Command to allow: `npm --prefix app install`.

  - 2026-12-21 status: BLOCKED at the package step. electron-builder is installed; scripts and yml already written; `npm --prefix app run build` PASS (0.14.0, CONTRAST OK 36 pairs). `npm --prefix app run package` was denied (no approval surface), so no portable exe, no shortcut run, no clean/real user-data start check. Command to allow: `npm --prefix app run package` (then `npm --prefix app run shortcut`). Not retried.

## V1.0.0: Verification and report (R15)

**Recommended priority: Medium**

- **V1.0.0-1** (role: Builder). Do round R15 (Verification and report) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. Command forms (package.json is only in `app/`, `cd` is forbidden): use exactly `npm --prefix app run build`, `npm --prefix app test`, `npm --prefix app run smoke`; never plain `npm run build` or `npm test`. Record real results in `TEST_LOG.md`, and mark honestly "not met" any line a denied command or the unfinished R13/R14 items (dashboard tile, packaging) leave unverified; do not stop with no change. **needs Colin (parked 2026-12-20):** The Builder is blocked: - R14, packaging, is blocked because `npm --prefix app install` was denied, so `electron-builder` is missing. Removed (Colin 2026-12-21).
  - 2026-12-20 status: DONE (report written, V1.0.0 NOT release-ready). Build PASS; tests 59 pass/4 fail; smoke FAILED (hover/click/select/Escape). Unmet lines listed in `TEST_LOG.md` R15.

## V0.6.0: The graph and LOOK REVIEW GATE (R6)

**Recommended priority: High** (visual; STOP after R6 and wait for Colin's OK on the look (A1))

- **V0.6.0-1** (role: Builder). Do round R6 (The graph and LOOK REVIEW GATE) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. STOP after this round and wait for Colin's OK on the look. Command form: run the build only as `npm --prefix app run build` (and tests as `npm --prefix app test`); both are allowed (Permissions.md), plain `npm run build` is denied here because `package.json` is in `app/`. `pixi.js` and `d3-force` must be installed first (needs Colin's OK, see Handoffs).
  - 2026-12-20 status: BLOCKED before any code. `npm run build` was denied (no approval surface; the only `package.json` is in `app/`). Also `pixi.js` and `d3-force`, which PLAN.md names for R6, are not installed in `app/node_modules`. The 5,000-node fps check and screenshots need the app to run. Colin: allow `npm install pixi.js d3-force` and `npm run build`/`npm run smoke` from `app/` (and build R5 first), then re-queue R6.
  - Done (Builder 2026-12-21): already built, superseded. Colin's R6 look review is done (PLAN.md R12 note) and the graph view was replaced by the canvas honeycomb map (R12/R12b, `app/src/renderer/panes/HoneycombMap.tsx`, both in Done). The PixiJS/d3-force graph is no longer wanted; nothing built, blocker not re-tried.
