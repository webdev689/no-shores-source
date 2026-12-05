---
id: 528
title: "Seven approved listings built as one pull request grew to 512 files over two days, collided with main twice, and the owner paused it for foundation and scope worries"
status: actioned
type: process
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "CLAUDE.md"]
siblings_checked: "checked: the kit allows one branch per session; the controller merged every worker into it; main moved about 300 commits meanwhile, 18 files conflicting at the pause"
area: "controller"
date: 2026-12-03
session_context: "#352 (the sea, islands and fishing): the owner said 'I want to talk befire we even think about merging, because im worried about the foundation and scope creep', then 'Lets put this on pause and stored for a later time'."
parked_until:
proposed_rule: "When the owner approves several listings at once, the controller proposes one pull request per listing (or per small group) from the start, each landed on the owner's yes before the next grows large; a session limited to one branch asks for more branches first."
reference: "PR #352 description, Paused"
commands_verified: "git diff --shortstat origin/main...HEAD: 512 files, +26993 -1465; git merge-tree against origin/main: 18 conflicts"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Toolkit.md: one pull request for each separate piece of work the owner approves at once, unless a decision sets one for the whole."
---

Partly done by #381 (4e368be0) (2026-12-04 review): kit/pr-state.sh:41-43 flags TOO BIG past 100 files (the owner's limit); left: no line has the controller propose one pull request per approved listing from the start
