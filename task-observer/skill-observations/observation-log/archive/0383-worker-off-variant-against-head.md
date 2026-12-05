---
id: 383
title: "Measuring a fix switched off against HEAD after the worker's own commit measured nothing"
status: actioned
type: correction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/brief-common-template.md"]
siblings_checked: "checked: the template sets WORKER_BASE but does not say to measure against it"
area: "workers"
date: 2026-11-29
session_context: "foes-answer's cause table"
parked_until:
resolved: 2026-12-04
resolution: "#381 (4e368be0): kit/workers/brief-common-template.md:84 'Measure a fix switched off, or a speed, against `$WORKER_BASE` (your fork commit), never HEAD or origin/main'"
proposed_rule: "Briefs that ask for counts with each fix off say: measure against $WORKER_BASE, not HEAD."
reference: "foes-answer report"
commands_verified: "worker's own report"
---
