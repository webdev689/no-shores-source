---
id: 610
title: "A cloud worker's session lacks the skills its brief names for review (`ponytail:ponytail-review`, `superpowers:verification-before-completion`), so the review step the brief asks for does not run"
status: open
type: tool-misfire
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/install-all.sh", "bible/03-Code/Toolkit.md"]
siblings_checked: "unchecked: whether install-all lays these plugins in a cloud worker, or only the controller's container has them"
area: "workers"
date: 2026-12-05
session_context: "#369 controller; cloud worker rm-patrol2 (session_01YQSt81cZw3euQ4WrHde53v) reported it in its OBSERVATIONS. (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "rm-patrol2's report, 2026-12-05 06:29Z"
commands_verified: "none: the worker's report only"
---
The worker went on without them and said so. Either the kit installs the two plugins in a cloud worker, or the briefs name only what a cloud worker has (its own review agent).

Recurrence, 2026-12-05 07:40Z: final-sweep-c (session_01YQSt81HCMsDmmohbyhV3yK) reports the same, and also no Serena
tools in its session.

Recurrence, 2026-12-05 08:03Z and 08:10Z: fix-audit4 (session_01YQSt81VhCDrDkSz2QRCzF2) and fix-audit3
(session_01YQSt7wxkkZsDX3YXBggbhF): the kit installs Serena, but its MCP tools are not callable in the same session,
so the brief's "first three actions" cannot run as written.

Recurrence, 2026-12-05 08:27Z and 08:46Z: final-sweep-b (session_01YQSt7xJHWqAKsYzvBTWwkC) and band-forest
(session_01YQSt7zfSoHNSFwBEndtYTx): install-all reports Serena and claude-mem installed, but their MCP tools never
reach the session (installed after it started), and ponytail and superpowers are absent. Six of six workers tonight.
