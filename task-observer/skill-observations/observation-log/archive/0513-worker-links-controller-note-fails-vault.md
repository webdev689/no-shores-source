---
id: 513
title: "Workers' notes link a decision note the controller writes later, so their vault check fails until the merge"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/brief-common-template.md"]
siblings_checked: "checked: the template names the controller's notes but not their order"
area: "workers"
date: 2026-11-29
session_context: "breach-music and breach-sky each reported a vault failure on links to the owner's decision notes"
parked_until:
proposed_rule: "The controller writes and commits the owner's decision notes on main's branch before it launches the workers that link them, or the brief names the link as an expected failure."
reference: "breach-music, breach-sky reports 2026-11-29"
commands_verified: "run: cargo xtask repo in each worktree showed only those links"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Toolkit.md: the controller commits the owner's decision notes a brief links before launching the workers, or the brief names the vault failure as expected."
---
