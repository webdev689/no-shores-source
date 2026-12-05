---
id: 611
title: "In a cloud worker the claude-mem command line answers `search` with \"Unknown command\", so a brief's first step (one claude-mem search) cannot run there"
status: open
type: tool-misfire
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/install-all.sh", "bible/03-Code/Toolkit.md"]
siblings_checked: "unchecked: whether the MCP search tools load in a cloud worker, or only the CLI is there"
area: "workers"
date: 2026-12-05
session_context: "#369 controller; cloud worker final-sweep-c (session_01YQSt81HCMsDmmohbyhV3yK) reported it in its OBSERVATIONS. (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "final-sweep-c's report, 2026-12-05 07:40Z"
commands_verified: "none: the worker's report only"
---
The worker went on without it and said so. Either the briefs name the MCP search tool the worker has, or the kit gives
the CLI a search command; until then the audit's "first three actions" check cannot pass in a cloud worker.

Recurrence, 2026-12-05 08:03Z and 08:10Z: fix-audit4 ("its worker exited") and fix-audit3 ("its worker on port 37777
did not answer"): no claude-mem search ran in either.
