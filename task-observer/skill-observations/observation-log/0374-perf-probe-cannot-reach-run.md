---
id: 374
title: "The performance probe serves a build where the dev-only &run= is off, so a Breach run's frame cost cannot be measured"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["tools"]
siblings_checked: "checked: &run= is read only in the dev page"
area: "tools"
date: 2026-11-29
session_context: "breach-sky could not measure its pass's frame cost on a GPU"
parked_until:
resolved:
resolution:
proposed_rule: "The probe gains a way into a run (a dev build, or a test door), so a run's own passes are measured."
reference: "breach-sky report 2026-11-29"
commands_verified: "worker's own report"
---
