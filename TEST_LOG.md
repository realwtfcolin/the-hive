---
title: The Hive - Test Log
tags: [project, tests]
updated: 2026-12-20
---

# TEST_LOG

Part of [[The Hive]]

What was tested and the real results.

## R1 (V0.1.0), 2026-12-20
- `npm run build` (typecheck + main + preload + UI): PASS after adding `src/renderer/env.d.ts` (fixes TS2882 on the `tokens.css` import). Output: dist/main/index.js 5.8kb, renderer 219 kB JS.
- Tests written (`tests/unit/guard.test.ts`, `tests/unit/appdata.test.ts`): write-call grep guard with detector self-test, ro-fs has no write API, appdata path escape and atomic write, BOM/truncate read, net-guard URLs, CSP `connect-src 'none'`, version label.
- **NOT RUN:** `npm test`, `npm run smoke` (app launch), and the planted-`writeFile` demonstration. The session denied these commands (no approval surface), so there is no real result for them. R1 is not verified.
- Installed versions (from package.json ranges, not confirmed against installed): electron ^45.8.2, vite ^8.4.4, vitest ^5.1.2, typescript ^7.1.2, react ^19.3.1.

## R4 (V0.4.0), 2026-12-20
- Wrote `src/main/core/diff.ts`, `snapshots.ts` (snapshots, baseline, 30-day / 500 MB retention), `watcher.ts` (debounce, stable-read, 30 s rescan, rename pairing, startup comparison) and `tests/unit/watcher.test.ts` (fake-claude create/edit/partial/rename/delete/burst-500, no-event-on-touch, rescan, startup baseline, tree hash, retention order).
- `npm run build`: PASS (typecheck, main, UI).
- **NOT RUN:** `npm test`. The session denied it (no approval surface), so the fake-claude timing checks and retention test have no real result. R4 is not verified.
