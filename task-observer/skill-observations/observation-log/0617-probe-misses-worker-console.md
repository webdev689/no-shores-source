---
id: 617
title: "The perf probe hears only the page's console errors; the game's own logs come from its worker and are lost"
status: open
type: tool-gap
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: instance-specific to the scratch probe (perf-debug.cjs), no sibling tool"
area: "probes"
date: 2026-12-05
session_context: "Dungeon vein drawer check on #396 (session_01YQSt7xrq6XLEEp9NeuQeEW)"
parked_until:
resolved:
resolution:
reference: "none"
commands_verified: "worker.on('console') added in a copy (perf-ores.cjs) printed the gameWorker's logs"
---
The game frame runs in `gameWorker`, so `page.on('console')` misses its logs, and `eval` steps run there too, where
`document` is undefined. A temporary log in gameFrame.ts printed nothing until `worker.on('console')` was hooked in a
copy of the probe. Proposed: the probe hooks every worker's console (errors always, any text matching a `--grep`), and
Toolkit.md says the frame lives in the worker.
