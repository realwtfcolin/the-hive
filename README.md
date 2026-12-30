# The Hive

A dark Windows desktop app that shows Claude's memory (memory folders, `CLAUDE.md`, settings, skills, agents and this vault) as a file tree and a honeycomb map in a beehive. It is made to stay open and update as files change. It works on local files only.

## What you see
- **File tree** on the left, **preview** on the right.
- **Hexes:** the honeycomb map, one group of cells per project. Bees show the Claude agents that are working.
- **Heat map:** which files and folders changed most.
- **Usage:** token use, read from the Claude Code session logs on this computer.
- **Problems:** things to fix, such as broken links.
- **Status now** and the queen's suggestions.
- **Settings:** General (including the top folder) and Sound.

## What it can write
It is a viewer. The only changes it makes to the watched folders are ones you confirm:
- Queuing a fix or suggestion adds lines to `Claude/notes/Tasks.md`.
- Deleting from the vault's `_to_delete/` folder sends the item to the Windows Recycle Bin.

## Install, run, test
You need Windows and Node.js. Run these from `app/`:

| Command | What it does |
| --- | --- |
| `npm install` | install the dependencies |
| `npm run build` | type check, build, contrast check, icon |
| `npm start` | open the app (build first) |
| `npm test` | unit tests (some read the live vault) |
| `npm run smoke` | check the running app end to end |
| `npm run package` | build the portable exe into `app/release/` |
| `npm run shortcut` | put a "The Hive" shortcut on the Desktop (package first) |

## MCP server
After a build, `app/dist/mcp/server.js` lets Claude search the vault and read links, recent changes, problems and context cost, read-only. You register it yourself; the app does not.

## Where things are
- `app/src/main/` (the app's main process), `app/src/renderer/` (the window), `app/src/mcp/` (the MCP server).
- `TWEAKS.md` (rounds), `TEST_LOG.md` (results), `DECISIONS.md` (why), `PLAN.md`, `PROJECT_STATE.md`.
- The version number lives in `app/package.json`.
