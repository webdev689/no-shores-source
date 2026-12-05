---
id: 493
title: "`git diff --name-only | xargs` splits vault note names with spaces"
status: declined
type: friction
skill: []
proposes_skill: []
target_file: []
siblings_checked: "checked: the vault's notes are named in words with spaces"
area: "shell"
date: 2026-12-03
session_context: "An Underbough worker's xargs split \"Explore Hubs.md\" in two."
parked_until:
resolved: 2026-12-04
resolution: "one-off shell slip with no lasting harm (12-04 review)"
proposed_rule: "Use `git diff -z --name-only | xargs -0` over the vault."
reference: ""
commands_verified: ""
---
