---
id: 386
title: "The performance probe serves a build where the dev-only &run= is off, so a Breach run's frame cost cannot be measured"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools"]
siblings_checked: "checked: &run= is read only in the dev page"
area: "tools"
date: 2026-11-29
session_context: "breach-sky could not measure its pass's frame cost on a GPU"
parked_until:
proposed_rule: "The probe gains a way into a run (a dev build, or a test door), so a run's own passes are measured."
reference: "breach-sky report 2026-11-29"
commands_verified: "worker's own report"
resolved: 2026-12-04
resolution: "#383 (01f26c43): Browser QA.md:226-228 the probes run a NODE_ENV=development build so the QA hooks work; runAsked.ts:1-4 &run= works in such a build; Browser QA.md:166 &run= (development); a production page says it ignores &run= (devAddress.ts:7-17)."
---
