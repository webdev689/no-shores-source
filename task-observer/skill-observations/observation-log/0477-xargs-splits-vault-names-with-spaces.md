---
id: 477
title: "`git diff --name-only | xargs` splits vault note names with spaces"
status: open
type: friction
skill: []
proposes_skill: []
target_file: []
siblings_checked: "checked: the vault's notes are named in words with spaces"
area: "shell"
date: 2026-12-03
session_context: "An Underbough worker's xargs split \"Explore Hubs.md\" in two."
parked_until:
resolved:
resolution: ""
proposed_rule: "Use `git diff -z --name-only | xargs -0` over the vault."
reference: ""
commands_verified: ""
---
