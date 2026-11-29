---
id: 368
title: "tools/music/measure.mjs writes figures Prettier rewrites, so the commit hook refuses them"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["tools/music/measure.mjs"]
siblings_checked: "checked: render.mjs writes MP3s only"
area: "tools"
date: 2026-11-29
session_context: "Re-measuring the Vale's loudness after merging main"
parked_until:
resolved:
resolution:
proposed_rule: "measure.mjs formats its JSON as Prettier does (or runs Prettier on it) before it exits."
reference: "commit cdebf9d5c"
commands_verified: "run: npx prettier --check on valeLoudness.json failed after the measure"
---
