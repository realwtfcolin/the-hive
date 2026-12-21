---
title: Tweaks
tags: [file-and-folder-visualizer, tweaks]
updated: 2026-12-20
---

Part of [[File and Folder Visualizer]]

# TWEAKS: File and Folder Visualizer

**CURRENT ROUND: V0.5.0**

Rules: follow [[Token Efficiency Rules]]. Round contents, files and done-criteria live in `PLAN.md` section 10 (single source; do not copy them here). All items: role: Builder. Plan approved by Colin 2026-12-20 (A1-A5 and the idle-CPU split accepted).

## How to work
- Phase 1 (interview) and phase 2 (plan) are driven by `PROJECT_STATE.md`, not this file. Build rounds are added here after Colin approves `PLAN.md`.
- When rounds exist: do ONLY the CURRENT ROUND, in order; touch only what each item names; run the build and the round's real check; record real results in `TEST_LOG.md`; set CURRENT ROUND to the next round (or "none") and STOP. Do not commit.
- The app is read-only on the folders it visualizes. Never edit, move or delete files there.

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
| R12 | Visual polish (V0.12.0) | High (visual) |
| R13 | Network Dashboard tile (V0.13.0) | Medium; ask Colin before anything beyond a small addition |
| R14 | Packaging (V0.14.0) | Medium |
| R15 | Verification and report (V1.0.0) | Medium |

## V0.1.0: Scaffold and guards (R1)

**Recommended priority: Medium** (setup, many small files)

- **V0.1.0-1** (role: Builder). Do round R1 (Scaffold and guards) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. **needs Colin (parked 2026-12-20):** The Builder is blocked: V0.1.0-1 is still blocked, and I did not retry it. The build passed and the tests are written, but `npm test`, `npm run smoke` and the planted-writeFile check h
  - 2026-12-20 status: PARTIAL. Build passes and tests are written, but `npm test`, `npm run smoke` and the planted-writeFile check were denied in the session and never run. Re-run those three, then move this item to Done.
  - 2026-12-20 retry: still BLOCKED. `npm --prefix app test` was denied (no approval surface; plain `npm test` needs `cd app`, which the rules forbid). Colin must allow `npm test`/`npm run smoke` from `app/` or run them himself.

## V0.2.0: Sources and scanner (R2)

**Recommended priority: Medium**

- **V0.2.0-1** (role: Builder). Do round R2 (Sources and scanner) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. **needs Colin (parked 2026-12-20):** The Builder is blocked: Skill: none fit (blocked before any work started)

## V0.3.0: Parser and graph data (R3)

**Recommended priority: Medium**

- **V0.3.0-1** (role: Builder). Do round R3 (Parser and graph data) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. **needs Colin (parked 2026-12-20):** The Builder is blocked: Skill: none fit (blocked before the checks could run)
  - 2026-12-20 status: PARTIAL. Wrote `parser.ts`, `links.ts`, `graph-builder.ts` and `tests/unit/parser.test.ts`; `npm run build` passes. `npm test` was denied (no approval surface), so the fixtures and the real-memory-folder spot-check were never run. Run `npm test` from `app/`, then move this item to Done.

## V0.4.0: Watcher, changes, snapshots (R4)

**Recommended priority: Medium**

- **V0.4.0-1** (role: Builder). Do round R4 (Watcher, changes, snapshots) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. **needs Colin (parked 2026-12-20):** The Builder is blocked: Skill: none fit (blocked at the test step)
  - 2026-12-20 status: PARTIAL. Wrote `diff.ts`, `snapshots.ts`, `watcher.ts` and `tests/unit/watcher.test.ts` in `app/src/main/core` and `app/tests/unit`; `npm run build` passes. `npm test` was denied (no approval surface), so the fake-claude scenarios and retention test were never run. Run `npm test` from `app/`, then move this item to Done.

## V0.5.0: Design system and shell (R5)

**Recommended priority: High** (visual work; Art Director brief first)

- **V0.5.0-1** (role: Builder). Do round R5 (Design system and shell) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round.

## V0.6.0: The graph and LOOK REVIEW GATE (R6)

**Recommended priority: High** (visual; STOP after R6 and wait for Colin's OK on the look (A1))

- **V0.6.0-1** (role: Builder). Do round R6 (The graph and LOOK REVIEW GATE) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round. STOP after this round and wait for Colin's OK on the look.

## V0.7.0: Preview panel (R7)

**Recommended priority: Medium**

- **V0.7.0-1** (role: Builder). Do round R7 (Preview panel) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round.

## V0.8.0: Sensitive blur (R8)

**Recommended priority: Medium**

- **V0.8.0-1** (role: Builder). Do round R8 (Sensitive blur) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round.

## V0.9.0: Changes UI, diff, treemap (R9)

**Recommended priority: Medium**

- **V0.9.0-1** (role: Builder). Do round R9 (Changes UI, diff, treemap) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round.

## V0.10.0: Search, filters, duplicates (R10)

**Recommended priority: Medium**

- **V0.10.0-1** (role: Builder). Do round R10 (Search, filters, duplicates) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round.

## V0.11.0: Settings, accessibility, errors (R11)

**Recommended priority: Medium**

- **V0.11.0-1** (role: Builder). Do round R11 (Settings, accessibility, errors) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round.

## V0.12.0: Visual polish (R12)

**Recommended priority: High** (visual)

- **V0.12.0-1** (role: Builder). Do round R12 (Visual polish) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round.

## V0.13.0: Network Dashboard tile (R13)

**Recommended priority: Medium** (ask Colin before anything beyond a small addition)

- **V0.13.0-1** (role: Builder). Do round R13 (Network Dashboard tile) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round.

## V0.14.0: Packaging (R14)

**Recommended priority: Medium**

- **V0.14.0-1** (role: Builder). Do round R14 (Packaging) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round.

## V1.0.0: Verification and report (R15)

**Recommended priority: Medium**

- **V1.0.0-1** (role: Builder). Do round R15 (Verification and report) exactly as written in `PLAN.md` section 10; run the build and the round's real check, record real results in `TEST_LOG.md`, and do not start the next round.

## Done
