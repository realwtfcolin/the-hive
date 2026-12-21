---
title: The Hive - Project State
tags: [project, state]
updated: 2026-12-20
---

# PROJECT_STATE

Part of [[The Hive]]

**Current phase:** 3 - Build. PLAN.md APPROVED by Colin 2026-12-20 (A1-A5 and the idle-CPU split accepted); rounds R1-R15 queued in TWEAKS.md, CURRENT ROUND R1. (Earlier text: Plan written and self-reviewed, 15 build rounds.) Phase 1 interview COMPLETE (2026-12-20). Open questions for Colin are in PLAN.md "Assumptions" A1-A5 and review item 1 (idle CPU vs rich motion). No code written.**Current round:** Interview rounds 1-3 fully answered (Q1-40 and R3-1 to R3-10, in chat, saved to INTERVIEW.md). DECISIONS.md holds a DRAFT summary. Waiting for Colin to confirm it and say "interview complete" (or ask for more rounds). No plan or code until then.

## Done
- Created the five state files (PROJECT_STATE, INTERVIEW, DECISIONS, PLAN placeholder, TEST_LOG).
- Wrote interview round 1 (20 questions) in INTERVIEW.md.

## Next
- Colin fills in "Answer:" lines in INTERVIEW.md and queues the next round.
- Round 2: read answers, follow up on vague/contradictory/risky ones, cover remaining topics.
- Phase 1 ends only when Colin says "interview complete".

## Open problems
- None blocking.

## Dashboard observations (honest log, for the Network Dashboard test)
- The prompt asks for the strongest model at highest effort every round. This session started on Sonnet 5.5, and I cannot change my own model. Dashboard fix: set the model and effort per queued round, or show which model each round ran on.
- Round 1 needed no questions answered mid-round, so nothing here tested the dashboard's ability to ask Colin questions. The interview-by-file approach (answers written into INTERVIEW.md) is the workaround.
- Added to the dashboard by hand (hub, notes, TWEAKS.md, Claude Home link, graph color, exclusions). The dashboard discovers a project only if `Projects/<Name>/TWEAKS.md` exists. It queues work from TWEAKS.md rounds, so the chat-driven interview and plan phases have no queue entries until phase 3. Not yet confirmed visually in the dashboard window.
- Project folder location was not specified; I chose `Projects/File and Folder Visualizer` in the vault because the other projects live there. Dashboard fix: pass the project folder path with the queued prompt.
