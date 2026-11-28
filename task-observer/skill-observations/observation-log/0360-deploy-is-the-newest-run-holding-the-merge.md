---
id: 360
title: "A merge's own run on main can be cancelled by the next merge; its deploy is the newest run whose commit holds it"
status: open
type: workaround
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: 0356 (merging clean without main) is the step before; none on reading the deploy"
area: "deploying"
date: 2026-11-28
session_context: "#274 merged as a1dc59ab; its ci run's check parts were cancelled within a minute as #266 merged (b793ec1a). The deploy came from #266's run, which held a1dc59ab (git merge-base --is-ancestor) and ran pages, site, rooms and desktop green."
parked_until:
resolved:
resolution:
reference: "ci runs 46182760311 (cancelled) and 46182767506 (deployed)"
commands_verified: "mcp__github__actions_list list_workflow_jobs 46182767506; git merge-base --is-ancestor a1dc59ab b793ec1a"
---
