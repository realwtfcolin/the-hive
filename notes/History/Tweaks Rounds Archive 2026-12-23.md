---
title: Tweaks Rounds Archive 2026-12-23
tags: [history, archive]
updated: 2026-12-23
---

# Tweaks Rounds Archive 2026-12-23

Part of [[The Hive]] and [[History Index]]. Finished rounds (Done or replaced) moved word for word out of TWEAKS.md by queue-archive.mjs.

## V1.7.1: Delete inside `_to_delete` (the one exception to view-only)

**Recommended priority: High care** (first delete The Hive can do). Colin, 2026-12-23, chat: "I want one exception, which is the ability to delete the to delete folder content ... to delete files that Claude isn't able to delete. I'm able to do it." Everything else stays view-only. Do not commit. NEVER run a delete against the real vault while building or testing: temp fixtures only.

- **V1.7.1-1** (role: Builder). One small module in `main/core` that removes a file or folder only when it is strictly inside the vault-root `_to_delete/` folder (never `_to_delete` itself, never a same-named folder elsewhere). Send it to the Windows Recycle Bin (`shell.trashItem`), never a permanent delete. Check the real path at the moment of acting: refuse links and junctions that lead outside, `..`, other drives, and anything that changed to a link. It is the only delete in the app: extend the read-only guard test to allow exactly this file and fail on any other delete, move or write. The MCP server, agents, scripts and the renderer by itself can never trigger it: only a person's click in the window followed by the confirm.
- **V1.7.1-2** (role: Builder). In the tree, map and preview, items inside `_to_delete` (only those) get "Delete", plus "Empty _to_delete" on the folder itself (removes its contents, keeps the folder). A confirm names what goes, with the file and folder counts and total size, and says it goes to the Recycle Bin; the safe button is the default. Multi-item failures are reported per item. Add one line to `Claude/Deleted Log.md` only if that log's writer already allows it without a new write path in The Hive; otherwise keep a log in The Hive's own app data.
  - **Done when:** tests prove deletes work inside a fixture `_to_delete` and are refused for every outside case above (including a junction and `_to_delete` itself); `npm --prefix app test`, `npm --prefix app run build` and `npm --prefix app run smoke` (alone) pass; smoke screenshots show the button and the confirm without confirming on the real vault; `app/package.json` version is 1.7.1; `DECISIONS.md` records the exception; results in `TEST_LOG.md`.
