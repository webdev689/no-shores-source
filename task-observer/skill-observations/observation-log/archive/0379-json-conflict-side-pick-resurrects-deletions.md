---
id: 379
title: "Taking one side of a JSON conflict hunk put back 21 entries our branch had deleted"
status: actioned
type: correction
skill: []
proposes_skill: []
target_file: ["bible/04-Procedures"]
siblings_checked: "checked: no procedure for content JSON conflicts"
area: "merging"
date: 2026-11-29
session_context: "Merging main into the review branch: freesound.json's hunk held main's new dungeon cues and the 21 music cues our branch removed; taking main's side restored them"
parked_until:
proposed_rule: "After resolving a content JSON conflict, diff the file against both parents by id and confirm each side's deletions held."
reference: "commit 61f915419 on ccr-f6121826-jx3a1s"
commands_verified: "run: python id walk over freesound.json printed the 21 music cues"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Branches and Merging.md: after a content JSON conflict, diff the file by id against both parents and confirm each side's deletions held."
---
